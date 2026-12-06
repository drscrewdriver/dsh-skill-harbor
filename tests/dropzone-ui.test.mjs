/**
 * 拖入区可见性与根清单接线（0.9.0-rc.6）。
 *
 * 真机 desktop 报的症状：拖入区下方「目标根 / 方式」两个下拉是空的，还有个能点的「应用」。
 * 三条独立成因，各钉一例：
 * 1. 作者样式 `.dshh-drop-row { display: flex }` 压过 UA 的 `[hidden]{display:none}`
 *    → 控件在没预览时也摆着（样式串必须补 `[hidden] … !important`）；
 * 2. `setRoots` 从来没被调用过（/list 不返回 roots，panel 也不递）→ 目标根恒空；
 * 3. 没预览时「应用」看上去可点，实际 doApply 首行静默 return。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createDropzone } from '../src/client/dropzone.js'
import { createPanel } from '../src/client/panel.js'
import { dict } from '../src/client/api.js'

function makeNode(tag) {
  return {
    tagName: tag,
    children: [],
    attrs: {},
    className: '',
    textContent: '',
    value: '',
    listeners: {},
    // 真实 DOM 的 select.options：产品代码用 [...rootSel.options] 判值能不能落地
    get options() { return this.children.filter(kid => kid.tagName === 'option') },
    setAttribute(k, v) { this.attrs[k] = v; if (k === 'value') this.value = v },
    removeAttribute(k) { delete this.attrs[k] },
    getAttribute(k) { return this.attrs[k] ?? null },
    append(...kids) { this.children.push(...kids) },
    appendChild(kid) { this.children.push(kid); return kid },
    replaceChildren(...kids) { this.children = [...kids] },
    addEventListener(type, fn) { this.listeners[type] = fn },
    remove() {},
  }
}

function makeDoc() {
  return {
    createElement: makeNode,
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
    getElementById: () => null,
    head: makeNode('head'),
    body: makeNode('body'),
    baseURI: 'http://127.0.0.1:1/',
  }
}

/** 按 class 找节点（className 可以是多 token），结构变了也不用改下标。 */
function find(node, className) {
  if (node === null || node === undefined) return undefined
  if (String(node.className ?? '').split(/\s+/).includes(className)) return node
  for (const kid of node.children ?? []) {
    const hit = find(kid, className)
    if (hit !== undefined) return hit
  }
  return undefined
}

/** 按钮回调里 `void doPreview()` 不返回 promise，得连拍微任务等它落地。 */
async function settle(rounds = 40) {
  for (let i = 0; i < rounds; i += 1) await new Promise(resolve => setTimeout(resolve, 0))
}

const ROOTS = [
  { source: 'project-dsh', path: '/repo/.dsh/skills', rank: 100, writable: true },
  { source: 'user-agents', path: '/home/.agents/skills', rank: 500, writable: true },
]

function harness(overrides = {}) {
  // dropzone 的 mk() 直接读全局 document（不像 market.js 可注入），所以替身得先上桌
  globalThis.document = makeDoc()
  const api = {
    dropPreview: async () => ({ kind: 'local-dir', skills: [], warnings: [], placement: [], modes: ['link', 'copy'] }),
    dropApply: async () => ({ results: [] }),
    ...overrides,
  }
  const dz = createDropzone({ api, t: dict('zh'), refresh: async () => {}, roots: [] })
  const node = dz.node
  return {
    api,
    dz,
    controls: find(node, 'dshh-drop-controls'),
    card: find(node, 'dshh-drop-card'),
    actions: find(node, 'dshh-drop-actions'),
    rootSel: find(node, 'dshh-drop-root'),
    modeSel: find(node, 'dshh-drop-mode'),
    applyBtn: find(node, 'dshh-btn-primary'),
    input: find(node, 'dshh-drop-input'),
    previewBtn: find(node, 'dshh-drop-row').children[1],
  }
}

test('未预览时控件与按钮行都带 hidden，且「应用」是禁用态', () => {
  const h = harness()
  assert.ok(h.controls, '控件行要在树里')
  assert.equal(h.controls.hidden, true, '没预览就不该把目标根/方式摆上桌')
  assert.equal(h.card.hidden, true)
  assert.equal(h.actions.hidden, true)
  assert.equal(h.applyBtn.disabled, true, '没预览时「应用」必须禁用，而不是点了静默无反应')
})

test('setRoots 填出目标根选项；空数组不洗掉已填的内容', () => {
  const h = harness()
  assert.equal(h.rootSel.children.length, 0, '构造时没 roots 就该是空的')

  h.dz.setRoots(ROOTS)
  assert.deepEqual(h.rootSel.children.map(o => o.value), ['project-dsh', 'user-agents'])

  h.dz.setRoots([])
  assert.equal(h.rootSel.children.length, 2, '旧服务端回空 roots 不该把已填好的下拉洗成空白')

  h.dz.setRoots(undefined)
  assert.equal(h.rootSel.children.length, 2)
})

test('预览回来后控件显示、「应用」解禁，方式下拉按 modes 填', async () => {
  const h = harness()
  h.input.value = 'C:/skills/foo'
  await h.previewBtn.listeners.click()
  await settle()

  assert.equal(h.controls.hidden, false, '有预览就该把控件放出来')
  assert.equal(h.actions.hidden, false)
  assert.equal(h.applyBtn.disabled, false)
  assert.deepEqual(h.modeSel.children.map(o => o.value), ['link', 'copy'])
  assert.equal(h.modeSel.value, 'link')
  assert.equal(h.rootSel.children.length, 0, 'placement 为空时保持原样，不假装知道有哪些根')
})

test('预览的 placement 覆盖目标根下拉，并优先选中可写根', async () => {
  const h = harness({
    dropPreview: async () => ({
      kind: 'local-dir', skills: [], warnings: [], modes: ['copy'],
      placement: [
        { targetSource: 'user-agents', ok: true },
        { targetSource: 'bundled', ok: false, reason: 'read-only-root' },
      ],
    }),
  })
  h.input.value = 'https://github.com/acme/skills'
  await h.previewBtn.listeners.click()
  await settle()

  assert.deepEqual(h.rootSel.children.map(o => o.value), ['user-agents', 'bundled'])
  assert.equal(h.rootSel.value, 'user-agents', 'copy 默认落 user-agents')
  assert.equal(h.modeSel.children[0].attrs.disabled, 'true', 'modes 不含 link 时链接项必须禁用')
  assert.equal(h.modeSel.value, 'copy')
})

test('样式串必须带 [hidden] 兜底规则，否则 flex 作者样式压过 UA 规则', async () => {
  const doc = makeDoc()
  globalThis.document = doc
  const panel = createPanel({
    lang: 'zh',
    api: {
      list: async () => ({ takenAt: 1, skills: [], duplicates: [], totals: {}, roots: [] }),
      listDisabled: async () => ({ disabled: [] }),
    },
    retryDelayMs: 0,
  })
  await settle()

  // 按 id 取，不按下标：0.9.1 起令牌表先注入，`children[0]` 已经不是面板样式表。
  const style = doc.head.children.find(el => el.id === 'dsh-skill-harbor-style')
  assert.ok(style, 'injectStyles 应已建 style 节点')
  assert.match(style.textContent, /\[hidden\]\s*\{\s*display:\s*none\s*!important/)
  assert.ok(panel.node, '面板仍要正常产出节点')
})

test('主题令牌层先注入且成对（body 浅 / body[data-ds-dark-theme] 暗）', async () => {
  const doc = makeDoc()
  globalThis.document = doc
  createPanel({
    lang: 'zh',
    api: {
      list: async () => ({ takenAt: 1, skills: [], duplicates: [], totals: {}, roots: [] }),
      listDisabled: async () => ({ disabled: [] }),
    },
    retryDelayMs: 0,
  })
  await settle()

  const theme = doc.head.children.find(el => el.id === 'dsh-skill-harbor-theme')
  assert.ok(theme, '主题样式表必须先注入（否则 --dshh-* 全部回落到 inherit）')
  // 必须挂 body 而非 :root：真机实测宿主 --dsw-alias-* 定义在 body 上，
  // var() 在声明元素处代换，挂 :root 会拿 html 的空值走兜底。
  assert.match(theme.textContent, /(^|\n)body\s*\{/, '令牌表应挂 body')
  assert.ok(!/:root\s*\{/.test(theme.textContent), '不得挂 :root（接不上宿主真实令牌）')
  assert.match(theme.textContent, /body\[data-ds-dark-theme\]\s*\{/)
  assert.match(theme.textContent, /--dshh-bg-card:/)
  // 暗色必须声明在浅色之后：特异度 (0,1,1) > (0,1,0)，后置再稳一层
  assert.ok(
    theme.textContent.indexOf('body[data-ds-dark-theme]') > theme.textContent.indexOf('body {'),
    '暗色块必须后置，否则亮色声明可能盖住它',
  )

  const panelCss = doc.head.children.find(el => el.id === 'dsh-skill-harbor-style').textContent
  // 假令牌名（宿主里不存在）与深色硬编码色是浅主题糊掉的根因，不许回来
  for (const bad of ['--dsw-alias-border,', '--dsw-alias-surface', '--dsw-alias-text-secondary',
    '#2e7d3233', '#4caf50', '#9e9e9e33', '#2196f333', '#ffffff10', '#8ab4f8']) {
    assert.ok(!panelCss.includes(bad), `面板样式里不得再出现 ${bad}`)
  }
  assert.match(panelCss, /\.dshh-vault-plan\s*\{[^}]*--dshh-bg-card/, '卡片必须有真衬底')
})

test('面板把 /list 的 roots 递给拖入区（首次读盘即填好下拉）', async () => {
  const doc = makeDoc()
  globalThis.document = doc
  const SKILL = {
    name: 'agent-reach', path: '/x/agent-reach', source: 'user-agents', rank: 500,
    fileState: 'provider-file', modelInvocable: true, announcementChars: 128,
    shadowedBy: null, writable: false,
  }
  const panel = createPanel({
    lang: 'zh',
    api: {
      list: async () => ({ takenAt: 1, skills: [SKILL], duplicates: [], totals: {}, roots: ROOTS }),
      listDisabled: async () => ({ disabled: [] }),
    },
    retryDelayMs: 0,
  })
  await settle()

  const rootSel = find(panel.node, 'dshh-drop-root')
  assert.ok(rootSel !== undefined, '面板树里应能找到目标根下拉')
  assert.deepEqual(rootSel.children.map(o => o.value), ['project-dsh', 'user-agents'],
    '首屏读盘后下拉就该有根清单，而不是等用户先做一次预览')
})
