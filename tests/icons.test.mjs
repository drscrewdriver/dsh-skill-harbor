/**
 * 图标契约（0.9.62）。
 *
 * 断言的三件事都是「静默坏掉」的类型：少一个键 = 某个页签空一块；
 * 没有 viewBox/宽高 = 图形缩放到 0 或撑爆容器；掺进 <script>/事件属性 = 图标变成了代码入口。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { HARBOR_ICON_PATHS, ICON_KEYS, ICON_SIZE, createIcon, hasIcon, iconMarkup } from '../src/client/icons.js'

const EXPECTED = ['search', 'close', 'refresh', 'market', 'shield', 'budget', 'layers', 'check', 'warn', 'error']

function makeNode(tag) {
  return {
    tagName: tag,
    children: [],
    attrs: {},
    setAttribute(k, v) { this.attrs[k] = v },
    getAttribute(k) { return this.attrs[k] ?? null },
    append(...kids) { this.children.push(...kids) },
  }
}

test('all ten keys exist and nothing else sneaked in', () => {
  assert.deepEqual(ICON_KEYS.slice().sort(), EXPECTED.slice().sort())
  assert.deepEqual(Object.keys(HARBOR_ICON_PATHS).sort(), EXPECTED.slice().sort())
  for (const key of EXPECTED) assert.equal(hasIcon(key), true, key + ' must be drawable')
  assert.equal(hasIcon('nope'), false)
})

test('every markup carries a viewBox, an explicit size and currentColor', () => {
  for (const key of ICON_KEYS) {
    const svg = iconMarkup(key)
    assert.ok(svg.includes('viewBox="0 0 24 24"'), key + ' is missing its viewBox')
    assert.ok(svg.includes('width="' + ICON_SIZE + '"'), key + ' is missing a width')
    assert.ok(svg.includes('height="' + ICON_SIZE + '"'), key + ' is missing a height')
    assert.ok(svg.includes('fill="currentColor"'), key + ' must follow the theme colour')
    assert.ok(/d="M[0-9. ]/.test(svg), key + ' must hold real path data')
  }
  assert.ok(iconMarkup('search', 20).includes('width="20"'), 'size is honoured')
  assert.equal(iconMarkup('nope'), '', 'an unknown key draws nothing instead of throwing')
})

test('no icon can smuggle script or an event attribute', () => {
  for (const key of ICON_KEYS) {
    const svg = iconMarkup(key)
    assert.ok(!/<script/i.test(svg), key + ' must not contain a script tag')
    assert.ok(!/\son[a-z]+=/i.test(svg), key + ' must not carry an inline handler')
    assert.ok(!/href=|xlink:href=/i.test(svg), key + ' must not reference anything external')
  }
})

test('createIcon returns a real svg node with the same geometry', () => {
  const doc = { createElement: makeNode }
  const node = createIcon(doc, 'shield', 18)
  assert.equal(node.tagName, 'svg')
  assert.equal(node.getAttribute('viewBox'), '0 0 24 24')
  assert.equal(node.getAttribute('width'), '18')
  assert.equal(node.children.length, 1)
  assert.equal(node.children[0].tagName, 'path')
  assert.equal(node.children[0].getAttribute('d'), HARBOR_ICON_PATHS.shield)
  assert.equal(createIcon(doc, 'nope'), null, 'an unknown key returns null, it does not build an empty svg')
  assert.equal(createIcon(undefined, 'search'), null, 'no document means no node, not a throw')
})
