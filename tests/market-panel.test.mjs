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
    marketInstallPreview: async (body) => { calls.push({ kind: 'preview', ...body }); return PREVIEW },
    marketInstallApply: async (body) => { calls.push({ kind: 'apply', ...body }); return { ok: true, name: 'foo' } },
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

/** 预览回包（ok 档）：面板必须把「写哪些文件 / 落到哪」原样上桌。 */
const PREVIEW = {
  ok: true, previewToken: 'tok-1', needsConfirm: false, mode: 'copy',
  entry: { name: 'foo', finalName: 'foo', renamed: false, audit: { verdict: 'ok', findings: [] } },
  targetRoot: { source: 'user-dsh', path: 'C:/dsh/roots/user-dsh' },
  willWrite: ['SKILL.md', 'helper.md'], warnings: [],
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

test('名称不合规的条目带「名称不合规」徽章；预览按钮可点（真接口在 rc.1）', async () => {
  const bad = { ...ENTRY, name: '文章转PPT底稿', nameValid: false, slug: 'ppt', auditVerdict: 'fail' }
  const h = harness({ entries: [bad], sources: [], rejected: [], takenAt: 1 })
  await h.section.load()
  const list = h.section.node.children.find(n => n.className === 'dshh-market-list')
  const row = list.children[0]
  const badges = row.children.find(n => n.className === 'dshh-market-badges')
  assert.ok(badges.children.some(n => n.textContent === dict('zh').marketNameInvalid), '应标名称不合规')
  assert.ok(badges.children.some(n => n.textContent === 'fail'), '审计档位原样透出')
  const preview = row.children.filter(n => n.tagName === 'button').pop()
  assert.equal(preview.attrs.disabled, undefined, 'rc.1 起预览按钮可点（预览本身零写盘）')
})

test('台账命中的条目：进不了预览（同名重装只会 409），带「已安装」徽章', async () => {
  const hit = { ...ENTRY, installed: { mode: 'copy', targetRoot: 'user-dsh', stale: false, at: 1 } }
  const h = harness({ entries: [hit], sources: [], rejected: [], takenAt: 1 })
  await h.section.load()
  const list = h.section.node.children.find(n => n.className === 'dshh-market-list')
  const badges = list.children[0].children.find(n => n.className === 'dshh-market-badges')
  assert.ok(badges.children.some(n => n.textContent === dict('zh').marketInstalled))
  const preview = list.children[0].children.filter(n => n.tagName === 'button').pop()
  assert.equal(preview.attrs.disabled, true)
  assert.equal(preview.attrs.title, dict('zh').marketInstallSoon, '锁住得说清为什么锁')
})

test('可更新条目（sha 已变）：只打「可更新」徽章，安装依旧锁住（rc.2 才做更新）', async () => {
  const stale = { ...ENTRY, installed: { mode: 'copy', targetRoot: 'user-dsh', stale: true, at: 1 } }
  const h = harness({ entries: [stale], sources: [], rejected: [], takenAt: 1 })
  await h.section.load()
  const list = h.section.node.children.find(n => n.className === 'dshh-market-list')
  const badges = list.children[0].children.find(n => n.className === 'dshh-market-badges')
  assert.ok(badges.children.some(n => n.textContent === dict('zh').marketStale))
  const preview = list.children[0].children.filter(n => n.tagName === 'button').pop()
  assert.equal(preview.attrs.disabled, true, '同名已在盘上，预览只会换来 409，不给可点的死路')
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

// ---------------------------------------------------------------- rc.1 安装预览卡
function previewBtn(h) {
  const list = h.section.node.children.find(n => n.className === 'dshh-market-list')
  return list.children[0].children.filter(n => n.tagName === 'button')[1]
}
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

  assert.deepEqual(h.calls[1], { kind: 'preview', sourceId: ENTRY.sourceId, name: 'foo', targetSource: 'user-dsh' })
  const box = JSON.stringify(previewBox(h))
  assert.ok(box.includes('helper.md'), '待写清单要逐条列出，不能只说「会装一些文件」')
  assert.ok(box.includes('user-dsh'), '落到哪个根要写出来')
  assert.equal(h.section.state.armed, false, 'ok 档不需上膛')
  assert.equal(h.calls.filter(c => 'q' in c).length, 1, '预览阶段不应重拉目录')
})

test('needsConfirm：第一次点击只上膛，第二次才带 confirm 落盘', async () => {
  const h = harness(OK_PAYLOAD)
  h.api.marketInstallPreview = async () => ({
    ...PREVIEW, needsConfirm: true, warnings: ['正文含 curl | sh'],
    entry: { ...PREVIEW.entry, audit: { verdict: 'warn', findings: [] } },
  })
  const applies = []
  h.api.marketInstallApply = async body => { applies.push(body); return { ok: true, name: 'foo' } }

  await h.section.load()
  await previewBtn(h).listeners.click()
  assert.equal(confirmBtn(h).textContent, dict('zh').marketConfirmArm, '未上膛时按钮就得把「有警告」写在脸上')

  await confirmBtn(h).listeners.click()
  assert.deepEqual(applies, [], 'warn 档第一次点击不得落盘')
  assert.equal(h.section.state.armed, true)
  assert.equal(confirmBtn(h).textContent, dict('zh').marketConfirmYes, '上膛后按钮换成「确认安装」')

  await confirmBtn(h).listeners.click()
  assert.deepEqual(applies, [{ previewToken: 'tok-1', confirm: true }])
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
  assert.equal(h.calls.filter(c => 'q' in c).length, 1, '没装成就不重拉目录')
})
