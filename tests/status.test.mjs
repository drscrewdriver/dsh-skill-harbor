/**
 * 诊断条契约（0.9.66）：状态四值、过期标记、DOM 落地。
 * 每例都对应一次「假绿 / 把十分钟前的快照当现在」的事故。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  DEFAULT_STALE_MS,
  STATUS_CLASS,
  STATUS_KINDS,
  STATUS_STATES,
  ageOf,
  attentionTiles,
  renderStatusBar,
  staleOf,
  stateOf,
  statusTiles,
} from '../src/client/status.js'

const NOW = 1_700_000_000_000

function fakeDoc() {
  const node = (tag) => ({
    tag,
    children: [],
    attributes: {},
    className: '',
    textContent: '',
    appendChild(child) { this.children.push(child) },
    setAttribute(name, value) { this.attributes[name] = String(value) },
    getAttribute(name) { return this.attributes[name] },
  })
  return { createElement: node }
}

test('stateOf recognises booleans and the word list, and nothing else', () => {
  assert.equal(stateOf(true), 'ok')
  assert.equal(stateOf(false), 'error')
  assert.equal(stateOf('up'), 'ok')
  assert.equal(stateOf('LISTENING'), 'ok')
  assert.equal(stateOf('degraded'), 'warn')
  assert.equal(stateOf('down'), 'error')
  assert.equal(stateOf({ ok: true }), 'ok')
  assert.equal(stateOf({ ok: false }), 'error')
  assert.equal(stateOf({ state: 'ready' }), 'ok')
  assert.equal(stateOf({ status: 'closed' }), 'error')
  assert.equal(stateOf({ error: 'boom' }), 'error')
  assert.equal(stateOf({ error: '' }), 'unknown')
})

test('anything this build cannot read is unknown, never ok', () => {
  for (const value of [undefined, null, {}, [], 0, 1, Number.NaN, 'sideways', { state: 'yes' }]) {
    assert.notEqual(stateOf(value), 'ok', `expected unknown-ish for ${JSON.stringify(value)}`)
    assert.notEqual(stateOf(value), 'warn')
  }
  assert.equal(stateOf('sideways'), 'unknown')
  assert.equal(stateOf(42), 'unknown')
})

test('the three tiles never claim ok without a reading', () => {
  const tiles = statusTiles({}, { now: NOW })
  assert.deepEqual(tiles.map((tile) => tile.kind), STATUS_KINDS)
  assert.deepEqual(tiles.map((tile) => tile.state), ['unknown', 'unknown', 'unknown'])
  for (const tile of tiles) assert.equal(tile.stateWord, '状态未知')
  assert.ok(STATUS_STATES.includes('unknown'))
})

test('the budget tile turns warn when a skill is over the limit', () => {
  const calm = statusTiles({ gateway: 'up', listener: { ok: true, port: 4318 }, budget: { takenAt: NOW, count: 4, announcedCount: 3, overLimit: [] } }, { now: NOW })
  assert.equal(calm[0].state, 'ok')
  assert.equal(calm[1].state, 'ok')
  assert.equal(calm[1].value, '4318')
  assert.equal(calm[2].state, 'ok')
  assert.equal(calm[2].value, '3/4 条被通告')
  // 只报端口不是「活着」的证据：没有状态字段就还是 unknown
  assert.equal(statusTiles({ listener: { port: 4318 } }, { now: NOW })[1].state, 'unknown')
  const loud = statusTiles({ budget: { takenAt: NOW, count: 4, announcedCount: 2, overLimit: [{ name: 'huge' }] } }, { now: NOW })
  assert.equal(loud[2].state, 'warn')
  assert.equal(loud[2].value, '1 条超限')
})

test('ageOf reads nothing from a timestamp it cannot parse', () => {
  assert.equal(ageOf(undefined, NOW), null)
  assert.equal(ageOf(null, NOW), null)
  assert.equal(ageOf(0, NOW), null)
  assert.equal(ageOf('1700000000000', NOW), null)
  assert.equal(ageOf(NOW - 5_000, NOW), 5_000)
  assert.equal(ageOf(NOW, NOW), 0)
  assert.equal(ageOf(NOW + 5_000, NOW), 0)
})

test('staleOf respects the TTL and treats a missing stamp as stale', () => {
  assert.deepEqual(staleOf(NOW - 1_000, NOW), { stale: false, ageMs: 1_000 })
  assert.equal(staleOf(NOW - DEFAULT_STALE_MS - 1, NOW).stale, true)
  assert.equal(staleOf(undefined, NOW).stale, true)
  assert.equal(staleOf(NOW - 1_000, NOW, 500).stale, true)
  assert.equal(staleOf(NOW - 1_000, NOW, 0).stale, false)
})

test('a stale reading keeps its numbers and says out loud how old it is', () => {
  const tiles = statusTiles({ gateway: 'up', takenAt: NOW - 10 * 60_000 }, { now: NOW })
  assert.equal(tiles[0].state, 'ok')
  assert.equal(tiles[0].stale, true)
  assert.equal(tiles[0].staleWord, '数据过期（10 分钟前）')
  const fresh = statusTiles({ gateway: 'up', takenAt: NOW - 1_000 }, { now: NOW })
  assert.equal(fresh[0].stale, false)
  assert.equal(fresh[0].staleWord, '')
})

test('a stale budget reading reports the age too, and attentionTiles lists only real trouble', () => {
  const tiles = statusTiles({ gateway: 'down', budget: { takenAt: NOW - 2 * 3_600_000, count: 1, announcedCount: 1, overLimit: [] } }, { now: NOW })
  assert.equal(tiles[2].staleWord, '数据过期（2 小时前）')
  assert.deepEqual(attentionTiles(tiles).map((tile) => tile.kind), ['gateway'])
  assert.equal(attentionTiles(statusTiles({}, { now: NOW })).length, 0)
  assert.equal(attentionTiles(undefined).length, 0)
})

test('renderStatusBar paints the model without touching a global document', () => {
  const doc = fakeDoc()
  const bar = renderStatusBar(doc, statusTiles({ gateway: 'up', takenAt: NOW - 10 * 60_000 }, { now: NOW }))
  assert.equal(bar.className, STATUS_CLASS.bar)
  assert.equal(bar.getAttribute('role'), 'status')
  assert.equal(bar.children.length, 3)
  const gateway = bar.children[0]
  assert.equal(gateway.getAttribute('data-kind'), 'gateway')
  assert.equal(gateway.getAttribute('data-state'), 'ok')
  assert.equal(gateway.children[0].textContent, '网关')
  assert.equal(gateway.children[1].textContent, '正常')
  assert.equal(gateway.children[2].textContent, '数据过期（10 分钟前）')
  const budget = bar.children[2]
  assert.equal(budget.getAttribute('data-kind'), 'budget')
  assert.equal(budget.getAttribute('data-state'), 'unknown')
  assert.equal(budget.children[1].textContent, '状态未知')
  assert.equal(budget.children.length, 2, 'an unknown tile carries no stale badge')
})

test('renderStatusBar refuses a document it cannot use and skips junk tiles', () => {
  assert.equal(renderStatusBar(undefined, []), null)
  assert.equal(renderStatusBar({}, []), null)
  const doc = fakeDoc()
  const bar = renderStatusBar(doc, [null, { kind: 'gateway', state: 'ok', label: '网关', value: '在线' }])
  assert.equal(bar.children.length, 1)
})
