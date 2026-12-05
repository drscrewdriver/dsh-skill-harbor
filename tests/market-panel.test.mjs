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

function harness(payload) {
  const calls = []
  const api = {
    marketCatalog: async (opts) => { calls.push(opts); return payload },
    marketItem: async (sourceId, name) => { calls.push({ kind: 'item', sourceId, name }); return { entry: { ...ENTRY }, content: 'BODY', audit: { verdict: 'ok', findings: [] } } },
  }
  const doc = makeDoc()
  const section = createMarketSection({ api, t: dict('zh'), document: doc })
  return { api, doc, section, calls }
}

const OK_PAYLOAD = {
  entries: [ENTRY],
  sources: [{ id: ENTRY.sourceId, label: 'acme/skills', hit: true, cacheAgeMs: 90_000, entries: 1 }],
  rejected: [],
  takenAt: 1,
}

test('首次 load：拉目录并渲染条目行与状态行', async () => {
  const h = harness(OK_PAYLOAD)
  await h.section.load()

  assert.deepEqual(h.calls[0], { q: '', source: '', refresh: false })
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
  const list = h.section.node.children.find(n => n.className === 'dshh-market-list')
  assert.equal(list.children[0].className, 'dshh-empty')
  assert.equal(list.children[0].textContent, 'boom')
  assert.equal(h.section.state.loading, false)
})

test('空目录走空态文案（不是把旧列表留着）', async () => {
  const h = harness({ entries: [], sources: [], rejected: [], takenAt: 1 })
  await h.section.load()
  const list = h.section.node.children.find(n => n.className === 'dshh-market-list')
  assert.equal(list.children[0].className, 'dshh-empty')
  assert.equal(list.children[0].textContent, dict('zh').marketEmpty)
})

test('名称不合规的条目带「名称不合规」徽章；安装按钮在 rc.0 是 disabled 占位', async () => {
  const bad = { ...ENTRY, name: '文章转PPT底稿', nameValid: false, slug: 'ppt', auditVerdict: 'fail' }
  const h = harness({ entries: [bad], sources: [], rejected: [], takenAt: 1 })
  await h.section.load()
  const list = h.section.node.children.find(n => n.className === 'dshh-market-list')
  const row = list.children[0]
  const badges = row.children.find(n => n.className === 'dshh-market-badges')
  assert.ok(badges.children.some(n => n.textContent === dict('zh').marketNameInvalid), '应标名称不合规')
  assert.ok(badges.children.some(n => n.textContent === 'fail'), '审计档位原样透出')
  const install = row.children.filter(n => n.tagName === 'button').pop()
  assert.equal(install.attrs.disabled, true, 'rc.0 不给可点的安装按钮（接口在 rc.1）')
})

test('详情按钮点击 → 拉 item 并渲染正文与 findings', async () => {
  const h = harness(OK_PAYLOAD)
  await h.section.load()
  const list = h.section.node.children.find(n => n.className === 'dshh-market-list')
  const detailBtn = list.children[0].children.filter(n => n.tagName === 'button')[0]
  assert.ok(detailBtn.listeners.click, '详情按钮必须挂上 click')
  await detailBtn.listeners.click()

  assert.deepEqual(h.calls[1], { kind: 'item', sourceId: ENTRY.sourceId, name: 'foo' })
  const detail = h.section.node.children.find(n => n.className === 'dshh-market-detail')
  assert.ok(JSON.stringify(detail).includes('BODY'), '正文应渲染进详情区')
})
