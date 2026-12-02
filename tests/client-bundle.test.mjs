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

test('apply 期顶层把面板注册到 plugins.bundle.config，key = 包名', () => {
  const { module } = loadBundle()
  const injected = []
  const registered = []
  const slots = {
    inject: (name, factory) => { injected.push(name); factory() },
    register: (options, component) => { registered.push({ options, component }); return () => {} },
  }

  module.apply({ slots })

  assert.deepEqual(injected, ['plugins.bundle.config'], '注册必须在 apply 期顶层，关进 inject 回调 = 失活')
  assert.equal(registered.length, 1)
  assert.equal(registered[0].options.name, 'plugins.bundle.config')
  assert.equal(registered[0].options.key, PKG.name,
    '宿主用 pkg.name 派发该 keyed 槽，写别的 key 永远不渲染')
  assert.equal(typeof registered[0].component, 'function', '槽 render 必须返回 ReactNode，故必须是组件')
})

test('apply 兼容 ctx.get("slots")，且 slots 缺席时安静返回', () => {
  const { module } = loadBundle()
  const registered = []
  const slots = { inject: (n, f) => f(), register: (o) => { registered.push(o); return () => {} } }

  module.apply({ get: (key) => (key === 'slots' ? slots : undefined) })
  assert.equal(registered.length, 1, 'ctx.get("slots") 是另一条取用路径')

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
