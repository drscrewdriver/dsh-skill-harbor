/**
 * 把 client 半的 ESM 源内联成**单个 classic script**（lib/client.js）。
 *
 * 为什么必须这么做（不是审美问题）：
 * 宿主把一批插件的 client 源码拼进同一个没有 type 的 <script> 里顺序注册
 * （packages/client/modules/src/client/main-realm.ts:6-16 建 el 时没有 type="module"；
 * system.ts:187 注释 "A batch script is one classic script that registers every package
 * in sequence"）。顶层 import/export 会让整批解析失败 —— 不只是本插件，同批几十个包
 * 一起死，然后宿主逐行回退成单文件请求（system.ts:216-240）。顶层 const 也不行：
 * 拼接后进同一个全局词法作用域，和别的插件重名直接 SyntaxError。所以作用域必须收进 IIFE。
 *
 * src/ 保持 ESM：现有测试（tests/phase3b-i18n.test.mjs、tests/star-panel.test.mjs）
 * 直接 import 这些模块，改成手写单文件会把测试一起废掉。
 *
 * 只支持受控子集，超出直接非零退出（宁可构建红，不要运行期 ReferenceError：
 * 漏模块的表现是槽位塞进 data-slot-error、设置卡片整段不出现，而构建是绿的）。
 *
 * 支持的写法：
 *   import X from 'react'                  -> const X = require('react')
 *   import { a, b } from './x.js'          -> 丢掉（内联后 a/b 已在同一作用域）
 *   import { a as b } from './x.js'        -> 丢掉（按导出名 + 别名校验）
 *   import './x.js'                        -> 丢掉（副作用已随内联生效）
 *   export function f / const c / class K  -> 去掉 export 关键字
 *   export { a, b } / export { a as b }    -> 丢掉，记入该模块导出表
 *   export default X                       -> 丢掉，记为 default
 * 不支持（直接报错）：命名空间 import、动态 import、跨行 import/export 块、
 * 默认导入内部模块、re-export。
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const SRC = join(root, 'src')
const OUT = join(root, 'lib', 'client.js')
const ENTRY = join(SRC, 'client.js')

const fail = (message) => {
  console.error('build-client: ' + message)
  process.exit(1)
}

/** 按行读，行尾统一成 LF（源是 CRLF，产物必须 LF，否则 release 门禁的 git diff 全量假红）。 */
const readLines = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n')

const SPEC = /^import\s+(.+?)\s+from\s+'([^']+)'\s*;?\s*$/
const BARE = /^import\s+'([^']+)'\s*;?\s*$/
const EXPORT_LIST = /^export\s*\{([^}]*)\}\s*;?\s*$/
const EXPORT_DEFAULT = /^export\s+default\s+([A-Za-z_$][\w$]*)\s*;?\s*$/
const EXPORT_DECL = /^export\s+((?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*))/
const DECL = /^(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/
const DECL_ASYNC = /^async\s+function\s+([A-Za-z_$][\w$]*)/
const DESTRUCT = /^(?:const|let|var)\s*\{([^}]*)\}/

/** 解析一个源文件：拆出 import 行、去 export 关键字。 */
function parseModule(file) {
  const lines = readLines(file)
  const imports = []
  const exported = new Set()
  let defaultName = null
  const body = []

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    const trimmed = line.trimStart()

    if (trimmed.startsWith('import ')) {
      const bare = BARE.exec(trimmed)
      if (bare) { imports.push({ specifier: bare[1], named: [], defaultImport: null }); continue }

      const m = SPEC.exec(trimmed)
      if (!m) fail(file + ':' + (i + 1) + ' 不支持的 import 写法（跨行 / 命名空间 / 动态）：' + trimmed.slice(0, 80))
      const clause = m[1]
      const specifier = m[2]
      if (clause.startsWith('*')) fail(file + ':' + (i + 1) + ' 不支持命名空间 import：' + trimmed)
      if (clause.includes('{') && !clause.includes('}')) {
        fail(file + ':' + (i + 1) + ' 不支持的跨行 import 子句：' + trimmed)
      }

      let defaultImport = null
      let named = []
      const braceIdx = clause.indexOf('{')
      const head = (braceIdx === -1 ? clause : clause.slice(0, braceIdx)).replace(/,\s*$/, '').trim()
      if (head !== '') defaultImport = head
      if (braceIdx !== -1) {
        const inner = clause.slice(braceIdx + 1, clause.lastIndexOf('}'))
        named = inner.split(',').map(s => s.trim()).filter(Boolean).map(s => {
          const parts = s.split(/\s+as\s+/)
          return { imported: parts[0].trim(), local: (parts[1] || parts[0]).trim() }
        })
      }
      imports.push({ specifier, named, defaultImport })
      continue
    }

    if (trimmed.startsWith('export ')) {
      const list = EXPORT_LIST.exec(trimmed)
      if (list) {
        for (const item of list[1].split(',').map(s => s.trim()).filter(Boolean)) {
          const parts = item.split(/\s+as\s+/)
          exported.add((parts[1] || parts[0]).trim())
        }
        continue
      }
      const def = EXPORT_DEFAULT.exec(trimmed)
      if (def) { defaultName = def[1]; exported.add('default'); continue }
      const decl = EXPORT_DECL.exec(trimmed)
      if (decl) {
        exported.add(decl[2])
        body.push(line.replace(/^(\s*)export\s+/, '$1'))
        continue
      }
      fail(file + ':' + (i + 1) + ' 不支持的 export 写法：' + trimmed.slice(0, 80))
    }

    body.push(line)
  }

  return { file, imports, exported, defaultName, body }
}

/** 顶层声明名（重复标识符闸用）。源文件顶层声明一律顶格，缩进行不算。 */
function topLevelNames(lines) {
  const names = []
  for (const line of lines) {
    if (line === '' || line !== line.trimStart()) continue
    const decl = DECL.exec(line) || DECL_ASYNC.exec(line)
    if (decl) { names.push(decl[1]); continue }
    const destruct = DESTRUCT.exec(line)
    if (destruct) {
      for (const piece of destruct[1].split(',').map(s => s.trim()).filter(Boolean)) {
        const key = piece.split(':').pop().trim().split('=')[0].trim()
        if (/^[A-Za-z_$][\w$]*$/.test(key)) names.push(key)
      }
    }
  }
  return names
}

// ---- 拓扑展开 ----------------------------------------------------------------

const modules = new Map()
const externals = new Map()

const moduleKey = (specifier, fromFile) => {
  if (!specifier.startsWith('./') && !specifier.startsWith('../')) return null
  return resolve(dirname(fromFile), specifier)
}

const order = []
const visiting = new Set()

function visit(file) {
  if (modules.has(file)) return
  if (visiting.has(file)) fail('循环依赖：' + file)
  visiting.add(file)

  const parsed = parseModule(file)
  for (const imp of parsed.imports) {
    const target = moduleKey(imp.specifier, file)
    if (target === null) {
      if (imp.defaultImport === null || imp.named.length > 0) {
        fail(file + ': 外部模块 ' + imp.specifier + ' 只支持 default 导入')
      }
      externals.set(imp.specifier, imp.defaultImport)
      continue
    }
    visit(target)
    const targetMod = modules.get(target)
    // 覆盖闸：命名导入必须真的被目标模块导出（漏模块 = 运行期 ReferenceError）
    for (const n of imp.named) {
      if (!targetMod.exported.has(n.imported)) {
        fail('覆盖闸：' + file + ' 从 ' + imp.specifier + ' 导入 ' + n.imported + '，但该模块没有导出它')
      }
    }
    if (imp.defaultImport !== null && !targetMod.exported.has('default')) {
      fail('覆盖闸：' + file + ' 默认导入 ' + imp.specifier + '，但该模块没有 default 导出')
    }
  }

  modules.set(file, parsed)
  order.push(file)
  visiting.delete(file)
}

visit(ENTRY)

// ---- 重复标识符闸 --------------------------------------------------------------

const seen = new Map()
for (const file of order) {
  for (const name of topLevelNames(modules.get(file).body)) {
    if (seen.has(name) && seen.get(name) !== file) {
      fail('重复标识符闸：' + name + ' 在 ' + seen.get(name) + ' 与 ' + file
        + ' 都声明于顶层；内联后同处一个 IIFE 作用域，会直接 SyntaxError')
    }
    seen.set(name, file)
  }
}

// ---- 拼装 --------------------------------------------------------------------

const entry = modules.get(ENTRY)
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const pkgName = pkg.name
if (entry.exported.size === 0) fail('入口模块没有任何导出')

const rel = (file) => file.slice(root.length + 1).split('\\').join('/')

const chunks = []
chunks.push('/**')
chunks.push(' * dsh-skill-harbor — client half（**构建产物，勿手改**）。')
chunks.push(' *')
chunks.push(' * 源在 src/client.js 与 src/client/*.js（ESM）。宿主把一批插件的源码拼进同一个')
chunks.push(' * 无 type 的 <script>，顶层 import/export 会让整批解析失败，顶层 const 又会污染')
chunks.push(' * 全局词法作用域 —— 所以这里内联成 IIFE，作用域全部收在里面。')
chunks.push(' *')
chunks.push(' * 改法：改 src/ 后跑 npm run build（scripts/build-client.mjs）。')
chunks.push(' */')
chunks.push("window.__ModuleLoader__.load({ id: '" + pkgName + "', factory: (() => {")
chunks.push('  return (require) => {')
chunks.push('    var module = { exports: {} }')
chunks.push('    var exports = module.exports')
chunks.push("    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })")

for (const pair of externals) {
  chunks.push('    const ' + pair[1] + ' = require(' + JSON.stringify(pair[0]) + ')')
}

for (const file of order) {
  const mod = modules.get(file)
  chunks.push('')
  chunks.push('    // ===== ' + rel(file) + ' =====')
  // import 别名必须落成绑定语句：内联只是「丢掉 import 行 + 拼模块体」，别名本地名不会
  // 凭空出现。漏这一步 = 运行期 ReferenceError，而 src 侧单测全绿（它跑的是 ESM，
  // 原生认别名），只有装机产物会炸 —— 2026-12-06 rc.4 真机白板就是这么来的。
  for (const imp of mod.imports) {
    for (const n of imp.named) {
      if (n.local !== n.imported) chunks.push('    const ' + n.local + ' = ' + n.imported)
    }
  }
  for (const line of mod.body) {
    chunks.push(line === '' ? '' : '    ' + line)
  }
}

chunks.push('')
for (const name of [...entry.exported].sort()) {
  chunks.push(name === 'default'
    ? '    exports.default = ' + entry.defaultName
    : '    exports.' + name + ' = ' + name)
}
chunks.push('    return module.exports')
chunks.push('  }')
chunks.push('})(), })')
chunks.push('')

const code = chunks.join('\n')

// ---- 产物自检 -----------------------------------------------------------------

try {
  new vm.Script(code)
} catch (error) {
  fail('产物不是合法 classic script：' + error.message)
}

const offenders = code.split('\n')
  .map((line, i) => [i + 1, line])
  .filter(([, line]) => /^\s*(import|export)\s/.test(line))
if (offenders.length > 0) fail('产物仍有 ESM 语法：第 ' + offenders.map(p => p[0]).join(', ') + ' 行')

if (!code.includes('window.__ModuleLoader__.load(')) fail('产物缺少 __ModuleLoader__.load 调用')
if (!code.includes("id: '" + pkgName + "'")) {
  fail("产物的 load() 实参里没有 id: '" + pkgName + "'（静态扫描器只读实参位）")
}

const outsideIife = code.split('\n').filter(line => /^(const|let|class)\s/.test(line))
if (outsideIife.length > 0) fail('产物顶层出现声明（会污染全局词法作用域）：' + outsideIife[0])

// 别名绑定自检：每个 `x as y` 的 y 必须在产物里有声明行，漏了就是上面的循环没覆盖到
for (const file of order) {
  for (const imp of modules.get(file).imports) {
    for (const n of imp.named) {
      if (n.local === n.imported) continue
      if (!code.includes('const ' + n.local + ' = ' + n.imported)) {
        fail('别名闸：' + rel(file) + ' 的 `import { ' + n.imported + ' as ' + n.local
          + ' }` 没在产物里落成绑定声明（运行期会 ReferenceError）')
      }
    }
  }
}

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, code, 'utf8')

console.log('built-client: ' + order.length + ' module(s) inlined -> lib/client.js ('
  + Buffer.byteLength(code, 'utf8') + ' bytes)')
console.log('  modules: ' + order.map(rel).join(', '))
console.log('  exports: ' + [...entry.exported].sort().join(', '))
