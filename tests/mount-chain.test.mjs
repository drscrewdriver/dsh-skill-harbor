/**
 * F2：挂载高度链回归测试（对齐 dsh-mcp-registry 0.3.94 修复）。
 *
 * 宿主槽位渲染器在 .dshh-mount 与 .dshh-root 之间插匿名 <div>；
 * 没有这三层约束时 .dshh-root 撑到内容高，宿主容器 overflow:hidden
 * 裁掉市场且无处滚动（desktop 真机症状）。删掉任一条规则本测试即红。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { MOUNT_SHEET, MOUNT_INLINE_STYLE } from '../src/client/mount-sheet.js'

function makeNode(tag) {
  return {
    tagName: tag,
    children: [],
    attrs: {},
    className: '',
    textContent: '',
    setAttribute(k, v) { this.attrs[k] = v },
    removeAttribute(k) { delete this.attrs[k] },
    getAttribute(k) { return this.attrs[k] ?? null },
    append(...kids) { this.children.push(...kids) },
    appendChild(kid) { this.children.push(kid); return kid },
    replaceChildren(...kids) { this.children = [...kids] },
    addEventListener() {},
    createTextNode(text) { const n = makeNode('#text'); n.textContent = String(text); return n },
    remove() {},
  }
}

function makeDoc() {
  const head = makeNode('head')
  head.children = []
  return {
    head,
    body: makeNode('body'),
    documentElement: makeNode('html'),
    createElement: tag => makeNode(tag),
    createTextNode: text => { const n = makeNode('#text'); n.textContent = String(text); return n },
    getElementById: () => null,
  }
}

test('面板样式表携带挂载高度链三层约束', () => {
  const css = MOUNT_SHEET.join('\n')
  assert.match(css, /\.dshh-mount\s*\{[^}]*height:\s*100%/)
  assert.match(css, /\.dshh-mount\s*\{[^}]*min-height:\s*0/)
  assert.match(css, /\.dshh-mount\s*>\s*div\s*\{[^}]*display:\s*flex/, '匿名 wrapper 必须有 flex 列约束')
  assert.match(css, /\.dshh-mount\s*>\s*div\s*\{[^}]*height:\s*100%/)
  assert.match(css, /\.dshh-root\s*\{[^}]*min-height:\s*0/)
  assert.match(css, /\.dshh-root\s*\{[^}]*overflow:\s*hidden/)
  assert.match(css, /\.dshh-root\s*>\s*\.dshh-body\s*\{[^}]*overflow:\s*auto/, '内容区必须自管滚动')
})

test('挂载容器内联兜底样式常量（样式表被覆盖时高度链仍闭合）', () => {
  assert.equal(MOUNT_INLINE_STYLE.display, 'flex')
  assert.equal(MOUNT_INLINE_STYLE.flexDirection, 'column')
  assert.equal(MOUNT_INLINE_STYLE.height, '100%')
  assert.equal(MOUNT_INLINE_STYLE.minHeight, 0)
})
