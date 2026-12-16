/**
 * 窄屏装配契约（0.9.73）：容器查询 + 老宿主 @media 回退 + 盒模型 + 类名三态。
 * 对应真机症状：侧栏 320px 时五列挤成竖线、宽屏误判窄屏、卡片被 padding 撑出边界。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { BREAKPOINT, RESPONSIVE_ID, RESPONSIVE_STYLE, injectResponsiveStyles, layoutMode, rootClass, tabRailMode } from '../src/client/responsive.js'

function fakeDoc() {
  const head = { children: [] }
  head.append = (node) => { head.children.push(node) }
  const created = []
  head.id = 'head'
  return {
    head,
    created,
    createElement(tag) {
      const node = { tagName: tag, id: '', textContent: '', removed: false, remove() { this.removed = true } }
      created.push(node)
      return node
    },
    getElementById(id) {
      const hit = head.children.find((node) => node.id === id)
      return hit ?? null
    },
  }
}

test('a narrow panel is one column, a wide one is not — and unknown widths stay wide', () => {
  assert.equal(layoutMode(1280), 'wide')
  assert.equal(layoutMode(BREAKPOINT), 'narrow', 'the breakpoint itself is inclusive')
  assert.equal(layoutMode(320), 'narrow')
  assert.equal(layoutMode(Number.NaN), 'wide')
  assert.equal(layoutMode(undefined), 'wide')
  assert.equal(layoutMode(-1), 'wide')
  assert.equal(layoutMode(500, 0), 'narrow', 'a bad breakpoint falls back to the default')
})

test('the tab rail trades labels for icons only when narrow', () => {
  assert.equal(tabRailMode('narrow'), 'icons')
  assert.equal(tabRailMode('wide'), 'labels')
  assert.equal(tabRailMode('anything-else'), 'labels', 'unknown modes keep the readable form')
})

test('the root class flips one class and keeps the caller base', () => {
  assert.equal(rootClass('wide'), 'dshh-root')
  assert.equal(rootClass('narrow'), 'dshh-root dshh-narrow')
  assert.equal(rootClass('narrow', ''), 'dshh-root dshh-narrow')
})

test('the stylesheet carries both the container query and the media fallback', () => {
  assert.match(RESPONSIVE_STYLE, /container-type:inline-size/)
  assert.match(RESPONSIVE_STYLE, /@container \(max-width:640px\)/)
  assert.match(RESPONSIVE_STYLE, /@supports not \(container-type: inline-size\)/)
  assert.match(RESPONSIVE_STYLE, /@media \(max-width:640px\)/)
  assert.match(RESPONSIVE_STYLE, /box-sizing:border-box/)
  assert.equal(RESPONSIVE_STYLE.includes('!important'), true, 'a host cascade must not win over the collapse')
})

test('injection is idempotent by a fixed id and removes only its own node', () => {
  const doc = fakeDoc()
  injectResponsiveStyles(doc)
  assert.equal(doc.head.children.length, 1)
  const second = injectResponsiveStyles(doc)
  assert.equal(doc.head.children.length, 1, 'a second call reuses the node instead of stacking styles')
  assert.equal(doc.head.children[0].textContent, RESPONSIVE_STYLE)
  second()
  assert.equal(doc.head.children[0].removed, false, 'the reused disposer must not remove a foreign node')
  assert.equal(doc.created[0].id, RESPONSIVE_ID)
})

test('a document-less environment fails loudly instead of building half a style', () => {
  assert.throws(() => injectResponsiveStyles(null), /no document/)
  assert.throws(() => injectResponsiveStyles({}), /no document/)
})
