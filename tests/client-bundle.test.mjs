/**
 * client 半的**产物契约**测试。
 *
 * 只解析不执行是不够的：宿主的真实故障是「解析过了但什么都没注册」——
 * 槽位空着、设置卡片整段不出现、构建还是绿的。所以这里既跑 vm.Script 解析，
 * 也在假 window / 假 require 里真执行一遍，断言 apply 期顶层真的调到了
 * slots.inject + slots.register，且 key 等于包名。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const BUNDLE = readFileSync(join(ROOT, 'lib', 'client.js'), 'utf8')
const PKG = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))

/** 最小 React 桩：只够本插件的工厂跑起来（不渲染，只验契约）。 */
const ReactStub = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  useRef: (initial) => ({ current: initial }),
  useEffect: () => undefined,
}

/** 最小 DOM 桩：够 createPanel 真跑一遍（injectStyles + 建 tab 栏）。 */
function makeDocStub() {
  const makeNode = (tag) => ({
    tagName: tag,
    children: [],
    attrs: {},
    className: '',
    textContent: '',
    value: '',
    listeners: {},
    setAttribute(k, v) { this.attrs[k] = v },
    removeAttribute(k) { delete this.attrs[k] },
    getAttribute(k) { return this.attrs[k] ?? null },
    append(...kids) { this.children.push(...kids) },
    appendChild(kid) { this.children.push(kid); return kid },
    replaceChildren(...kids) { this.children = [...kids] },
    addEventListener(type, fn) { this.listeners[type] = fn },
    remove() {},
  })
  return {
    createElement: makeNode,
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
    getElementById: () => null,
    head: makeNode('head'),
    body: makeNode('body'),
    baseURI: 'http://127.0.0.1:1/',
  }
}

/**
 * 在隔离上下文里执行产物，返回 ModuleLoader 收到的注册。
 * 复刻宿主的两条硬约束：classic script（无 import/export）、id 在实参位。
 */
function loadBundle() {
  const registrations = []
  const requireCalls = []
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load: (entry) => { registrations.push(entry) },
      },
    },
    console,
    navigator: { language: 'zh-CN' },
    // createPanel 要落地就得给齐这两件：没有 document/setTimeout，产物里的「能跑」根本测不到
    document: makeDocStub(),
    setTimeout,
    clearTimeout,
  }
  sandbox.globalThis = sandbox
  vm.createContext(sandbox)
  new vm.Script(BUNDLE, { filename: 'lib/client.js' }).runInContext(sandbox)
  const module = registrations[0].factory((name) => {
    requireCalls.push(name)
    if (name === 'react') return ReactStub
    throw new Error('unexpected require: ' + name)
  })
  return { registrations, module, requireCalls }
}

test('产物是合法 classic script，且没有残留 ESM 语法', () => {
  assert.doesNotThrow(() => new vm.Script(BUNDLE), '宿主按无 type 的 <script> 执行，解析失败会拖垮同批所有插件')

  const esmLines = BUNDLE.split('\n')
    .map((line, i) => [i + 1, line])
    .filter(([, line]) => /^\s*(import|export)\s/.test(line))
  assert.deepEqual(esmLines, [], '顶层 import/export 会让整批合并脚本 SyntaxError')
})

test('拖入区 dropzone 被内联（rc.3）：产物含 createDropzone / drop 标记，且无新增顶层 import', () => {
  assert.ok(BUNDLE.includes('createDropzone'), 'dropzone.js 必须被 build-client 内联进产物（否则装机白屏）')
  assert.ok(BUNDLE.includes('dshh-drop-area'), 'dropzone 的 DOM 标记应随模块进入产物')
  assert.ok(BUNDLE.includes('dropTitle'), 'drop 区 10 语键应已入 locale')
  assert.ok(BUNDLE.includes('walkEntry') && BUNDLE.includes('dropNoSkillMd'), 'rc.4：C/D 树展开与新键已内联')
})

test('市场区 market 被内联（`0.9.0-rc.0`）：产物含 createMarketSection / 市场标记 / 新键', () => {
  assert.ok(BUNDLE.includes('createMarketSection'), 'market.js 必须被 build-client 内联进产物（否则装机白屏）')
  assert.ok(BUNDLE.includes('dshh-market-row'), '市场区 DOM 标记应随模块进入产物')
  assert.ok(BUNDLE.includes('tabMarket') && BUNDLE.includes('marketCacheAge'), '市场 10 语键应已入 locale')
  assert.ok(BUNDLE.includes('marketCatalog') && BUNDLE.includes('/market/item'), 'api 出口必须随 api.js 内联')
  assert.ok(BUNDLE.includes('/market/install-apply') && BUNDLE.includes('dshh-mkt-preview'), 'rc.1：异步安装入口与预览卡同在产物里')
  assert.ok(BUNDLE.includes('/market/update-check') && BUNDLE.includes('/market/jobs') && BUNDLE.includes('dshh-market-installs'),
    'rc.2：更新/卸载/长任务三个入口与台账区 DOM 标记都已内联')
})

test('产物顶层无 const/let/class，作用域全部封闭在 IIFE 内', () => {
  const topLevel = BUNDLE.split('\n').filter(line => /^(const|let|class)\s/.test(line))
  assert.deepEqual(topLevel, [], '顶层声明会进全局词法作用域，与同批其它插件重名即 SyntaxError')
})

test('注册走 __ModuleLoader__.load，且 id 留在实参字面量位', () => {
  // 静态扫描器（宿主 / dsh-unlag 一类）只从实参位读 { id, factory }，
  // id 藏进 IIFE 返回值就读不出来，插件更新后会被拒绝重建页面。
  assert.match(BUNDLE, /window\.__ModuleLoader__\.load\(\{\s*id:\s*'dsh-skill-harbor'/)
  assert.equal(PKG.name, 'dsh-skill-harbor', '注册 id 必须等于 npm 包名，否则宿主静默忽略整个客户端半')

  const { registrations } = loadBundle()
  assert.equal(registrations.length, 1)
  assert.equal(registrations[0].id, PKG.name)
  assert.equal(typeof registrations[0].factory, 'function')
})

test('factory 产出的 module 导出 apply 与 inject（inject 含 slots）', () => {
  const { module } = loadBundle()
  assert.equal(typeof module.apply, 'function', '没有 apply = 宿主不会激活 client 半')
  // vm 上下文有自己的 Array 原型，跨 realm 的 deepEqual 会因原型不同而失败 → 先落到本 realm
  assert.deepEqual(Array.from(module.inject), ['slots'])
  assert.equal(module.id, PKG.name)
  assert.equal(typeof module.createPanel, 'function', 'createPanel 保留为对外 helper')
})

test('产物里的 createPanel 能真跑起来（内联断裂只有执行才暴露）', () => {
  // 2026-12-06 rc.4 真机事故：`import { api as defaultApi }` 被内联器丢了别名绑定，
  // 产物里 defaultApi 从未声明 → createPanel 一进来就 ReferenceError → 设置节白板。
  // src 侧单测跑 ESM、原生认别名，全绿；apply 期测试也不调 createPanel。
  // 所以这条冒烟必须直接调产物里的 createPanel。
  const { module } = loadBundle()
  const panel = module.createPanel({ lang: 'zh', retryDelayMs: 0 })
  assert.ok(panel && panel.node, 'createPanel 必须返回带 node 的面板')
  assert.equal(typeof panel.destroy, 'function')
  assert.ok(panel.node.children.length >= 2, `面板要摆出 tab 栏与内容区，实得 ${panel.node.children.length} 个子节点`)
})

test('apply 期顶层把面板注册到 plugins.bundle.config，key = 包名（R2 后额外成对注册设置节两槽）', () => {
  const { module } = loadBundle()
  const injected = []
  const registered = []
  const slots = {
    inject: (name, factory) => { injected.push(name); factory() },
    register: (options, component) => { registered.push({ options, component }); return () => {} },
  }

  module.apply({ slots })

  assert.deepEqual(injected, ['plugins.bundle.config', 'settings.section', 'settings.section.icon'],
    '注册必须在 apply 期顶层，关进 inject 回调 = 失活；R2 设置节与图标成对')
  assert.equal(registered.length, 3)
  assert.equal(registered[0].options.name, 'plugins.bundle.config')
  assert.equal(registered[0].options.key, PKG.name,
    '宿主用 pkg.name 派发该 keyed 槽，写别的 key 永远不渲染')
  assert.equal(typeof registered[0].component, 'function', '槽 render 必须返回 ReactNode，故必须是组件')
  // 设置节两槽（照 browser-cdp）：id = 包名，order 固定，section 带 label
  assert.equal(registered[1].options.name, 'settings.section')
  assert.equal(registered[1].options.id, PKG.name)
  assert.equal(registered[1].options.order, 240)
  assert.equal(typeof registered[1].options.label, 'function')
  assert.equal(registered[2].options.name, 'settings.section.icon')
  assert.equal(registered[2].options.id, PKG.name,
    '宿主 renderSlot 用 `only: row.id` 过滤，图标 id 必须等于节 id，否则永不渲染')
  assert.equal(typeof registered[2].component, 'function',
    '图标是收 {size, active} 的组件函数（宿主自己的 spec 就是 SectionIcon(props)）')
})

test('设置节图标必须返回对象 style + 内联 svg（字符串 style 是真 React 下的隐形丢图）', () => {
  const { module } = loadBundle()
  const registered = []
  const slots = {
    inject: (name, factory) => factory(),
    register: (options, component) => { registered.push({ options, component }); return () => {} },
  }
  module.apply({ slots })
  const Icon = registered[2].component

  const node = Icon({ size: 16, active: false })
  assert.equal(node.type, 'span', '图标要有一层可定位的容器')
  assert.equal(typeof node.props.style, 'object',
    `style 必须是对象，得 ${typeof node.props.style} —— 宿主跑的是共享模块表里的真 React，字符串 style 在 commit 期不可靠`)
  assert.equal(node.props.style.lineHeight, 0)
  assert.equal(node.props.style.color, undefined, '未选中不抢主题色')
  // createElement(type, props, [child]) 在桩下 children = [[svg]]，拍平再取
  const svg = node.children.flat()[0]
  assert.equal(svg.type, 'svg')
  assert.equal(svg.props.width, 16)
  assert.equal(svg.props['aria-hidden'], 'true')
  assert.equal(svg.props.viewBox, '0 0 24 24')
  const path = svg.children.flat()[0]
  assert.equal(path.props.fill, 'currentColor', '随主题自适应，不写死色值')

  // 选中态用令牌，不写死色
  const on = Icon({ size: 16, active: true })
  assert.equal(on.props.style.color, 'var(--dshh-accent)')
  // 缺省尺寸兜底
  assert.equal(Icon({}).props.style.lineHeight, 0)
  assert.equal(Icon(undefined).children.flat()[0].props.width, 16)
})

test('apply 兼容 ctx.get("slots")，且 slots 缺席时安静返回', () => {
  const { module } = loadBundle()
  const registered = []
  const slots = { inject: (n, f) => f(), register: (o) => { registered.push(o); return () => {} } }

  module.apply({ get: (key) => (key === 'slots' ? slots : undefined) })
  assert.equal(registered.length, 3, 'ctx.get("slots") 是另一条取用路径（config + 设置节两槽）')

  assert.doesNotThrow(() => module.apply({}))
  assert.doesNotThrow(() => module.apply(undefined))
})

test('每个相对 import 的模块都真的被内联（覆盖闸的运行期对账）', () => {
  const src = readFileSync(join(ROOT, 'src', 'client.js'), 'utf8').replace(/\r\n/g, '\n')
  const specifiers = [...src.matchAll(/from '(\.\/[^']+)'/g)].map(m => m[1])
  assert.ok(specifiers.length >= 4, '入口应至少依赖 react/panel/locales/mount')

  for (const spec of specifiers) {
    const file = spec.replace('./client/', './client/').replace(/^\.\//, '')
    const marker = '// ===== src/' + file + ' ====='
    assert.ok(BUNDLE.includes(marker), '未内联 ' + spec + '（产物缺 ' + marker + '）= 运行期 ReferenceError，槽位静默空掉')
  }
})

test('与同批其它插件合并成一个 classic script 后仍各自注册（不互相污染）', () => {
  // 宿主把整批插件的源码直接拼成**一个** classic script 顺序执行
  // （system.ts:187 "A batch script is one classic script that registers every package
  // in sequence"）。任何顶层 const/let/function 都会进同一个全局词法作用域 —— 与别的
  // 插件重名即 SyntaxError，而且挂掉的是**整批**，不只是本插件。所以这里真的把两个
  // 包拼起来跑一遍，用与本插件同名的顶层标识符做对手。
  const neighbour = [
    "window.__ModuleLoader__.load({ id: 'neighbour-plugin', factory: (() => {",
    '  return (require) => {',
    '    var module = { exports: {} }',
    '    var exports = module.exports',
    "    const id = 'neighbour-plugin'",
    '    const CSS_ID = "neighbour-style"',
    '    const React = require("react")',
    '    function el() { return null }',
    '    function factory(_require) { return { id } }',
    '    exports.apply = () => {}',
    '    exports.inject = ["slots"]',
    '    return module.exports',
    '  }',
    '})(), })',
  ].join('\n')

  // 顺序对齐宿主：整批拼一起、逐个执行
  const combined = BUNDLE + ';\n' + neighbour + ';\n'

  assert.doesNotThrow(() => new vm.Script(combined, { filename: 'batch.js' }),
    '与本插件同名的顶层标识符会让整批 SyntaxError')

  const registrations = []
  const sandbox = {
    window: { __ModuleLoader__: { load: (entry) => registrations.push(entry.id) } },
    console,
    navigator: { language: 'en' },
  }
  sandbox.globalThis = sandbox
  vm.createContext(sandbox)
  new vm.Script(combined, { filename: 'batch.js' }).runInContext(sandbox)

  assert.deepEqual(registrations, ['dsh-skill-harbor', 'neighbour-plugin'],
    '两个包都必须按顺序注册成功')
})

test('产物不依赖宿主 external 声明：react 走 require', () => {
  assert.match(BUNDLE, /require\("react"\)/)
  assert.deepEqual(PKG.dsh.client.external ?? [], [],
    'react 是宿主共享模块表的静态项，写进 external 会被判「自答自身依赖」而抛错')
})

/**
 * 守卫：HarborPanel 的 ref 必须真的挂到返回元素上。
 *
 * 实案（0.6.1-rc.1~rc.5）：`useRef` 建了却没写进 `createElement` 的 props，
 * `host.current` 恒为 null → useEffect 第一行 return → panel 永不挂载。
 * 此时 slot 注册**是成功的**（宿主 section[data-plugin-config] 存在、ledger 也认），
 * 只是里面空的 —— 用户看到就是「设置面根本不存在」，且构建/单测全绿。
 * 静态扫产物即可锁死：ref 与会话容器必须在同一处。
 */
test('HarborPanel 必须把 ref 挂到返回的容器上（否则 panel 永不挂载）', () => {
  const mountSrc = readFileSync(join(ROOT, 'src', 'client', 'mount.js'), 'utf8')
  const mountBundle = BUNDLE

  for (const [name, src] of [['src/client/mount.js', mountSrc], ['lib/client.js', mountBundle]]) {
    assert.match(src, /className:\s*'dshh-mount'/, `${name}: 必须渲染 .dshh-mount 容器`)
    assert.match(src, /ref:\s*host/, `${name}: createElement 必须带 ref: host —— 漏了它 host.current 恒为 null，panel 永不挂载`)
  }

  // 行为验证：真实模拟 React（ref 在挂载时被赋值），useEffect 随后必须能拿到节点。
  let effectFn = null
  let refObject = null
  const RealishReact = {
    createElement: (type, props) => ({ type, props: props ?? {} }),
    useRef: (initial) => { refObject = { current: initial }; return refObject },
    useEffect: (fn) => { effectFn = fn },
  }
  const mod = (() => {
    const registrations = []
    // 真实 DOM 的最小替身：panel 的 injectStyles 走 document.createElement +
    // head.appendChild，节点自己还要能 append/replaceChildren/setAttribute。
    const makeNode = (tag) => ({
      tagName: tag, children: [], attrs: {}, className: '', id: '', textContent: '',
      style: {},
      setAttribute(k, v) { this.attrs[k] = v },
      getAttribute(k) { return this.attrs[k] ?? null },
      append(...kids) { this.children.push(...kids) },
      appendChild(kid) { this.children.push(kid); return kid },
      replaceChildren(...kids) { this.children = [...kids] },
      remove() {},
      addEventListener() {},
      classList: { add() {}, remove() {}, toggle() {} },
    })
    const head = makeNode('head')
    const sandbox = {
      window: { __ModuleLoader__: { load: (entry) => registrations.push(entry) } },
      console,
      navigator: { language: 'zh' },
      document: {
        head,
        getElementById: () => null,
        createElement: makeNode,
        // dropzone（rc.3）用 createTextNode 拼按钮间距：真实 DOM 必有，桩也得有
        createTextNode: (text) => ({ nodeType: 3, textContent: String(text) }),
        baseURI: 'http://127.0.0.1:1/',
      },
      // panel 挂载后会异步 refresh()（GET /list 等）：这里必须回一个形状合法的
      // 载荷，否则 renderTable 读到 undefined.skills 会在测试结束后抛
      // unhandledRejection，把整份测试文件判红。
      fetch: (url) => {
        const body = String(url).includes('/list')
          ? { skills: [], duplicates: [], totals: { all: 0, editable: 0, providerFile: 0, virtual: 0, shadowed: 0 } }
          : {}
        return Promise.resolve({ ok: true, json: () => Promise.resolve(body) })
      },
      URL,
      localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      setTimeout,
    }
    sandbox.globalThis = sandbox
    vm.createContext(sandbox)
    new vm.Script(BUNDLE, { filename: 'client.js' }).runInContext(sandbox)
    return registrations[0].factory((n) => (n === 'react' ? RealishReact : {}))
  })()

  let component = null
  const slots = { inject: (n, f) => f(), register: (o, c) => { if (component === null) component = c; return {} }, entries: () => [] }
  mod.apply({ slots })
  assert.equal(typeof component, 'function', 'apply 必须注册一个组件')

  // 注册的组件是 `() => React.createElement(HarborPanel)` 这层包装：
  // 调用它得到的是 HarborPanel 组件本身（宿主随后会渲染它）。
  const inner = component()
  const innerComponent = typeof inner === 'function' ? inner : inner?.type
  assert.equal(typeof innerComponent, 'function', '包装组件必须返回 HarborPanel 组件')

  const vnode = innerComponent()
  assert.equal(vnode.props.className, 'dshh-mount')
  assert.ok(vnode.props.ref !== undefined, 'createElement 的 props 里必须有 ref')
  assert.ok(refObject !== null, 'useRef 必须被调用')

  // React 在挂载时把真实 DOM 节点写进 ref.current，然后跑 effect。
  // 这里用记账容器：只关心 effect 是否真的往容器里 append 了东西
  // （ref 没挂上时 effect 第一行就 return，append 永远不会被调用）。
  const appended = []
  const container = { append(n) { appended.push(n) }, replaceChildren() {} }
  refObject.current = container
  assert.equal(typeof effectFn, 'function', 'useEffect 必须注册挂载逻辑')
  const cleanup = effectFn()
  assert.equal(appended.length, 1,
    'effect 跑完后必须往容器里 append 一个 panel 节点（ref 没挂上时这里是 0）')
  assert.equal(typeof cleanup, 'function', '必须返回清理函数')
})
