#!/usr/bin/env node
/**
 * scripts/check-release.mjs —— 发版闸（零依赖，Node 20+）
 *
 * 五查，任一不过即非零退出：
 *   ① version-align    package.json / dsh.plugin.json / --version 实参 三者一致
 *   ② changelog-section CHANGELOG.md 存在 `## <version>` 段
 *   ③ lib-fresh        重跑 build 后 lib/ 无 diff（构建产物与源一致）
 *   ④ client-classic   lib/client.js 是 classic script（vm.Script 解析通过、
 *                      行首 import/export = 0、含 __ModuleLoader__.load({ id: '<pkg>' })
 *   ⑤ promotion        晋级时 lib/ 与上一个 rc tag 的 lib/ 逐文件一致（版本字符串归一后比）
 *
 * 用法：
 *   node scripts/check-release.mjs                       # ①-④（本地/CI 通用）
 *   node scripts/check-release.mjs --version 0.6.0       # 额外断言版本 == 0.6.0
 *   node scripts/check-release.mjs --promotion-of v0.6.0-rc.1   # 追加 ⑤
 *   node scripts/check-release.mjs --no-build            # 跳过 ③ 里的 build（调用方已跑）
 *   node scripts/check-release.mjs --no-tag              # 明确「本机无 tag 上下文」，仅记录
 *
 * 退出码：0 = 全过；1 = 有失败，逐条打印 `FAIL <检查名> — <原因>`。
 */
import { execFileSync, execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const has = (flag) => argv.includes(flag)
const arg = (key, fallback = null) => {
  const i = argv.indexOf(key)
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : fallback
}

const failures = []
const pass = (name, detail = '') => console.log('PASS ' + name + (detail ? ' — ' + detail : ''))
const fail = (name, reason) => {
  failures.push({ name, reason })
  console.log('FAIL ' + name + ' — ' + reason)
}

const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'))
const git = (args, opts = {}) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim()
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')
// 注意：取文件内容**不能**走 git()（末尾 trim 会吃掉换行，逐字节比对必然假红）
const gitFile = (spec) =>
  execFileSync('git', ['show', spec], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] })

// ── ① 版本对齐 ─────────────────────────────────────────────────────────
const pkg = readJson('package.json')
const plugin = readJson('dsh.plugin.json')
const expected = arg('--version', pkg.version)
if (pkg.version !== plugin.version) {
  fail('version-align', 'package.json ' + pkg.version + ' ≠ dsh.plugin.json ' + plugin.version)
} else if (expected !== pkg.version) {
  fail('version-align', '--version ' + expected + ' ≠ package.json ' + pkg.version)
} else {
  pass('version-align', 'package.json = dsh.plugin.json = ' + pkg.version)
}

// ── ② CHANGELOG 段存在 ─────────────────────────────────────────────────
let changelogOk = false
try {
  const changelog = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8')
  // 段头形如 `## 0.6.0 — 2026-12-02 · 标题`；用负向断言避免 0.6.0 命中 0.6.0-rc.1
  const re = new RegExp('^##\\s+' + escapeRe(pkg.version) + '(?![0-9A-Za-z.-])', 'm')
  changelogOk = re.test(changelog)
  if (changelogOk) pass('changelog-section', '## ' + pkg.version)
  else fail('changelog-section', 'CHANGELOG.md 缺 \'## ' + pkg.version + '\' 段')
} catch (err) {
  fail('changelog-section', 'CHANGELOG.md 读不到：' + err.message)
}

// ── ③ 产物与源一致（重跑 build 后 lib/ 无 diff）────────────────────────
if (has('--no-build')) {
  pass('lib-fresh', '跳过 build（--no-build），仅比对工作树')
} else {
  try {
    if (has('--no-tag')) console.log('… 无 tag 上下文（--no-tag），仍重跑 build')
    execSync('npm run build', { cwd: ROOT, stdio: 'inherit' })
  } catch (err) {
    fail('lib-fresh', 'npm run build 失败（exit ' + (err.status ?? '?') + '）')
  }
}
try {
  const dirty = git(['status', '--porcelain', '--', 'lib'])
  if (dirty) {
    fail('lib-fresh', '构建产物与源不一致（git status --porcelain -- lib 非空）：' + dirty.split('\n').slice(0, 5).join(' | '))
  } else {
    pass('lib-fresh', 'lib/ 与提交状态一致')
  }
} catch (err) {
  fail('lib-fresh', 'git status 失败：' + err.message)
}

// ── ④ client 半是 classic script ──────────────────────────────────────
const clientPath = join(ROOT, 'lib', 'client.js')
try {
  const code = readFileSync(clientPath, 'utf8')
  const problems = []
  try {
    new vm.Script(code, { filename: 'lib/client.js' })
  } catch (err) {
    problems.push('vm.Script 解析失败：' + err.message)
  }
  const topLevel = code.split('\n').filter((line) => /^\s*(import|export)\s/.test(line))
  if (topLevel.length > 0) problems.push('行首 import/export = ' + topLevel.length + '（必须是 0）')
  if (!code.includes("__ModuleLoader__.load({ id: '" + pkg.name + "'")) {
    problems.push("缺 __ModuleLoader__.load({ id: '" + pkg.name + "'")
  }
  if (problems.length === 0) pass('client-classic', 'lib/client.js ' + Buffer.byteLength(code) + ' B，classic script')
  else fail('client-classic', problems.join('；'))
} catch (err) {
  fail('client-classic', 'lib/client.js 读不到：' + err.message)
}

// ── ⑤ rc→正式 的 lib/ 逐字节一致 ──────────────────────────────────────
const promotionOf = arg('--promotion-of')
if (promotionOf) {
  try {
    const tagVersion = (() => {
      for (const f of ['package.json', 'dsh.plugin.json']) {
        try {
          return JSON.parse(gitFile(promotionOf + ':' + f).toString('utf8')).version
        } catch { /* 试下一个清单 */ }
      }
      return null
    })()
    if (!tagVersion) throw new Error('tag ' + promotionOf + ' 里找不到 package.json / dsh.plugin.json 版本号')

    // 版本字符串归一：rc 与正式版之间唯一允许的差异
    const normalize = (buf) => {
      let s = buf.toString('utf8')
      for (const v of new Set([tagVersion, pkg.version])) {
        if (v) s = s.split(v).join('<VERSION>')
      }
      return s
    }
    const listLib = () => {
      const out = []
      const walk = (dir) => {
        for (const name of readdirSync(dir)) {
          const abs = join(dir, name)
          if (statSync(abs).isDirectory()) walk(abs)
          else out.push(relative(join(ROOT, 'lib'), abs).split('\\').join('/'))
        }
      }
      walk(join(ROOT, 'lib'))
      return out.sort()
    }
    const tagFiles = git(['ls-tree', '-r', '--name-only', promotionOf, '--', 'lib'])
      .split('\n')
      .filter(Boolean)
      .map((p) => p.replace(/^lib\//, ''))
      .sort()
    const workFiles = listLib()

    const diffs = []
    const missing = tagFiles.filter((f) => !workFiles.includes(f))
    const extra = workFiles.filter((f) => !tagFiles.includes(f))
    if (missing.length) diffs.push('缺少 tag 里有的文件：' + missing.join(', '))
    if (extra.length) diffs.push('新增 tag 里没有的文件：' + extra.join(', '))
    for (const f of tagFiles) {
      if (!workFiles.includes(f)) continue
      const a = sha256(Buffer.from(normalize(gitFile(promotionOf + ':lib/' + f))))
      const b = sha256(Buffer.from(normalize(readFileSync(join(ROOT, 'lib', f)))))
      if (a !== b) diffs.push('lib/' + f + ' 与 ' + promotionOf + ' 不一致')
    }
    if (diffs.length === 0) pass('promotion', 'lib/ 与 ' + promotionOf + ' 逐文件一致（版本号归一，' + workFiles.length + ' 个文件）')
    else fail('promotion', diffs.slice(0, 6).join('；') + (diffs.length > 6 ? '（+' + (diffs.length - 6) + ' 处）' : ''))
  } catch (err) {
    fail('promotion', err.message.split('\n')[0])
  }
} else {
  console.log('SKIP promotion — 未传 --promotion-of <rcTag>（仅晋级时需要）')
}

// ── 汇总 ───────────────────────────────────────────────────────────────
console.log('')
if (failures.length > 0) {
  console.log('✗ check-release 未通过：' + failures.length + ' 项失败')
  for (const f of failures) console.log('  - ' + f.name + ': ' + f.reason)
  process.exit(1)
}
console.log('✓ check-release 全过（版本 ' + pkg.version + '）')
