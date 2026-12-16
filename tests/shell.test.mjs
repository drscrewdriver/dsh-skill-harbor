/**
 * 页面壳（0.9.61）契约测试。
 *
 * 三条断言都钉在真机会翻车的点上：
 * - 切页签**不重建壳**（重建=丢内容区/滚动/焦点）；
 * - 载入/出错/空**不藏页签轨**（藏了用户没法切走）；
 * - 样式**只注入一次**（宿主把同批插件拼进同一文档，重复 style 会互相打架）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { SHELL_STYLE_ID, createShell, injectShellStyles } from '../src/client/shell.js'

function makeNode(tag) {
  return {
    tagName: tag,
    children: [],
    attrs: {},
    className: '',
    textContent: '',
    id: '',
    listeners: {},
    setAttribute(k, v) { this.attrs[k] = v },
    getAttribute(k) { return this.attrs[k] ?? null },
    append(...kids) { this.children.push(...kids) },
    appendChild(kid) { this.children.push(kid); return kid },
    replaceChildren(...kids) { this.children = [...kids] },
    addEventListener(type, fn) { this.listeners[type] = fn },
    remove() {},
  }
}

function makeDoc() {
  const doc = {
    createElement: makeNode,
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
    head: makeNode('head'),
    body: makeNode('body'),
  }
  // 只认 head 里已经注入的 style（幂等判据）。闭包引用 doc，别用 this：
  // strict ESM 里裸调用 makeDoc() 的 this 是 undefined，会静默把注入判成失败。
  doc.getElementById = (id) => {
    const walk = (node) => {
      if (node === null || node === undefined) return undefined
      if (node.id === id) return node
      for (const kid of node.children ?? []) {
        const hit = walk(kid)
        if (hit !== undefined) return hit
      }
      return undefined
    }
    return walk(doc.head) ?? null
  }
  return doc
}

function findAll(node, className, out = []) {
  if (node === null || node === undefined) return out
  if (String(node.className ?? '').split(/\s+/).includes(className)) out.push(node)
  for (const kid of node.children ?? []) findAll(kid, className, out)
  return out
}

const TABS = [
  { key: 'overview', label: '总览' },
  { key: 'audit', label: '审计' },
]

test('styles are injected once and carry the container query', () => {
  const doc = makeDoc()
  assert.equal(injectShellStyles(doc), true)
  assert.equal(injectShellStyles(doc), false, 'a second injection must not append another style node')
  const styles = findAll(doc.head, '')
  assert.equal(styles.filter((node) => node.tagName === 'style').length, 1)
  const css = styles.find((node) => node.tagName === 'style').textContent
  assert.ok(css.includes('@container'), 'the narrow rail is a container query')
  assert.ok(css.includes('--dshh-'), 'styles ride the private token layer, never bare hex')
  assert.ok(!/#[0-9a-f]{3,6}/i.test(css), 'no hard-coded colours in the shell')
  assert.equal(SHELL_STYLE_ID, 'dsh-skill-harbor-shell')
})

test('builds a header, one button per tab and a body; the first tab starts selected', () => {
  const doc = makeDoc()
  const shell = createShell({ doc, tabs: TABS, title: '技能港湾', subtitle: '本机' })
  assert.equal(shell.tabs.length, 2)
  assert.equal(shell.activeTab(), 'overview')
  const buttons = findAll(shell.node, 'dshh-shell-tab')
  assert.equal(buttons.length, 2)
  assert.equal(buttons[0].getAttribute('aria-selected'), 'true')
  assert.equal(buttons[1].getAttribute('aria-selected'), 'false')
  assert.equal(buttons[0].getAttribute('role'), 'tab')
  assert.ok(findAll(shell.node, 'dshh-shell-body').length === 1)
  assert.equal(findAll(shell.node, 'dshh-shell-title')[0].textContent, '技能港湾')
})

test('switching tabs flips the selected state without rebuilding the shell', () => {
  const doc = makeDoc()
  const picked = []
  const shell = createShell({ doc, tabs: TABS, onSelect: (key) => picked.push(key) })
  const tabbarBefore = shell.tabbar
  const buttonsBefore = findAll(shell.node, 'dshh-shell-tab')
  const headerBefore = findAll(shell.node, 'dshh-shell-head')[0]

  buttonsBefore[1].listeners.click()
  assert.deepEqual(picked, ['audit'])
  assert.equal(shell.activeTab(), 'audit')
  assert.equal(shell.tabbar, tabbarBefore, 'the tab rail node is the same instance')
  assert.equal(findAll(shell.node, 'dshh-shell-head')[0], headerBefore)
  const buttonsAfter = findAll(shell.node, 'dshh-shell-tab')
  assert.equal(buttonsAfter[0], buttonsBefore[0], 'the buttons themselves are not recreated')
  assert.equal(buttonsAfter[1].getAttribute('aria-selected'), 'true')
  assert.equal(buttonsAfter[0].getAttribute('aria-selected'), 'false')
})

test('an unknown tab key is refused instead of silently selecting nothing', () => {
  const doc = makeDoc()
  const shell = createShell({ doc, tabs: TABS })
  assert.equal(shell.setActive('nope'), false)
  assert.equal(shell.activeTab(), 'overview')
})

test('loading/error/empty live inside the shell and keep the tab rail visible', () => {
  const doc = makeDoc()
  const shell = createShell({ doc, tabs: TABS, t: (key) => 't:' + key })
  const buttonsBefore = findAll(shell.node, 'dshh-shell-tab')

  const box = shell.setStatus({ kind: 'loading' })
  assert.equal(box.getAttribute('data-kind'), 'loading')
  assert.equal(findAll(shell.body, 'dshh-shell-status').length, 1)
  assert.equal(findAll(shell.node, 'dshh-shell-tab').length, 2, 'the tab rail survives the loading state')

  shell.setStatus({ kind: 'error', message: '抓取失败', detail: 'E_NET' })
  const failed = findAll(shell.body, 'dshh-shell-status')[0]
  assert.equal(failed.getAttribute('data-kind'), 'error')
  assert.equal(failed.children[0].textContent, '抓取失败')
  assert.equal(failed.children[1].textContent, 'E_NET')
  assert.equal(findAll(shell.node, 'dshh-shell-tab')[0], buttonsBefore[0])

  shell.setStatus({ kind: 'ready' })
  assert.equal(findAll(shell.body, 'dshh-shell-status').length, 0, 'ready clears only the status area')
  assert.equal(findAll(shell.node, 'dshh-shell-tab').length, 2)
})

test('refresh and close are wired to the header actions', () => {
  const doc = makeDoc()
  const calls = []
  const shell = createShell({
    doc,
    tabs: TABS,
    onRefresh: () => calls.push('refresh'),
    onClose: () => calls.push('close'),
  })
  const actions = findAll(shell.node, 'dshh-shell-actions')[0]
  assert.equal(actions.children.length, 2)
  actions.children[0].listeners.click()
  actions.children[1].listeners.click()
  assert.deepEqual(calls, ['refresh', 'close'])
})

test('every tab carries both an icon and a label so the narrow rail can hide only the text', () => {
  const doc = makeDoc()
  const icon = makeNode('svg')
  const shell = createShell({ doc, tabs: [{ key: 'overview', label: '总览', icon }] })
  const icons = findAll(shell.node, 'dshh-shell-tab-icon')
  const labels = findAll(shell.node, 'dshh-shell-tab-label')
  assert.equal(icons.length, 1)
  assert.equal(icons[0].children[0], icon)
  assert.equal(labels.length, 1)
  assert.equal(labels[0].textContent, '总览')
})

test('a document-less environment fails loudly instead of building a half shell', () => {
  assert.throws(() => createShell({ doc: undefined }), /no document/)
})
