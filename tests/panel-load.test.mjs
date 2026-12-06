import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createPanel } from '../src/client/panel.js'
import { api, dict } from '../src/client/api.js'

/**
 * 最小 DOM 替身：panel/dropzone/market 都在**调用时**读全局 document，
 * 所以替身必须全程持有（一还原，后续渲染就打到 undefined）。
 */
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
    appendChild(kid) { this.children.push(kid); return kid },
    replaceChildren(...kids) { this.children = [...kids] },
    addEventListener(type, fn) { this.listeners[type] = fn },
    remove() {},
  })
  return {
    createElement: makeNode,
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
    getElementById: () => null,
    head: makeNode('head'),
  }
}

function textOf(node) {
  if (node == null) return ''
  let out = String(node.textContent ?? '')
  for (const kid of node.children ?? []) out += ' ' + textOf(kid)
  return out
}

/** 等异步链跑完：重试用 setTimeout，得连拍让宏任务落地。 */
async function settle(rounds = 120) {
  for (let i = 0; i < rounds; i += 1) await new Promise(resolve => setTimeout(resolve, 0))
}

// 行形状必须贴真实 /list 回包：renderTable 直读 skill.shadowedBy.source，
// 缺字段会让测试炸在替身上而不是炸在待验行为上
const SKILLS = [{
  name: 'agent-reach', path: '/x/agent-reach', source: 'user-agents', rank: 500,
  fileState: 'provider-file', modelInvocable: true, announcementChars: 128,
  shadowedBy: null, writable: false,
}]

const CATALOG_OK = {
  entries: [],
  sources: [{ id: 'ab12cd34ef56ab78', label: 'acme/skills', hit: true, cacheAgeMs: 0, entries: 0 }],
  rejected: [],
  takenAt: 1,
}

/**
 * 起一个面板。`make` 收 `{ calls }` 返回要覆盖的 api —— **必须是函数形态**：
 * 若直接写对象字面量去引用 harness 返回值里的 `calls`，那句解构还没落地（TDZ），
 * 首帧调用会抛 ReferenceError 并被面板的 catch 吞掉，测试就会「因写错而失败」。
 */
function harness(make = () => ({})) {
  const calls = []
  const api = {
    list: async () => { calls.push('list'); return { takenAt: 1, skills: SKILLS, duplicates: [], totals: { all: 1 } } },
    listDisabled: async () => { calls.push('listDisabled'); return { disabled: [] } },
    audit: async () => { calls.push('audit'); return { rows: [] } },
    budget: async () => { calls.push('budget'); return { total: 0 } },
    marketCatalog: async () => { calls.push('catalog'); return CATALOG_OK },
    marketItem: async () => ({ entry: {}, content: '', audit: { verdict: 'ok', findings: [] } }),
    marketInstalls: async () => { calls.push('installs'); return { ok: true, installs: [] } },
    marketUpdateCheck: async () => ({ ok: true, items: [] }),
    ...make({ calls }),
  }
  globalThis.document = makeDoc()
  const panel = createPanel({ lang: 'zh', api, retryDelayMs: 0 })
  const tabs = panel.node.children[0]
  const clickTab = (id) => {
    tabs.children[['overview', 'audit', 'budget', 'market'].indexOf(id)].listeners.click()
  }
  const count = (tag) => calls.filter(x => x === tag).length
  return { calls, count, clickTab, body: () => panel.node.children[1] }
}

test('首屏 /list 回空表时有界重试，拿到条目才停', async () => {
  let n = 0
  const { count, body } = harness(({ calls }) => ({
    list: async () => {
      calls.push('list')
      n += 1
      // 前两次像「宿主还没就绪」那样回空表，第三次才有内容
      const skills = n >= 3 ? SKILLS : []
      return { takenAt: 1, skills, duplicates: [], totals: { all: skills.length } }
    },
  }))
  await settle()
  assert.equal(count('list'), 3, `空表要重试、有条目要早停，实调 ${count('list')} 次`)
  assert.ok(textOf(body()).includes('agent-reach'), '重试成功后列表必须上桌')
  assert.ok(!textOf(body()).includes(dict('zh').noSkills), '不能再停在「没有找到技能」')
})

test('首屏 /list 抛错也重试，恢复后不留错误行', async () => {
  let n = 0
  const { count, body } = harness(({ calls }) => ({
    list: async () => {
      calls.push('list')
      n += 1
      if (n === 1) throw new Error('路由还没就绪')
      return { takenAt: 1, skills: SKILLS, duplicates: [], totals: { all: 1 } }
    },
  }))
  await settle()
  assert.ok(count('list') >= 2, `抛错后必须重试，实调 ${count('list')} 次`)
  const txt = textOf(body())
  assert.ok(txt.includes('agent-reach'), '恢复后列表要上桌')
  assert.ok(!txt.includes('路由还没就绪'), `瞬时错误恢复后不该还挂着错误行：${txt.slice(0, 120)}`)
})

test('市场闸门：首次加载失败后切走再切回必须重新请求（不再永久「加载中…」）', async () => {
  let n = 0
  const { count, clickTab, body } = harness(({ calls }) => ({
    marketCatalog: async () => {
      calls.push('catalog')
      n += 1
      if (n === 1) throw new Error('catalog-hang')
      return CATALOG_OK
    },
  }))
  clickTab('market')
  await settle()
  assert.equal(count('catalog'), 1, '首次进入拉一次')
  const first = textOf(body())
  assert.ok(!first.includes(dict('zh').loading), `失败后必须离开「加载中…」相位，实读=${first.slice(0, 140)}`)

  clickTab('overview')
  await settle()
  clickTab('market')
  await settle()
  assert.equal(count('catalog'), 2, '失败过就不能被一次性闸门挡死，切回来要再拉')
})

test('首屏读取挂超时信号；长任务请求不套', async () => {
  const savedFetch = globalThis.fetch
  const savedDoc = globalThis.document
  const seen = []
  globalThis.document = undefined
  globalThis.fetch = async (url, opts) => {
    seen.push({ url: String(url), hasSignal: opts?.signal !== undefined })
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({}) }
  }
  try {
    await api.list()
    await api.marketCatalog({})
    await api.marketInstalls()
    await api.marketInstallApply({ previewToken: 't', confirm: true })
  } finally {
    globalThis.fetch = savedFetch
    globalThis.document = savedDoc
  }
  assert.equal(seen.length, 4, `四条请求都要发出去，实发 ${seen.length}`)
  assert.ok(seen[0].hasSignal, '/list 必须带超时信号，否则挂住的请求会把界面钉死在「加载中…」')
  assert.ok(seen[1].hasSignal, '/market/catalog 必须带超时信号')
  assert.equal(seen[2].hasSignal, false, `/market/installs 是本地读盘，不该被套超时：${seen[2].url}`)
  assert.equal(seen[3].hasSignal, false, 'install-apply 是几十秒级长任务，不能被超时打断')
})
