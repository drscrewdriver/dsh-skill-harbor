/**
 * 操作条契约（0.9.74）：只改自己那一小块、队列上限 3、撤销回原 id、句柄惰性。
 * 对应真机症状：一次启用把整页重画（焦点与滚动丢失）、连点堆出五条、撤销撤到别人头上。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { TOAST_LANE_CLASS, TOAST_LIMIT, createToasts } from '../src/client/toast.js'

function fakeDoc() {
  function make(tag) {
    return {
      tagName: tag,
      className: '',
      textContent: '',
      children: [],
      parent: null,
      props: {},
      listeners: {},
      append(child) { child.parent = this; this.children.push(child); return child },
      remove() { if (this.parent !== null) this.parent.children = this.parent.children.filter((n) => n !== this) },
      setAttribute(name, value) { this.props[name] = value },
      getAttribute(name) { return this.props[name] },
      addEventListener(type, fn) { this.listeners[type] = fn },
      click() { this.listeners.click?.({}) },
    }
  }
  return { createElement: make }
}

function nodesOf(node) {
  const list = []
  const walk = (entry) => {
    if (entry.props?.['data-toast'] !== undefined) list.push(entry)
    for (const child of entry.children ?? []) walk(child)
  }
  walk(node)
  return list
}

function buttonsOf(entry) {
  return (entry.children ?? []).filter((child) => child.tagName === 'button')
}

test('the lane announces politely and carries no page-level render hook', () => {
  const lane = createToasts({ doc: fakeDoc() })
  assert.equal(lane.node.className, TOAST_LANE_CLASS)
  assert.equal(lane.node.props.role, 'status')
  assert.equal(lane.node.props['aria-live'], 'polite')
  assert.equal(TOAST_LIMIT, 3)
})

test('pushing a second toast leaves the first node untouched (no full re-render)', () => {
  const lane = createToasts({ doc: fakeDoc() })
  const first = lane.push({ tone: 'ok', message: '已启用 mcp-bridge' })
  const firstNode = nodesOf(lane.node)[0]
  const second = lane.push({ tone: 'error', message: '卸载失败' })
  assert.equal(nodesOf(lane.node).length, 2)
  assert.equal(nodesOf(lane.node)[0], firstNode, 'the existing node is the same object, not a rebuild')
  assert.notEqual(first, second)
})

test('the queue keeps three and the evicted handle goes inert', () => {
  let dismissed = 0
  const lane = createToasts({ doc: fakeDoc(), onDismiss: () => { dismissed += 1 } })
  const ids = [
    lane.push({ message: 'one' }),
    lane.push({ message: 'two' }),
    lane.push({ message: 'three' }),
    lane.push({ message: 'four' }),
  ]
  assert.deepEqual(lane.items().map((item) => item.message), ['two', 'three', 'four'])
  assert.equal(lane.dismiss(ids[0]), false, 'the evicted toast cannot be dismissed a second time')
  assert.equal(dismissed, 0, 'eviction is not a user dismissal')
  assert.equal(lane.dismiss(ids[3]), true)
  assert.equal(dismissed, 1)
})

test('undo reports the original id, not the current tail', () => {
  const seen = []
  const lane = createToasts({ doc: fakeDoc(), onUndo: (id, payload) => seen.push([id, payload]) })
  const a = lane.push({ message: '已禁用 x', undoable: true, payload: { name: 'x' } })
  const b = lane.push({ message: '已禁用 y', undoable: true, payload: { name: 'y' } })
  const firstEntry = nodesOf(lane.node)[0]
  const undo = buttonsOf(firstEntry).find((button) => button.className === 'dshh-toast-undo')
  undo.click()
  assert.deepEqual(seen, [[a, { name: 'x' }]])
  assert.deepEqual(lane.items().map((item) => item.id), [b])
  undo.click()
  assert.deepEqual(seen.length, 1, 'a removed toast never fires twice')
})

test('a toast without undo shows only close, and close reports the dismissal once', () => {
  const seen = []
  const lane = createToasts({ doc: fakeDoc(), onDismiss: (id) => seen.push(id) })
  const id = lane.push({ tone: 'ok', message: 'no undo here' })
  const entry = nodesOf(lane.node)[0]
  assert.equal(buttonsOf(entry).length, 1)
  buttonsOf(entry)[0].click()
  assert.deepEqual(seen, [id])
  buttonsOf(entry)[0].click()
  assert.deepEqual(seen, [id])
})

test('an unknown tone is not painted as success, and destroy silences the lane', () => {
  const lane = createToasts({ doc: fakeDoc() })
  lane.push({ tone: 'weird', message: 'x' })
  assert.equal(nodesOf(lane.node)[0].props['data-tone'], 'info', 'an unknown tone must never claim success')
  lane.push({ tone: 'error', message: 'y' })
  assert.equal(nodesOf(lane.node)[1].props['data-tone'], 'error')
  lane.destroy()
  assert.equal(nodesOf(lane.node).length, 0)
  assert.equal(lane.push({ message: 'after destroy' }), '', 'a destroyed lane accepts nothing')
})

test('a document-less environment fails loudly', () => {
  assert.throws(() => createToasts({}), /no document/)
})
