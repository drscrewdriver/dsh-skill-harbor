import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createMarketSection } from '../src/client/market.js'
import { dict } from '../src/client/api.js'

/** 最小 DOM 替身：只实现市场区真正用到的那几个动作。 */
function makeDoc() {
  const makeNode = (tag) => ({
    tagName: tag,
    children: [],
    attrs: {},
    className: '',
    textContent: '',
    value: '',
    listeners: {},
    setAttribute(k, v) { this.attrs[k] = v; if (k === 'value') this.value = v },
    removeAttribute(k) { delete this.attrs[k] },
    getAttribute(k) { return this.attrs[k] ?? null },
    append(...kids) { this.children.push(...kids) },
    replaceChildren(...kids) { this.children = [...kids] },
    addEventListener(type, fn) { this.listeners[type] = fn },
  })
  return { createElement: makeNode, createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }) }
}

const ENTRY = {
  name: 'foo', displayName: 'Foo', description: 'desc', sourceId: 'ab12cd34ef56ab78',
  sourceLabel: 'acme/skills', commitSha: 'd'.repeat(40), auditVerdict: 'ok', nameValid: true, bytes: 2048, multiSource: 1,
}

function harness(payload, opts = {}) {
  const calls = []
  const api = {
    marketCatalog: async (opts) => { calls.push(opts); return payload },
    marketItem: async (sourceId, name) => { calls.push({ kind: 'item', sourceId, name }); return { entry: { ...ENTRY }, content: 'BODY', audit: { verdict: 'ok', findings: [] } } },
    marketInstallPreview: async (body) => { calls.push({ kind: 'preview', ...body }); return PREVIEW },
    marketInstallApply: async (body) => { calls.push({ kind: 'apply', ...body }); return { ok: true, jobId: 'j-abc123', job: { id: 'j-abc123', state: 'running', stage: 'fetch', progress: { done: 0, total: 2 } } } },
    marketJob: async (id) => { calls.push({ kind: 'job', id }); return { ok: true, job: { id, state: 'done', stage: 'done', progress: { done: 2, total: 2 } } } },
    marketJobCancel: async (id) => { calls.push({ kind: 'job-cancel', id }); return { ok: true, job: { id, state: 'running', stage: 'fetch' } } },
    marketInstalls: async () => { calls.push({ kind: 'installs' }); return { ok: true, installs: INSTALLED } },
    marketUpdateCheck: async (body) => { calls.push({ kind: 'update-check', ...(body ?? {}) }); return { ok: true, items: UPDATES } },
    marketUninstall: async (body) => { calls.push({ kind: 'uninstall', ...body }); return { ok: true, removed: ['x'], kept: [], ledgerRemoved: true } },
  }
  const doc = makeDoc()
  const section = createMarketSection({ api, t: dict('zh'), document: doc, pollMs: 0, ...opts })
  return { api, doc, section, calls }
}

const OK_PAYLOAD = {
  entries: [ENTRY],
  sources: [{ id: ENTRY.sourceId, label: 'acme/skills', hit: true, cacheAgeMs: 90_000, entries: 1 }],
  rejected: [],
  takenAt: 1,
}

/** 预览回包（ok 档）：面板必须把「写哪些文件 / 落到哪」原样上桌。 */
const PREVIEW = {
  ok: true, previewToken: 'tok-1', needsConfirm: false, mode: 'copy',
  entry: { name: 'foo', finalName: 'foo', renamed: false, audit: { verdict: 'ok', findings: [] } },
  targetRoot: { source: 'user-dsh', path: 'C:/dsh/roots/user-dsh' },
  willWrite: ['SKILL.md', 'helper.md'], warnings: [],
}

/** 台账区与更新检查的搭子（rc.2）。 */
let INSTALLED = []
let UPDATES = []

/** 按类型取调用记录（load() 会附带拉台账，不能按下标猜）。 */
function findCall(h, kind) {
  return h.calls.filter(c => c && (kind === 'catalog' ? 'q' in c : c.kind === kind))
}

function nodes(root, out = []) {
  if (root === null || root === undefined || typeof root !== 'object') return out
  out.push(root)
  for (const child of root.children ?? []) nodes(child, out)
  return out
}
function hasClass(node, cls) { return String(node.className ?? '').split(/\s+/).includes(cls) }
function actionOf(root, action) { return nodes(root).find(n => n.attrs?.['data-action'] === action) }
function listOf(h) { return h.section.node.children.find(n => n.className === 'dshh-market-list') }
function cardInList(h) { return nodes(listOf(h)).find(n => hasClass(n, 'dshh_v2_market_card')) }
function previewBtn(h) { return actionOf(cardInList(h), 'market-card-preview') }
function installsBoxOf(h) { return h.section.node.children.find(n => hasClass(n, 'dshh-market-installs')) }
function installedCard(h) { return nodes(installsBoxOf(h)).find(n => hasClass(n, 'dshh-market-installed-card')) }

/** 面板的按钮回调就是 promise（单测里等完整条链，不靠微任务数量赌）。 */
async function click(node) {
  await node.listeners.click()
}

test('首次 load：拉目录并渲染条目行与状态行', async () => {
  const h = harness(OK_PAYLOAD)
  await h.section.load()

  assert.deepEqual(h.calls[0], { q: '', source: '', refresh: false })
  assert.equal(findCall(h, 'installs').length, 1, '拉目录时顺手把台账区也拉上（卸载后两侧必须一致）')
  const list = h.section.node.children.find(n => n.className === 'dshh-market-list')
  assert.equal(list.children.length, 1)
  const row = list.children[0]
  assert.ok(JSON.stringify(row).includes('Foo'), '展示名应出现在行内')
  const status = h.section.node.children.find(n => n.className === 'dshh-market-status')
  assert.match(status.textContent, /1/)
  assert.match(status.textContent, /1m/, '缓存年龄按分钟向下取整显示')
})

test('失败不白屏：error 渲染进列表区，状态保持非 loading', async () => {
  const h = harness(null)
  h.api.marketCatalog = async () => { throw new Error('boom') }
  await h.section.load()
  const list = listOf(h)
  assert.equal(list.children[0].attrs['data-state'], 'error')
  assert.ok(nodes(list.children[0]).some(n => String(n.textContent ?? '').includes('boom')))
  assert.ok(actionOf(list.children[0], 'market-retry'), '错误态必须给可重试按钮')
  assert.equal(h.section.state.loading, false)
})

test('空目录走空态文案（不是把旧列表留着）', async () => {
  const h = harness({ entries: [], sources: [], rejected: [], takenAt: 1 })
  await h.section.load()
  const list = listOf(h)
  assert.equal(list.children[0].attrs['data-state'], 'empty')
  assert.ok(nodes(list.children[0]).some(n => String(n.textContent ?? '').includes(dict('zh').marketEmpty)))
  assert.ok(nodes(list.children[0]).some(n => String(n.textContent ?? '').includes(dict('zh').marketEmptyHint)))
  assert.ok(actionOf(list.children[0], 'market-empty-refresh'), '空态必须给刷新入口')
})

test('加载态先渲染 6 张同高骨架卡，目录到达后再换成真实卡片', async () => {
  const h = harness(OK_PAYLOAD)
  let release
  h.api.marketCatalog = () => new Promise((resolve) => { release = resolve })
  const pending = h.section.load()
  const list = listOf(h)
  const root = list.children[0]
  assert.equal(root.attrs['data-state'], 'loading')
  const skeletons = nodes(root).filter(n => n.attrs?.['data-skeleton'] === 'card')
  assert.equal(skeletons.length, 6)
  assert.ok(skeletons.every(n => hasClass(n, 'dshh_v2_market_card') && hasClass(n, 'dshh_v2_market_skeleton')))
  release(OK_PAYLOAD)
  await pending
  assert.ok(hasClass(cardInList(h), 'dshh_v2_market_card'))
})

test('空态补充「添加源」入口并回调', async () => {
  const seen = []
  const h = harness({ entries: [], sources: [], rejected: [], takenAt: 1 }, { onAddSource: () => seen.push('add-source') })
  await h.section.load()
  const add = actionOf(listOf(h).children[0], 'market-empty-add-source')
  assert.ok(add, '空态给出添加源入口')
  add.listeners.click()
  assert.deepEqual(seen, ['add-source'])
})

test('名称不合规的条目带「名称不合规」徽章；预览按钮可点（真接口在 rc.1）', async () => {
  const bad = { ...ENTRY, name: '文章转PPT底稿', nameValid: false, slug: 'ppt', auditVerdict: 'fail' }
  const h = harness({ entries: [bad], sources: [], rejected: [], takenAt: 1 })
  await h.section.load()
  const row = cardInList(h)
  const badges = nodes(row).find(n => hasClass(n, 'dshh_v2_market_badges'))
  assert.ok(badges.children.some(n => n.textContent === dict('zh').marketNameInvalid), '应标名称不合规')
  assert.ok(badges.children.some(n => n.textContent === dict('zh').marketVerdictFail), '审计档位走字典，不裸露英文 fail')
  assert.ok(!badges.children.some(n => n.textContent === 'fail'), '中文界面不再出现原始档位词')
  const preview = previewBtn(h)
  assert.equal(preview.attrs.disabled, undefined, 'rc.1 起预览按钮可点（预览本身零写盘）')
})

test('台账命中的条目：进不了预览（同名重装只会 409），带「已安装」徽章', async () => {
  const hit = { ...ENTRY, installed: { mode: 'copy', targetRoot: 'user-dsh', stale: false, at: 1 } }
  const h = harness({ entries: [hit], sources: [], rejected: [], takenAt: 1 })
  await h.section.load()
  const badges = nodes(cardInList(h)).find(n => hasClass(n, 'dshh_v2_market_badges'))
  assert.ok(badges.children.some(n => n.textContent === dict('zh').marketInstalled))
  const preview = previewBtn(h)
  assert.equal(preview.attrs.disabled, 'disabled')
  assert.equal(preview.attrs.title, dict('zh').marketInstallSoon, '锁住得说清为什么锁')
})

test('可更新条目（sha 已变）：只打「可更新」徽章，安装依旧锁住（rc.2 才做更新）', async () => {
  const stale = { ...ENTRY, installed: { mode: 'copy', targetRoot: 'user-dsh', stale: true, at: 1 } }
  const h = harness({ entries: [stale], sources: [], rejected: [], takenAt: 1 })
  await h.section.load()
  const badges = nodes(cardInList(h)).find(n => hasClass(n, 'dshh_v2_market_badges'))
  assert.ok(badges.children.some(n => n.textContent === dict('zh').marketStale))
  const preview = previewBtn(h)
  assert.equal(preview.attrs.disabled, 'disabled', '同名已在盘上，预览只会换来 409，不给可点的死路')
})

test('详情按钮点击 → 拉 item 并渲染正文与 findings', async () => {
  const h = harness(OK_PAYLOAD)
  await h.section.load()
  const detailBtn = actionOf(cardInList(h), 'market-card-detail')
  assert.ok(detailBtn.listeners.click, '详情按钮必须挂上 click')
  await detailBtn.listeners.click()

  assert.deepEqual(findCall(h, 'item')[0], { kind: 'item', sourceId: ENTRY.sourceId, name: 'foo' })
  const detail = h.section.node.children.find(n => n.className === 'dshh-market-detail')
  assert.ok(JSON.stringify(detail).includes('BODY'), '正文应渲染进详情区')
})

// ---------------------------------------------------------------- rc.1 安装预览卡
function previewBox(h) {
  return h.section.node.children.find(n => n.className === 'dshh-mkt-preview-wrap')
}
function cardOf(h) {
  return previewBox(h).children.find(n => n.className === 'dshh-mkt-preview')
}
function confirmBtn(h) {
  return cardOf(h).children.find(n => n.className === 'dshh-mkt-actions').children.filter(n => n.tagName === 'button')[0]
}

test('预览按钮 → 拉 install-preview 并把目标根/待写清单上桌', async () => {
  const h = harness(OK_PAYLOAD)
  await h.section.load()
  await previewBtn(h).listeners.click()

  assert.deepEqual(findCall(h, 'preview')[0], { kind: 'preview', sourceId: ENTRY.sourceId, name: 'foo', targetSource: 'user-dsh' })
  const box = JSON.stringify(previewBox(h))
  assert.ok(box.includes('helper.md'), '待写清单要逐条列出，不能只说「会装一些文件」')
  assert.ok(box.includes('user-dsh'), '落到哪个根要写出来')
  assert.equal(h.section.state.armed, false, 'ok 档不需上膛')
  assert.equal(h.calls.filter(c => c && 'q' in c).length, 1, '预览阶段不应重拉目录')
})

test('needsConfirm：第一次点击只上膛，第二次才带 confirm 落盘', async () => {
  const h = harness(OK_PAYLOAD)
  h.api.marketInstallPreview = async () => ({
    ...PREVIEW, needsConfirm: true, warnings: ['正文含 curl | sh'],
    entry: { ...PREVIEW.entry, audit: { verdict: 'warn', findings: [] } },
  })
  const applies = []
  h.api.marketInstallApply = async body => { applies.push(body); return { ok: true, jobId: 'j-2', job: { id: 'j-2', state: 'running' } } }
  h.api.marketJob = async id => ({ ok: true, job: { id, state: 'done', stage: 'done', progress: { done: 1, total: 1 } } })

  await h.section.load()
  await previewBtn(h).listeners.click()
  assert.equal(confirmBtn(h).textContent, dict('zh').marketConfirmArm, '未上膛时按钮就得把「有警告」写在脸上')

  await confirmBtn(h).listeners.click()
  assert.deepEqual(applies, [], 'warn 档第一次点击不得落盘')
  assert.equal(h.section.state.armed, true)
  assert.equal(confirmBtn(h).textContent, dict('zh').marketConfirmYes, '上膛后按钮换成「确认安装」')

  await confirmBtn(h).listeners.click()
  assert.deepEqual(applies, [{ previewToken: 'tok-1', confirm: true, async: true }], '面板走异步安装（带 async 才拿得到 jobId）')
  assert.equal(h.section.state.preview, null, '装完卡片应收起')
})

test('apply 被拒：卡片留在原地讲清原因，不假装成功也不重拉目录', async () => {
  const h = harness(OK_PAYLOAD)
  h.api.marketInstallApply = async () => { throw new Error('preview-stale') }
  await h.section.load()
  await previewBtn(h).listeners.click()
  await confirmBtn(h).listeners.click()

  assert.notEqual(h.section.state.preview, null, '被拒后 token 还在，让用户看见拒因')
  assert.ok(JSON.stringify(previewBox(h)).includes('preview-stale'))
  assert.equal(h.section.state.armed, false)
  assert.equal(h.section.state.applying, false)
  assert.equal(h.calls.filter(c => c && 'q' in c).length, 1, '没装成就不重拉目录')
})

// ---------------------------------------------------------------- rc.2 台账 / 更新 / 取消
test('台账区：空表给空态文案，有记录渲染 mode 徽章与卸载两步确认', async () => {
  INSTALLED = []
  const empty = harness(OK_PAYLOAD)
  await empty.section.load()
  const emptyBox = installsBoxOf(empty)
  assert.ok(JSON.stringify(emptyBox).includes(dict('zh').marketNoInstalls), '没装过要说「没有」，不能留白块')

  INSTALLED = [{ name: 'foo', displayName: 'Foo', sourceLabel: 'acme/skills', sourceId: 'ab12cd34ef56ab78', mode: 'copy', targetRoot: 'user-dsh', orphan: false, modifiedCount: 0 }]
  const h = harness(OK_PAYLOAD)
  await h.section.load()
  const box = installsBoxOf(h)
  const json = JSON.stringify(box)
  assert.ok(json.includes('Foo') && json.includes(dict('zh').marketInstalledTitle), '台账区要有标题与条目名')
  assert.ok(hasClass(installedCard(h), 'dshh_v2_market_card'), '台账条目使用市场卡片')

  const uninstall = nodes(installedCard(h)).find(n => hasClass(n, 'dshh-mkt-actions')).children.filter(n => n.tagName === 'button')[0]
  await click(uninstall)
  assert.equal(findCall(h, 'uninstall').length, 0, '第一次点击只上膛，不能直接删盘')
  assert.equal(uninstall.textContent, dict('zh').marketUninstall)

  const again = nodes(installedCard(h)).find(n => hasClass(n, 'dshh-mkt-actions')).children.filter(n => n.tagName === 'button')[0]
  assert.equal(again.textContent, dict('zh').marketUninstallYes, '上膛后要说「确认卸载」——曾复用 marketConfirmYes 把删除动作标成安装（真机 GUI 发现）')
  await click(again)
  assert.deepEqual(findCall(h, 'uninstall')[0], { kind: 'uninstall', name: 'foo', sourceId: 'ab12cd34ef56ab78' })
  assert.equal(findCall(h, 'catalog').length, 2, '卸载后重拉一次目录（两侧必须一致）')
  INSTALLED = []
})

test('台账区：displayName 与 name 同名时行首不重复显示', async () => {
  INSTALLED = [{ name: 'algorithmic-art', displayName: 'algorithmic-art', sourceLabel: 'anthropics/skills', sourceId: 'ab12cd34ef56ab78', mode: 'copy', targetRoot: 'user-dsh', orphan: false, modifiedCount: 0 }]
  const h = harness(OK_PAYLOAD)
  await h.section.load()
  const meta = nodes(installedCard(h)).find(n => n.className === 'dshh-dup-meta')
  assert.equal(meta.textContent.split('algorithmic-art').length - 1, 0, `同名不该在 meta 里再念一遍，实读=${meta.textContent}`)
  assert.ok(meta.textContent.includes('@ anthropics/skills') && meta.textContent.includes('· user-dsh'), '来源与落点仍要说全')

  INSTALLED = [{ name: 'foo', displayName: 'Foo', sourceLabel: 'acme/skills', sourceId: 'ab12cd34ef56ab78', mode: 'copy', targetRoot: 'user-dsh', orphan: false, modifiedCount: 0 }]
  const h2 = harness(OK_PAYLOAD)
  await h2.section.load()
  const meta2 = nodes(installedCard(h2)).find(n => n.className === 'dshh-dup-meta')
  assert.ok(meta2.textContent.includes('foo'), '显示名与目录名不同时保留目录名做对照')
  INSTALLED = []
})

test('检查更新钮：调 update-check 并把「可更新到 <sha8>」上桌', async () => {
  INSTALLED = [{ name: 'foo', sourceLabel: 'acme/skills', sourceId: 'ab12', mode: 'copy', targetRoot: 'user-dsh' }]
  UPDATES = [{ name: 'foo', stale: true, latestSha: 'deadbeefcafe1234', installedSha: 'a'.repeat(40) }]
  const h = harness(OK_PAYLOAD)
  await h.section.load()
  const toolbar = h.section.node.children.find(n => n.className === 'dshh-toolbar')
  const updateBtn = toolbar.children.filter(n => n.tagName === 'button').pop()
  await updateBtn.listeners.click()
  assert.equal(findCall(h, 'update-check').length, 1)
  const box = JSON.stringify(installsBoxOf(h))
  assert.ok(box.includes('deadbeef'), '新鲜度要给出目标 sha，不能只说「可更新」')
  assert.equal(updateBtn.attrs.disabled, undefined, '检查完必须重新可点')
  INSTALLED = []
  UPDATES = []
})

test('安装走异步：卡片显示 stage/计数，并提供取消钮', async () => {
  const h = harness(OK_PAYLOAD)
  let polls = 0
  h.api.marketInstallApply = async () => ({ ok: true, jobId: 'j-9', job: { id: 'j-9', state: 'running', stage: 'fetch', progress: { done: 0, total: 2 } } })
  h.api.marketJob = async (id) => {
    polls += 1
    return { ok: true, job: polls === 1
      ? { id, state: 'running', stage: 'fetch', progress: { done: 1, total: 2 } }
      : { id, state: 'done', stage: 'done', progress: { done: 2, total: 2 } } }
  }
  await h.section.load()
  await previewBtn(h).listeners.click()
  await confirmBtn(h).listeners.click()

  assert.ok(polls >= 2, '进度靠轮询，不靠猜')
  assert.equal(h.section.state.job, null, '收尾后不应留一个进度的壳')
  assert.equal(findCall(h, 'catalog').length, 2, '装完重拉目录')
})

// ---------------------------------------------------------------- 内置源与首屏预算（rc.5）
const toolbarOf = (section) => section.node.children[0]
const selectOf = (section) => toolbarOf(section).children[1]
const optionTexts = (section) => selectOf(section).children.map(o => o.textContent)

test('内置 / 待扫标记进下拉文本，状态行明说还欠几个源', async () => {
  const h = harness({
    entries: [ENTRY],
    sources: [
      { id: ENTRY.sourceId, label: 'anthropics/skills', hit: true, builtin: true, cacheAgeMs: 0, entries: 1 },
      { id: 'ff00ff00ff00ff00', label: 'obra/superpowers', hit: false, builtin: true, deferred: true, entries: 0 },
    ],
    rejected: [], deferred: ['ff00ff00ff00ff00'], takenAt: 1,
  })
  await h.section.load()

  const texts = optionTexts(h.section)
  assert.equal(texts.length, 3, '全部来源 + 2 个源')
  assert.match(texts[1], /内置/)
  assert.match(texts[2], /内置/)
  assert.match(texts[2], /待扫/)
  const status = h.section.node.children.find(n => n.className === 'dshh-market-status')
  assert.match(status.textContent, /待扫: 1/, '被押后的源必须可见，不能界面上“凭空缺席”')
})

test('目录还在路上（或挂了）也要有源下拉：/market/sources 先填', async () => {
  const h = harness(null)
  h.api.marketCatalog = async () => { throw new Error('boom') }
  h.api.marketSources = async () => ({ sources: [{ id: ENTRY.sourceId, owner: 'mattpocock', repo: 'skills', builtin: true }] })
  await h.section.load()

  const texts = optionTexts(h.section)
  assert.equal(texts.length, 2)
  assert.match(texts[1], /mattpocock\/skills/, '源台账只有 owner/repo，label 缺失时要能拼出来')
  assert.match(texts[1], /内置/)
})

test('下拉选源即重拉（单源服务端不受首屏预算限制）', async () => {
  const h = harness(OK_PAYLOAD)
  await h.section.load()
  const sel = selectOf(h.section)
  sel.value = ENTRY.sourceId
  await sel.listeners.change()

  assert.deepEqual(findCall(h, 'catalog').at(-1), { q: '', source: ENTRY.sourceId, refresh: false })
})

test('服务端仍在扫描冷源（warming）：保持加载态并自动续等，下一趟出卡后停下', async () => {
  const h = harness(null, { warmPollMs: 1 })
  let catalogCalls = 0
  h.api.marketCatalog = async () => {
    catalogCalls += 1
    if (catalogCalls === 1) {
      return {
        entries: [], warming: true, deferred: [ENTRY.sourceId], rejected: [], takenAt: 1,
        sources: [{ id: ENTRY.sourceId, label: 'acme/skills', hit: false, deferred: true, warming: true, entries: 0 }],
      }
    }
    return { ...OK_PAYLOAD, warming: false, deferred: [] }
  }

  await h.section.load()
  assert.equal(h.section.state.loading, false)
  assert.equal(h.section.state.warming, true)
  assert.ok(nodes(listOf(h)).some(n => n.attrs?.['data-skeleton'] === 'card'), '冷源仍在扫时不能把骨架屏换成空态')

  for (let i = 0; i < 100 && catalogCalls < 2; i += 1) await new Promise(resolve => setTimeout(resolve, 2))
  assert.equal(catalogCalls, 2, 'warming 消失前应自动续等下一趟')
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(h.section.state.warming, false)
  assert.equal(h.section.state.entries.length, 1)
  assert.ok(JSON.stringify(listOf(h)).includes('Foo'), '第二趟应渲染真实卡片')
  assert.equal(catalogCalls, 2, 'warming 消失后不能继续空转轮询')
})

test('市场 UI 文案本地化：排序项/全部筛选/审计徽章/待补全占位', async () => {
  const pending = { ...ENTRY, name: 'pending-one', displayName: 'Pending One', description: '', auditVerdict: 'unknown', pending: true, pendingReason: 'timeout' }
  const h = harness({ entries: [pending], sources: [], rejected: [], takenAt: 1 })
  await h.section.load()
  const all = nodes(h.section.node)
  const sort = all.find(n => String(n.className).includes('dshh_v2_market_sort'))
  assert.ok(sort, '排序下拉存在')
  assert.deepEqual(sort.children.map(o => o.textContent), [dict('zh').marketSortName, dict('zh').marketSortSource, dict('zh').marketSortAudit])
  const chip = all.find(n => hasClass(n, 'dshh_v2_market_chip'))
  assert.equal(chip.textContent, `${dict('zh').marketAll} (1)`)
  assert.ok(!String(chip.textContent).startsWith('all '), '筛选首项不再裸露英文 all')
  const badges = all.find(n => hasClass(n, 'dshh_v2_market_badges'))
  assert.ok(badges.children.some(n => n.textContent === dict('zh').marketVerdictUnknown), 'unknown 应译成待补全')
  assert.ok(!badges.children.some(n => n.textContent === 'unknown'))
  const desc = all.find(n => String(n.className).includes('dshh_v2_market_desc'))
  assert.equal(desc.textContent, dict('zh').marketPendingDescription)
})

test('英文界面同样本地化：Passed/Pending/All/By name', async () => {
  const entries = [
    { ...ENTRY, auditVerdict: 'ok' },
    { ...ENTRY, name: 'two', displayName: 'Two', auditVerdict: 'unknown', pending: true },
  ]
  const h = harness({ entries, sources: [], rejected: [], takenAt: 1 }, { lang: 'en', t: dict('en') })
  await h.section.load()
  const all = nodes(h.section.node)
  const sort = all.find(n => String(n.className).includes('dshh_v2_market_sort'))
  assert.deepEqual(sort.children.map(o => o.textContent), ['By name', 'By source', 'By audit'])
  const chip = all.find(n => hasClass(n, 'dshh_v2_market_chip'))
  assert.equal(chip.textContent, 'All (2)')
  const badges = all.filter(n => hasClass(n, 'dshh_v2_market_badges')).flatMap(n => n.children.map(c => c.textContent))
  assert.ok(badges.includes('Passed'), 'ok → Passed')
  assert.ok(badges.includes('Pending'), 'unknown → Pending')
  assert.ok(!badges.includes('ok') && !badges.includes('unknown'))
})
