/**
 * 键盘层契约（0.9.76）：⌘/Ctrl+K 聚焦搜索、Esc 分层关闭、解绑后不留监听。
 * 对应真机症状：切页签后按一次 Esc 关了三层、搜索框里打字被页面抢键。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { closeLayer, createKeyboard, isEditableTarget, isSearchShortcut } from '../src/client/keyboard.js'

function fakeWin() {
  const listeners = new Map()
  return {
    listeners,
    addEventListener(type, fn) {
      const list = listeners.get(type) ?? []
      list.push(fn)
      listeners.set(type, list)
    },
    removeEventListener(type, fn) {
      const list = (listeners.get(type) ?? []).filter((entry) => entry !== fn)
      listeners.set(type, list)
    },
    count(type) { return (listeners.get(type) ?? []).length },
    press(event) {
      let prevented = 0
      const payload = { preventDefault: () => { prevented += 1 }, ...event }
      for (const fn of listeners.get('keydown') ?? []) fn(payload)
      return prevented
    },
  }
}

test('⌘K and CtrlK both count, plain k does not', () => {
  assert.equal(isSearchShortcut({ key: 'k', metaKey: true }), true)
  assert.equal(isSearchShortcut({ key: 'K', ctrlKey: true }), true)
  assert.equal(isSearchShortcut({ key: 'k' }), false)
  assert.equal(isSearchShortcut({ key: 'j', metaKey: true }), false)
  assert.equal(isSearchShortcut(undefined), false)
})

test('text inputs are recognised so the page does not steal their keys', () => {
  assert.equal(isEditableTarget({ tagName: 'INPUT' }), true)
  assert.equal(isEditableTarget({ tagName: 'textarea' }), true)
  assert.equal(isEditableTarget({ tagName: 'DIV', isContentEditable: true }), true)
  assert.equal(isEditableTarget({ tagName: 'DIV' }), false)
  assert.equal(isEditableTarget(null), false)
})

test('Esc closes detail, then search, then page — one layer per press', () => {
  const order = []
  const layers = [
    () => { order.push('detail'); return true },
    () => { order.push('search'); return true },
    () => { order.push('page'); return true },
  ]
  assert.equal(closeLayer(layers, {}), true)
  assert.deepEqual(order, ['detail'], 'the first layer that claims it stops the cascade')
})

test('a layer that declines lets the next one answer', () => {
  const order = []
  const layers = [
    () => { order.push('detail'); return false },
    () => { order.push('search'); return false },
    () => { order.push('page'); return true },
  ]
  assert.equal(closeLayer(layers, {}), true)
  assert.deepEqual(order, ['detail', 'search', 'page'])
  assert.equal(closeLayer([], {}), false)
  assert.equal(closeLayer([() => false], {}), false)
})

test('⌘K focuses and selects the search input, and is only prevented when handled', () => {
  const win = fakeWin()
  let focused = 0
  let selected = 0
  const kb = createKeyboard({ win, searchInput: () => ({ focus: () => { focused += 1 }, select: () => { selected += 1 } }) })
  const prevented = win.press({ key: 'k', ctrlKey: true })
  assert.equal(focused, 1)
  assert.equal(selected, 1)
  assert.equal(prevented, 1)
  assert.equal(win.press({ key: 'k' }), 0, 'a bare k is left to the page')
  kb.destroy()
  assert.equal(win.press({ key: 'k', metaKey: true }), 0, 'after destroy the shortcut is gone')
})

test('Esc is cascaded through the configured layers in order', () => {
  const win = fakeWin()
  const order = []
  const kb = createKeyboard({
    win,
    layers: [
      () => { order.push('detail'); return false },
      () => { order.push('search'); return true },
      () => { order.push('page'); return true },
    ],
  })
  assert.equal(win.press({ key: 'Escape' }), 1)
  assert.deepEqual(order, ['detail', 'search'])
  assert.equal(win.press({ key: 'Enter' }), 0, 'other keys pass through untouched')
  kb.destroy()
})

test('destroy unbinds exactly once and leaves no listener behind', () => {
  const win = fakeWin()
  const kb = createKeyboard({ win })
  assert.equal(win.count('keydown'), 1)
  assert.equal(kb.attached(), true)
  kb.destroy()
  assert.equal(win.count('keydown'), 0)
  assert.equal(kb.attached(), false)
  kb.destroy()
  assert.equal(win.count('keydown'), 0, 'a second destroy is a no-op, not a double unbind')
})

test('a window-less environment fails loudly', () => {
  assert.throws(() => createKeyboard({ win: null }), /no window/)
})
