/**
 * 窗口化契约（0.9.64）：500 条只渲染首批；「加载更多」追加且不跳滚动位置。
 * 每例对应一次真机症状：整表 500 行卡页签、加载更多跳到顶、空目录除零。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { PAGE_SIZE, createPager, pageCount, pageWindow } from '../src/client/pager.js'

function fakeDoc() {
  function make(tag) {
    const node = {
      tagName: tag,
      className: '',
      textContent: '',
      children: [],
      hidden: false,
      scrollTop: 0,
      props: {},
      listeners: {},
      append(child) { this.children.push(child); return child },
      replaceChildren() { this.children.length = 0 },
      setAttribute(name, value) { this.props[name] = value },
      getAttribute(name) { return this.props[name] },
      addEventListener(type, fn) { this.listeners[type] = fn },
      click() { this.listeners.click?.() },
    }
    return node
  }
  return { createElement: make }
}

const items = (n) => Array.from({ length: n }, (_, i) => ({ name: `skill-${i}` }))

test('pageCount never divides by zero and treats an empty list as one page', () => {
  assert.equal(pageCount(0), 1)
  assert.equal(pageCount(1), 1)
  assert.equal(pageCount(50), 1)
  assert.equal(pageCount(51), 2)
  assert.equal(pageCount(500), 10)
  assert.equal(pageCount(500, 0), 10, 'a bad page size falls back to the default')
  assert.equal(pageCount(-3), 1)
})

test('pageWindow clamps the index and returns a half-open range', () => {
  assert.deepEqual(pageWindow(500, 0), { from: 0, to: 50, index: 0, pages: 10 })
  assert.deepEqual(pageWindow(500, 9), { from: 450, to: 500, index: 9, pages: 10 })
  assert.deepEqual(pageWindow(500, 99), { from: 450, to: 500, index: 9, pages: 10 })
  assert.deepEqual(pageWindow(500, -2), { from: 0, to: 50, index: 0, pages: 10 })
  assert.deepEqual(pageWindow(51, 1), { from: 50, to: 51, index: 1, pages: 2 })
})

test('a 500 row catalogue renders only the first batch', () => {
  const pager = createPager({ doc: fakeDoc(), items: items(500) })
  assert.equal(pager.total(), 500)
  assert.equal(pager.rendered(), PAGE_SIZE)
  assert.equal(pager.list.children.length, PAGE_SIZE, 'no eager 500 node build')
  assert.equal(pager.more.hidden, false)
})

test('more is hidden once every row is rendered', () => {
  const pager = createPager({ doc: fakeDoc(), items: items(12), pageSize: 10 })
  assert.equal(pager.more.hidden, false)
  assert.equal(pager.loadMore(), true)
  assert.equal(pager.rendered(), 12)
  assert.equal(pager.more.hidden, true)
  assert.equal(pager.more.getAttribute('aria-hidden'), 'true')
  assert.equal(pager.loadMore(), false, 'a second press is a no-op, not a re-append')
  assert.equal(pager.list.children.length, 12)
})

test('loadMore keeps the scroll position instead of jumping to the top', () => {
  const pager = createPager({ doc: fakeDoc(), items: items(500) })
  pager.node.scrollTop = 640
  pager.loadMore()
  assert.equal(pager.rendered(), 100)
  assert.equal(pager.scrollTop(), 640, 'appending must not reset the scroll offset')
})

test('the rendered row count follows the caller renderRow', () => {
  const seen = []
  const pager = createPager({
    doc: fakeDoc(),
    items: items(60),
    renderRow: (item, index) => { seen.push(index); const d = fakeDoc(); return d.createElement('li') },
  })
  assert.deepEqual(seen, Array.from({ length: 50 }, (_, i) => i))
  pager.loadMore()
  assert.deepEqual(seen.slice(50), [50, 51, 52, 53, 54, 55, 56, 57, 58, 59])
})

test('reset replaces the rows and rewinds the window', () => {
  const pager = createPager({ doc: fakeDoc(), items: items(200) })
  pager.loadMore()
  assert.equal(pager.rendered(), 100)
  pager.reset(items(30))
  assert.equal(pager.total(), 30)
  assert.equal(pager.rendered(), 30)
  assert.equal(pager.list.children.length, 30)
  assert.equal(pager.more.hidden, true)
  pager.reset([])
  assert.equal(pager.rendered(), 0)
  assert.equal(pager.list.children.length, 0)
  assert.equal(pager.more.hidden, true, 'an empty catalogue must not keep a dangling button')
})

test('a document-less environment fails loudly instead of building half a pager', () => {
  assert.throws(() => createPager({ items: [] }), /no document/)
})

test('a click on the button is the same door as loadMore', () => {
  const pager = createPager({ doc: fakeDoc(), items: items(120) })
  pager.more.click()
  assert.equal(pager.rendered(), 100)
  assert.equal(pager.more.getAttribute('aria-hidden'), 'false')
})

test('the button label is configurable', () => {
  const pager = createPager({ doc: fakeDoc(), items: items(60), moreLabel: 'Load more' })
  assert.equal(pager.more.textContent, 'Load more')
})
