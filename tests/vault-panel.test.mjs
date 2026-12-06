/**
 * 统筹区（0.9.0-rc.7）：跨 agent 矩阵 + 收编向导的前端入口。
 *
 * 钉的是 vault-unified 计划 task_25/26 那块空白——后端 `/vault/matrix` 与
 * `/vault/adopt/*` 从 0.8.0-rc.0/rc.1 就在，但 `src/client` 里一个调用点都没有，
 * 界面只有 总览/审计/预算/市场 四个 tab。逐条钉：
 * 1. tab 真的挂上去了，且切过去才拉矩阵（首次闸门只能在成功后关）；
 * 2. 矩阵列 = 分格列（Trae user/project 两列）+ tier，格 = 五态；
 * 3. 只有「有可收编格」的行给复选框，勾进去才进 only；
 * 4. 预览 → 两步上膛才写盘 → 回滚钮只在有 runId 时可点（rc.6 的教训：
 *    只在 handler 里静默 return 的钮看上去可点，真机上被读成「功能坏了」）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { createVaultSection } from '../src/client/vault.js'
import { createPanel } from '../src/client/panel.js'
import { dict } from '../src/client/api.js'

function makeNode(tag) {
  return {
    tagName: tag,
    children: [],
    attrs: {},
    className: '',
    textContent: '',
    value: '',
    checked: false,
    disabled: false,
    hidden: false,
    listeners: {},
    setAttribute(k, v) { this.attrs[k] = v; if (k === 'value') this.value = v },
    removeAttribute(k) { delete this.attrs[k] },
    getAttribute(k) { return this.attrs[k] ?? null },
    append(...kids) { this.children.push(...kids.filter(k => k !== undefined && k !== null)) },
    appendChild(kid) { this.children.push(kid); return kid },
    replaceChildren(...kids) { this.children = [...kids.filter(k => k !== undefined && k !== null)] },
    addEventListener(type, fn) { this.listeners[type] = fn },
    remove() {},
  }
}

function makeDoc() {
  return {
    createElement: makeNode,
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
    getElementById: () => null,
    head: makeNode('head'),
    body: makeNode('body'),
    baseURI: 'http://127.0.0.1:1/',
  }
}

function find(node, className) {
  if (node === null || node === undefined) return undefined
  if (String(node.className ?? '').split(/\s+/).includes(className)) return node
  for (const kid of node.children ?? []) {
    const hit = find(kid, className)
    if (hit !== undefined) return hit
  }
  return undefined
}

function findAll(node, className, out = []) {
  if (node === null || node === undefined) return out
  if (String(node.className ?? '').split(/\s+/).includes(className)) out.push(node)
  for (const kid of node.children ?? []) findAll(kid, className, out)
  return out
}

/** 收集整棵子树的可见文本（断言徽章文案，不依赖 DOM 结构）。 */
function textOf(node) {
  if (node === undefined || node === null) return ''
  let s = String(node.textContent ?? '')
  if (node.attrs?.['data-state'] !== undefined) s += ` [${node.attrs['data-state']}]`
  for (const kid of node.children ?? []) s += ' ' + textOf(kid)
  return s
}

async function settle(rounds = 40) {
  for (let i = 0; i < rounds; i += 1) await new Promise(resolve => setTimeout(resolve, 0))
}

const COLUMNS = [
  { key: 'codex', agent: 'codex', label: 'Codex', tier: 'T1', scope: 'all', splitCells: false },
  { key: 'trae:user', agent: 'trae', label: 'Trae', tier: 'T2', scope: 'user', splitCells: true },
  { key: 'trae:project', agent: 'trae', label: 'Trae', tier: 'T2', scope: 'project', splitCells: true },
  { key: 'qwenwork', agent: 'qwenwork', label: '千问办公', tier: 'T4', scope: 'all', splitCells: false },
  { key: 'workbuddy', agent: 'workbuddy', label: 'WorkBuddy', tier: 'T3', scope: 'all', splitCells: false },
]

const ROWS = [
  {
    name: 'agent-reach',
    ssot: true,
    ssotReal: 'C:/home/.agents/skills/agent-reach',
    cells: [
      { agent: 'codex', label: 'Codex', tier: 'T1', scope: 'user', kind: 'shared', splitCells: false, state: 'direct' },
      { agent: 'trae', label: 'Trae', tier: 'T2', scope: 'user', kind: 'private', splitCells: true, state: 'shadow', form: 'link' },
      { agent: 'trae', label: 'Trae', tier: 'T2', scope: 'project', kind: 'shared', splitCells: true, state: 'direct', switchKey: 'AI.skills.enableAgentsDir' },
      { agent: 'qwenwork', label: '千问办公', tier: 'T4', scope: 'user', kind: 'private', splitCells: false, state: 'missing', copyOnly: true },
    ],
    columnStates: { codex: 'direct', 'trae:user': 'shadow', 'trae:project': 'direct', qwenwork: 'missing' },
    conflicts: [],
  },
  {
    name: 'private-only-skill',
    ssot: false,
    ssotReal: null,
    cells: [
      { agent: 'codex', label: 'Codex', tier: 'T1', scope: 'user', kind: 'shared', splitCells: false, state: 'missing' },
      { agent: 'trae', label: 'Trae', tier: 'T2', scope: 'user', kind: 'private', splitCells: true, state: 'occupied', adoptable: true, copyOnly: true, realpath: 'C:/home/.trae-cn/skills/private-only-skill' },
      { agent: 'trae', label: 'Trae', tier: 'T2', scope: 'project', kind: 'shared', splitCells: true, state: 'missing' },
      { agent: 'qwenwork', label: '千问办公', tier: 'T4', scope: 'user', kind: 'private', splitCells: false, state: 'dangling', form: 'link', realpath: null },
    ],
    columnStates: { codex: 'missing', 'trae:user': 'occupied', 'trae:project': 'missing', qwenwork: 'dangling' },
    conflicts: ['claude'],
    dshShadow: 'project-dsh',
  },
  {
    // 不合法但真能收到的回包（部分扫描 / 旧服务端）：不在主库却报着共享 direct。
    // 来源只认私有格，否则会出现「不在主库却声称从 Codex 直连」这种自相矛盾的行
    name: 'partial-payload-skill',
    ssot: false,
    ssotReal: null,
    cells: [
      { agent: 'codex', label: 'Codex', tier: 'T1', scope: 'user', kind: 'shared', splitCells: false, state: 'direct', realpath: 'C:/home/.agents/skills/x' },
      { agent: 'workbuddy', label: 'WorkBuddy', tier: 'T3', scope: 'user', kind: 'private', splitCells: false, state: 'occupied', realpath: 'C:/home/.workbuddy/skills/partial-payload-skill' },
    ],
    columnStates: { codex: 'direct', workbuddy: 'occupied' },
    conflicts: [],
  },
]

const MATRIX = {
  takenAt: 1_700_000_000_000,
  ssotPath: 'C:/home/.agents/skills',
  columns: COLUMNS,
  rows: ROWS,
  summary: { direct: 2, linked: 1, missing: 3, dangling: 1, conflict: 1, copyOnly: 1 },
}

const PLAN = {
  ok: true,
  ssotPath: 'C:/home/.agents/skills',
  policy: 'rank',
  moves: [{
    name: 'private-only-skill',
    from: 'C:/home/.trae-cn/skills/private-only-skill',
    agent: 'trae',
    target: 'private-only-skill',
    to: 'C:/home/.agents/skills/private-only-skill',
    shadows: [{ agent: 'trae', scope: 'user', action: 'link', reason: 'T3-shadow-required' }],
    reason: 'rank',
  }],
  conflicts: [{ name: 'agent-reach', reason: 'ssot-name-clash', agents: ['claude'] }],
  skipped: [],
  checks: [{ agent: 'trae', kind: 'switch', key: 'AI.skills.enableAgentsDir', state: 'warn', message: 'Trae 未确认开启项目级 .agents' }],
  totals: { moves: 1, conflicts: 1, skipped: 0 },
}

function harness(overrides = {}) {
  globalThis.document = makeDoc()
  const calls = []
  const api = {
    vaultMatrix: async () => { calls.push('matrix'); return MATRIX },
    vaultAdoptPreview: async (body) => { calls.push(['preview', body]); return { plan: PLAN, summary: MATRIX.summary } },
    vaultAdoptApply: async (body) => { calls.push(['apply', body]); return { result: { ok: true, runId: 'run-1', items: [{ name: 'private-only-skill', status: 'moved' }] } } },
    vaultAdoptRollback: async (runId) => { calls.push(['rollback', runId]); return { result: { ok: true, runId, restored: 1 } } },
    ...overrides,
  }
  const vault = createVaultSection({ api, t: dict('zh'), document: globalThis.document })
  return { api, calls, vault, node: vault.node }
}

function buttons(node) {
  const all = findAll(node, 'dshh-btn')
  return {
    refresh: all[0],
    selectAll: all[1],
    preview: all[2],
    apply: find(node, 'dshh-btn-primary'),
    rollback: all[4],
  }
}

test('初始态：应用与回滚都锁着，计划卡不摆桌', async () => {
  const h = harness()
  const b = buttons(h.node)
  assert.equal(b.apply.disabled, true, '没计划时应用钮必须 disabled')
  assert.equal(b.rollback.disabled, true, '没有 runId 时回滚钮必须 disabled')
  assert.equal(find(h.node, 'dshh-vault-plan').hidden, true)
})

test('矩阵渲染：分格列 + tier + 五态徽章 + copy-only/开关/遮蔽标记', async () => {
  const h = harness()
  assert.equal(await h.vault.load(), true)
  const text = textOf(find(h.node, 'dshh-vault-matrix'))
  assert.ok(text.includes('Trae · 用户级 T2'), 'Trae 出用户级列')
  assert.ok(text.includes('Trae · 项目级 T2'), 'Trae 出项目级列（分格不合并）')
  assert.ok(text.includes('[direct]') && text.includes('[shadow]') && text.includes('[missing]')
    && text.includes('[dangling]') && text.includes('[occupied]'), '五态各有徽章')
  assert.ok(text.includes('仅副本'), 'T4 copy-only 标记')
  assert.ok(text.includes('AI.skills.enableAgentsDir'), 'Trae 开关键显示')
  assert.ok(text.includes('DSH 内被遮蔽: project-dsh'), 'row.dshShadow 独立显示')
  assert.ok(text.includes('未入主库'), 'SSOT 缺这条的行有标记')
  assert.ok(textOf(find(h.node, 'dshh-market-status')).includes('C:/home/.agents/skills'), 'SSOT 路径上屏')
})

test('复选框只给「有可收编格」的行，勾选写进 only 并作废旧计划', async () => {
  const h = harness()
  await h.vault.load()
  const boxes = findAll(h.node, 'dshh-vault-check')
  assert.equal(boxes.length, 1, '仅 private-only-skill 有 occupied+adoptable 格')
  assert.equal(boxes[0].checked, false)
  boxes[0].checked = true
  await boxes[0].listeners.change()
  assert.deepEqual(h.vault.state.only, ['private-only-skill'])
  // 预览一次拿到计划，再改勾选 → 计划必须作废（否则按旧 only 写盘）
  await h.vault.loadPlan()
  assert.notEqual(h.vault.state.plan, null)
  boxes[0].checked = false
  await boxes[0].listeners.change()
  assert.equal(h.vault.state.plan, null, '勾选变化后旧计划要撤掉')
  assert.equal(buttons(h.node).apply.disabled, true)
})

test('预览：policy 与 only 原样送后端，计划卡列 moves/conflicts/warn', async () => {
  const h = harness()
  await h.vault.load()
  const b = buttons(h.node)
  await b.preview.listeners.click()
  await settle()
  let call = h.calls.find(c => Array.isArray(c) && c[0] === 'preview')
  assert.ok(call, 'preview 被调用')
  assert.equal(call[1].policy, 'rank')
  assert.deepEqual(call[1].only, [])
  // 只靠服务端全量判定也能跑，但面板必须把用户勾选递下去
  const box = findAll(h.node, 'dshh-vault-check')[0]
  box.checked = true
  await box.listeners.change()
  await b.preview.listeners.click()
  await settle()
  call = h.calls.filter(c => Array.isArray(c) && c[0] === 'preview').at(-1)
  assert.deepEqual(call[1].only, ['private-only-skill'], '勾选要进 preview 请求体')
  const text = textOf(find(h.node, 'dshh-vault-plan'))
  assert.ok(text.includes('private-only-skill'), 'moves 上屏')
  assert.ok(text.includes('trae:link'), '影子动作上屏')
  assert.ok(text.includes('ssot-name-clash'), 'conflicts 上屏')
  assert.ok(text.includes('Trae 未确认开启项目级'), 'warn 档 checks 上屏')
  assert.equal(b.apply.disabled, false, '有计划有 moves 才解禁')
})

test('应用两步上膛：第一次只改文案不发请求，第二次带 confirm:true 并重扫矩阵', async () => {
  const h = harness()
  await h.vault.load()
  const b = buttons(h.node)
  await b.preview.listeners.click()
  await settle()
  await b.apply.listeners.click()
  assert.equal(h.calls.some(c => Array.isArray(c) && c[0] === 'apply'), false, '第一击不得写盘')
  assert.equal(b.apply.textContent, dict('zh').vaultArm)
  const matrixCallsBefore = h.calls.filter(c => c === 'matrix').length
  await b.apply.listeners.click()
  await settle()
  const applyCall = h.calls.find(c => Array.isArray(c) && c[0] === 'apply')
  assert.equal(applyCall[1].confirm, true)
  assert.equal(h.vault.state.lastRunId, 'run-1')
  assert.equal(h.calls.filter(c => c === 'matrix').length, matrixCallsBefore + 1, '写盘后必须重扫矩阵')
  assert.equal(b.rollback.disabled, false, '有 runId 才解禁回滚')
})

test('回滚：带 runId 调用，成功后清 lastRunId 并重新锁钮', async () => {
  const h = harness()
  await h.vault.load()
  const b = buttons(h.node)
  await b.preview.listeners.click()
  await settle()
  await b.apply.listeners.click()
  await b.apply.listeners.click()
  await settle()
  await b.rollback.listeners.click()
  await settle()
  const rb = h.calls.find(c => Array.isArray(c) && c[0] === 'rollback')
  assert.equal(rb[1], 'run-1')
  assert.equal(h.vault.state.lastRunId, null)
  assert.equal(b.rollback.disabled, true)
  assert.ok(textOf(find(h.node, 'dshh-drop-msg')).includes('已回滚'))
})

test('面板接线：第五个 tab 是统筹，切过去才拉矩阵；失败不关闸门（可重试）', async () => {
  let matrixCalls = 0
  const api = {
    list: async () => ({ skills: [{ name: 'demo', source: 'user-dsh', path: '/p/SKILL.md', fileState: 'editable', rank: 500, modelInvocable: true, announcementChars: 120, shadowedBy: null }], duplicates: [], totals: {}, roots: [] }),
    listDisabled: async () => ({ disabled: [] }),
    audit: async () => ({ items: [], counts: {} }),
    budget: async () => ({ total: 0, items: [] }),
    marketSources: async () => ({ sources: [] }),
    marketSearch: async () => ({ entries: [], sources: [], deferred: [], rejected: [] }),
    marketInstalls: async () => ({ installs: [] }),
    vaultMatrix: async () => { matrixCalls += 1; throw new Error('route-not-ready') },
    vaultAdoptPreview: async () => ({ plan: null }),
    vaultAdoptApply: async () => ({}),
    vaultAdoptRollback: async () => ({}),
  }
  globalThis.document = makeDoc()
  const panel = createPanel({ api, retryDelayMs: 0 })
  await settle(60)
  assert.equal(matrixCalls, 0, '停在总览时不该拉矩阵')

  const tabs = findAll(panel.node, 'dshh-tab')
  assert.equal(tabs.length, 5, 'tab 数 = 5')
  assert.ok(tabs[4].textContent.includes(dict('zh').tabVault))

  await tabs[4].listeners.click()
  await settle(60)
  assert.equal(matrixCalls, 1, '切过去才拉')

  // 失败一次不能把闸门焊死：再切回来还得重试（rc.5 面板首屏死锁的同一条教训）
  await tabs[0].listeners.click()
  await settle(60)
  await tabs[4].listeners.click()
  await settle(60)
  assert.ok(matrixCalls >= 2, `失败后应能重试，实际调用 ${matrixCalls} 次`)
})

test('总览对缺键回包容错：shadowedBy 缺席不得抛穿整张表', async () => {
  // /list 真源给的是 shadowedBy:null，但旧服务端 / 部分回包缺这个键时
  // `skill.shadowedBy !== null` 为真 → 读 undefined.source 直接抛穿 renderTable
  const api = {
    list: async () => ({ skills: [{ name: 'demo', source: 'user-dsh', path: '/p/SKILL.md', fileState: 'editable', rank: 500 }], duplicates: [], totals: {}, roots: [] }),
    listDisabled: async () => ({ disabled: [] }),
    audit: async () => ({ items: [], counts: {} }),
    budget: async () => ({ total: 0, items: [] }),
    marketSources: async () => ({ sources: [] }),
    marketSearch: async () => ({ entries: [], sources: [], deferred: [], rejected: [] }),
    marketInstalls: async () => ({ installs: [] }),
    vaultMatrix: async () => MATRIX,
  }
  globalThis.document = makeDoc()
  const panel = createPanel({ api, retryDelayMs: 0 })
  await settle(60)
  assert.ok(textOf(panel.node).includes('demo'), '缺键条目仍要上表')
})

test('来源标记：主库行标 SSOT，未入库行标出哪个 agent:scope 持有它（带真实路径 title）', async () => {
  const h = harness()
  await h.vault.load()
  const labels = findAll(h.node, 'dshh-vault-source-label')
  assert.equal(labels.length, 3, '每行一个「来源:」前缀')
  assert.equal(labels[0].textContent, '来源:')
  const chips = findAll(h.node, 'dshh-vault-source')
  const chipText = chips.map(c => c.textContent)
  // 行一在 SSOT 里：来源就是主库，不要把五个共享 direct 列当成存放位置重列
  assert.equal(chipText[0], '主库')
  // 行二只存在于外部私有目录：逐个标出来（真机上这些列就在横向滚动区外）
  assert.equal(chipText[1], 'Trae · 用户级 · 被占')
  assert.equal(chipText[2], '千问办公 · 悬空')
  // 行三：部分回包把共享 direct 与私有 occupied 混在一起 → 只认私有那格
  assert.deepEqual(chipText.slice(3), ['WorkBuddy · 被占'], '共享格不进来源')
  assert.ok(!chipText.some(x => x.includes('Codex')), '共享格的 direct 不是存放位置')
  assert.ok(!chipText.some(x => x.includes('项目级')), 'missing 的共享分格不进来源')
  assert.equal(chips[1].attrs.title, 'C:/home/.trae-cn/skills/private-only-skill', 'title 挂真实路径')
  assert.equal(chips[2].attrs.title, undefined, '悬空格无目标路径就不给 title')
  assert.ok(textOf(find(h.node, 'dshh-market-status')).includes('列 5'), '列数上看板')
})

test('产物面：统筹模块被内联进 lib/client.js（build-client 拓扑认到它）', () => {
  const bundle = readFileSync('lib/client.js', 'utf8')
  assert.ok(bundle.includes('createVaultSection'), '内联产物要有 createVaultSection')
  assert.ok(bundle.includes('.dshh-vault-plan'), '面板样式串要带统筹规则')
  assert.ok(bundle.includes('.dshh-vault-source {'), '样式串要带来源芯片规则（带花括号：只写类名会被 .dshh-vault-source-label 满足）')
})
