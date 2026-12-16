/**
 * 整页装配（0.9.71）契约测试。
 *
 * 每例都钉在真机会翻车的点上：切页签丢壳、列表绕开 selectSkills、抽屉重建、
 * 缺席页签装沉默、状态条重画把内容清掉。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { PAGE_TABS, createPage, tabSpecs } from '../src/client/page.js'

function makeNode(tag) {
  return {
    tagName: tag,
    children: [],
    attrs: {},
    className: '',
    textContent: '',
    value: '',
    hidden: false,
    id: '',
    listeners: {},
    setAttribute(k, v) { this.attrs[k] = v },
    getAttribute(k) { return this.attrs[k] ?? null },
    append(...kids) { this.children.push(...kids) },
    appendChild(kid) { this.children.push(kid); return kid },
    replaceChildren(...kids) { this.children = [...kids] },
    addEventListener(type, fn) { this.listeners[type] = fn },
    click() { this.listeners.click?.() },
    remove() {},
  }
}

function makeDoc() {
  const doc = { createElement: makeNode, createTextNode: (text) => ({ nodeType: 3, textContent: String(text) }), head: makeNode('head'), body: makeNode('body') }
  doc.getElementById = () => null
  const listeners = {}
  doc.addEventListener = (type, fn) => { listeners[type] = fn }
  doc.press = (key) => { listeners.keydown?.({ key }) }
  return doc
}

const t = (key) => key
const rows = (n) => Array.from({ length: n }, (_, i) => ({ name: 'skill-' + String(i).padStart(2, '0'), size: i, source: 'user' }))

function page(options = {}) {
  return createPage({ doc: makeDoc(), t, title: 'Harbor', items: rows(60), ...options })
}

test('the page exposes the five tabs with dictionary labels', () => {
  assert.deepEqual(PAGE_TABS, ['skills', 'market', 'vault', 'settings', 'status'])
  assert.deepEqual(tabSpecs(t).map((tab) => tab.key), PAGE_TABS)
  assert.equal(tabSpecs(t)[0].label, 'tab_skills')
  // 缺席的字典不抛，label 退回 key
  assert.equal(tabSpecs(undefined)[1].label, 'tab_market')
})

test('switching tabs repaints the body but never rebuilds the shell', () => {
  const view = page({ sections: { market: () => makeNode('div'), vault: () => makeNode('div') } })
  const tabbar = view.shell.tabbar
  assert.equal(view.tab(), 'skills')
  assert.equal(view.setTab('market'), true)
  assert.equal(view.tab(), 'market')
  assert.equal(view.shell.tabbar, tabbar, 'the tab rail is the same node object')
  assert.equal(view.shell.tabbar.children[0].listeners.click instanceof Function, true, 'tab buttons keep their own handlers')
  assert.equal(view.setTab('nope'), false, 'an unknown key is refused, not coerced')
  assert.equal(view.tab(), 'market')
})

test('a missing section says so instead of rendering a blank body', () => {
  const view = page({ sections: { market: () => makeNode('div') } })
  view.setTab('vault')
  const section = view.shell.body.children[0].children[0]
  assert.equal(section.textContent, 'tabUnavailable')
})

test('the list is filtered and sorted by selectSkills, never by the page', () => {
  const view = page()
  assert.equal(view.rows().length, 60)
  view.setQuery('skill-1')
  const hits = view.rows().map((row) => row.name)
  assert.equal(hits.length, 10, 'a substring query matches every row that carries it')
  assert.equal(hits.every((name) => name.startsWith('skill-1')), true)
  view.setQuery('')
  view.setSort('size', 'desc')
  assert.equal(view.rows()[0].name, 'skill-59')
  view.setSort('bogus')
  assert.equal(view.rows()[0].name, 'skill-00', 'an unknown sort key falls back to name')
})

test('setSkills replaces the data and keeps the current query applied', () => {
  const view = page()
  view.setQuery('alpha')
  assert.equal(view.setSkills([{ name: 'alpha' }, { name: 'beta' }]), 2)
  assert.deepEqual(view.rows().map((row) => row.name), ['alpha'])
  assert.equal(view.setSkills(undefined), 0, 'a non-array clears the list instead of throwing')
  assert.equal(view.rows().length, 0)
})

test('the drawer is built once and reused for every row', () => {
  const opened = []
  const view = page({ onOpen: (row) => opened.push(row.name) })
  const drawer = view.drawer
  assert.equal(view.openDetail({ name: 'alpha' }), true)
  assert.equal(view.openDetail({ name: 'beta' }), true)
  assert.equal(view.drawer, drawer, 'the same overlay node serves every row')
  assert.deepEqual(opened, ['alpha', 'beta'])
  assert.equal(view.openDetail(null), false)
  view.closeDetail()
  assert.equal(drawer.isOpen(), false)
})

test('the status bar is a projection of tiles and leaves the tab content alone', () => {
  const view = page()
  const before = view.shell.body.children[0]
  const bar = view.setStatus([{ kind: 'gateway', state: 'ok', label: 'GW', value: 'up' }])
  assert.equal(bar.attrs['data-tab'], undefined)
  assert.equal(bar.children.length, 1)
  assert.equal(bar.children[0].attrs['data-state'], 'ok')
  assert.equal(view.shell.body.children[0], before, 'the skills body was not rebuilt')
  assert.equal(view.tab(), 'skills')
})

test('a page needs a document, and destroy clears its content', () => {
  assert.throws(() => createPage({ doc: null }), /no document/)
  const view = page()
  view.destroy()
  assert.equal(view.shell.body.children.length, 0)
})
