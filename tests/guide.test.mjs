/**
 * 首用引导契约（0.9.75）：三态互斥、空态三步、网关未连的替代文案、跳过只持久化一次。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { GUIDE_KEY, GUIDE_STEPS, describeGuide, isSkipped, markSkipped, renderGuide } from '../src/client/guide.js'

function fakeDoc() {
  function make(tag) {
    return {
      tagName: tag,
      className: '',
      textContent: '',
      children: [],
      props: {},
      listeners: {},
      append(child) { this.children.push(child); return child },
      setAttribute(name, value) { this.props[name] = value },
      getAttribute(name) { return this.props[name] },
      addEventListener(type, fn) { this.listeners[type] = fn },
      click() { this.listeners.click?.({}) },
    }
  }
  return { createElement: make }
}

function memoryStorage(seed = {}) {
  const data = { ...seed }
  return {
    writes: [],
    getItem(key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null },
    setItem(key, value) { this.writes.push([key, value]); data[key] = value },
  }
}

function collect(node, tag) {
  const out = []
  const walk = (entry) => {
    if (entry.tagName === tag) out.push(entry)
    for (const child of entry.children ?? []) walk(child)
  }
  walk(node)
  return out
}

test('the three states are mutually exclusive and ordered by what the user can act on', () => {
  assert.equal(describeGuide({ skipped: true, workspace: false }).mode, 'skipped', 'skip wins over everything')
  assert.equal(describeGuide({ workspace: false, rows: [{ name: 'a' }] }).mode, 'no-workspace')
  assert.equal(describeGuide({ workspace: true, rows: [] }).mode, 'empty')
  assert.equal(describeGuide({ workspace: true, rows: [{ name: 'a' }] }).mode, 'steps')
  assert.equal(describeGuide({}).mode, 'empty', 'a host that says nothing is treated as an empty workspace')
})

test('only the actionable states carry the three steps, and an offline gateway says so', () => {
  assert.deepEqual(describeGuide({ rows: [] }).steps, GUIDE_STEPS)
  assert.deepEqual(describeGuide({ rows: [] }).steps, ['drop', 'audit', 'enable'])
  assert.deepEqual(describeGuide({ workspace: false }).steps, [])
  assert.deepEqual(describeGuide({ skipped: true }).steps, [])
  assert.equal(describeGuide({ rows: [], gateway: false }).note, 'gateway-offline')
  assert.equal(describeGuide({ rows: [], gateway: 'offline' }).note, 'gateway-offline')
  assert.equal(describeGuide({ rows: [], gateway: true }).note, '')
})

test('a skipped guide renders nothing at all', () => {
  assert.equal(renderGuide(fakeDoc(), { state: describeGuide({ skipped: true }) }), null)
})

test('the empty state renders the three steps in order and an offline note', () => {
  const node = renderGuide(fakeDoc(), { state: describeGuide({ rows: [], gateway: false }) })
  assert.equal(node.props['data-mode'], 'empty')
  assert.deepEqual(collect(node, 'li').map((item) => item.props['data-step']), ['drop', 'audit', 'enable'])
  const note = collect(node, 'p').find((p) => p.props['data-note'] === 'gateway-offline')
  assert.ok(note !== undefined, 'the offline gateway must be stated before the user clicks audit')
  assert.match(note.textContent, /网关未连接/)
})

test('the no-workspace state offers choosing a directory instead of a refresh', () => {
  const seen = []
  const node = renderGuide(fakeDoc(), {
    state: describeGuide({ workspace: false }),
    onOpen: () => seen.push('open'),
    onSkip: () => seen.push('skip'),
  })
  assert.equal(node.props['data-mode'], 'no-workspace')
  assert.equal(collect(node, 'li').length, 0, 'no steps: the problem is upstream of the steps')
  const buttons = collect(node, 'button')
  assert.equal(buttons.length, 2)
  buttons[1].click()
  buttons[0].click()
  assert.deepEqual(seen, ['open', 'skip'])
})

test('skipping persists exactly once and reads back as skipped', () => {
  const storage = memoryStorage()
  assert.equal(isSkipped(storage), false)
  assert.equal(markSkipped(storage), true)
  assert.deepEqual(storage.writes, [[GUIDE_KEY, 'skipped']])
  assert.equal(markSkipped(storage), false, 'a second click must not write again')
  assert.equal(storage.writes.length, 1)
  assert.equal(isSkipped(storage), true)
  assert.equal(isSkipped(undefined), false, 'a missing storage never reports skipped')
  assert.equal(markSkipped({}), false)
})
