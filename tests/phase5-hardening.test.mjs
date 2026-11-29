import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { watchRoots, DEBOUNCE_MS } from '../src/collect/watcher.js'
import { readSettings, writeSettings, normalizeSettings, DEFAULT_SETTINGS, settingsFile, SUPPORTED_LANGS } from '../src/settings.js'
import { exportRulePack, importRulePack, validateRule, compileRules, EXPORTABLE_RULES } from '../src/audit/ruleset.js'
import { buildSnapshot } from '../src/routes/store.js'

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

// ---------------------------------------------------------------- watcher
test('watchRoots: 目录不存在的根被标降级，不抛', () => {
  const fake = join(tmpdir(), 'harbor-no-such-dir-xyz')
  const state = watchRoots([{ path: fake, source: 'custom' }], () => {})
  assert.equal(state.watching.length, 0)
  assert.equal(state.degraded.length, 1)
  assert.equal(state.degraded[0].reason, 'not-exists')
  state.close()
})

test('watchRoots: 文件变动使代数递增（debounce 后只加一次）', async () => {
  const root = mkdtempSync(join(tmpdir(), 'harbor-watch-'))
  let calls = 0
  const state = watchRoots([{ path: root, source: 'project-dsh' }], () => { calls += 1 })

  assert.equal(state.watching.length, 1, '存在的目录应被 watch')
  assert.equal(state.generation(), 0)

  // 连续多次写入 → debounce 合并成一次
  for (let i = 0; i < 5; i += 1) {
    writeFileSync(join(root, `f${i}.md`), 'x', 'utf8')
  }
  await sleep(DEBOUNCE_MS + 250)

  assert.ok(state.generation() >= 1, '代数必须递增')
  assert.ok(calls >= 1, '回调必须被调用')
  // debounce 生效：不应等于 5 次
  assert.ok(calls <= 3, `debounce 应合并事件，实际回调 ${calls} 次`)
  state.close()
})

test('watchRoots: close 后不再回调', async () => {
  const root = mkdtempSync(join(tmpdir(), 'harbor-close-'))
  let calls = 0
  const state = watchRoots([{ path: root, source: 'project-dsh' }], () => { calls += 1 })
  state.close()

  writeFileSync(join(root, 'after-close.md'), 'x', 'utf8')
  await sleep(DEBOUNCE_MS + 200)
  assert.equal(calls, 0, 'close 之后不应再有回调')
})

// ---------------------------------------------------------------- settings
test('settings: 写入后读回，重启不丢', () => {
  const home = mkdtempSync(join(tmpdir(), 'harbor-set-'))
  const config = { dshHome: home }

  assert.deepEqual(readSettings(config).settings, DEFAULT_SETTINGS)

  writeSettings(config, { lang: 'ja', tab: 'audit', budgetLimit: 1234 })
  // 重新读（模拟重启）
  const again = readSettings(config)
  assert.equal(again.settings.lang, 'ja')
  assert.equal(again.settings.tab, 'audit')
  assert.equal(again.settings.budgetLimit, 1234)
  assert.equal(again.degraded, false)
})

test('settings: 部分更新不清空其它字段', () => {
  const home = mkdtempSync(join(tmpdir(), 'harbor-partial-'))
  const config = { dshHome: home }
  writeSettings(config, { lang: 'fr' })
  writeSettings(config, { tab: 'budget' })
  const { settings } = readSettings(config)
  assert.equal(settings.lang, 'fr', '之前写的 lang 必须保留')
  assert.equal(settings.tab, 'budget')
})

test('settings: 非法字段逐项回落默认，不整份丢弃', () => {
  const out = normalizeSettings({ lang: 'klingon', tab: 'nope', budgetLimit: -1, pageSize: 'x' })
  assert.equal(out.lang, DEFAULT_SETTINGS.lang)
  assert.equal(out.tab, DEFAULT_SETTINGS.tab)
  assert.equal(out.budgetLimit, DEFAULT_SETTINGS.budgetLimit)
  assert.equal(out.pageSize, DEFAULT_SETTINGS.pageSize)
})

test('settings: 10 语代码都合法', () => {
  for (const lang of SUPPORTED_LANGS) {
    assert.equal(normalizeSettings({ lang }).lang, lang)
  }
  assert.equal(SUPPORTED_LANGS.length, 10)
})

test('settings: 文件损坏时给默认值并标 degraded', () => {
  const home = mkdtempSync(join(tmpdir(), 'harbor-badset-'))
  const config = { dshHome: home }
  const file = settingsFile(config)
  mkdirSync(join(home, 'skill-harbor'), { recursive: true })
  writeFileSync(file, '{broken', 'utf8')

  const result = readSettings(config)
  assert.equal(result.degraded, true)
  assert.equal(result.reason, 'unreadable')
  assert.deepEqual(result.settings, DEFAULT_SETTINGS, '损坏也要能用面板')
})

// ---------------------------------------------------------------- 规则包
test('ruleset: 导出 → 回灌无损', () => {
  const pack = exportRulePack({ plugin: 'dsh-skill-harbor' })
  assert.equal(pack.format, 'dsh-skill-harbor/ruleset')
  assert.equal(pack.rules.length, EXPORTABLE_RULES.length)

  const back = importRulePack(pack)
  assert.equal(back.ok, true)
  assert.equal(back.rejected.length, 0)
  assert.deepEqual(back.rules.map(r => r.id), EXPORTABLE_RULES.map(r => r.id))
})

test('ruleset: 拒绝错误格式', () => {
  assert.equal(importRulePack({ format: 'something-else', rules: [] }).ok, false)
  assert.equal(importRulePack(null).ok, false)
  assert.equal(importRulePack({ format: 'dsh-skill-harbor/ruleset', rules: 'x' }).ok, false)
})

test('ruleset: 坏规则被丢弃且报原因，好的保留', () => {
  const pack = {
    format: 'dsh-skill-harbor/ruleset',
    rules: [
      { id: 'SD900', level: 'warn', title: 'ok', pattern: 'abc' },
      { id: 'bad', level: 'warn', pattern: 'x' },
      { id: 'SD901', level: 'meh', pattern: 'x' },
      { id: 'SD902', level: 'warn', pattern: '(' },
      { id: 'SD903', level: 'warn' },
    ],
  }
  const result = importRulePack(pack)
  assert.equal(result.ok, false, '有拒绝项则整体 ok=false')
  assert.equal(result.rules.length, 1)
  assert.equal(result.rules[0].id, 'SD900')
  assert.deepEqual(result.rejected.map(r => r.reason), [
    'invalid-id',
    'invalid-level',
    'uncompilable-pattern',
    'missing-pattern',
  ])
})

test('ruleset: 重复 id 只保留第一条', () => {
  const pack = {
    format: 'dsh-skill-harbor/ruleset',
    rules: [
      { id: 'SD910', level: 'warn', pattern: 'a' },
      { id: 'SD910', level: 'fail', pattern: 'b' },
    ],
  }
  const result = importRulePack(pack)
  assert.equal(result.rules.length, 1)
  assert.equal(result.rules[0].level, 'warn')
  assert.equal(result.rejected[0].reason, 'duplicate-id')
})

test('compileRules: 跳过不合法规则，编译合法规则', () => {
  const compiled = compileRules([
    { id: 'SD920', level: 'warn', pattern: 'abc' },
    { id: 'SD921', level: 'warn', pattern: '(' },
  ])
  assert.equal(compiled.length, 1)
  assert.ok(compiled[0].regex.test('xxabcxx'))
})

test('validateRule: 各级别与 id 形状', () => {
  assert.equal(validateRule({ id: 'SD001', level: 'fail', pattern: 'x' }).ok, true)
  assert.equal(validateRule({ id: 'SD001', level: 'warn', pattern: 'x' }).ok, true)
  assert.equal(validateRule({ id: 'SD001', level: 'ok', pattern: 'x' }).reason, 'invalid-level')
  assert.equal(validateRule({ id: 'sd001', level: 'warn', pattern: 'x' }).reason, 'invalid-id')
})

// ---------------------------------------------------------------- 性能
test('性能：300 个技能的快照构建 < 500ms', () => {
  const root = mkdtempSync(join(tmpdir(), 'harbor-perf-'))
  const skills = join(root, '.dsh', 'skills')
  mkdirSync(skills, { recursive: true })

  for (let i = 0; i < 300; i += 1) {
    mkdirSync(join(skills, `skill-${i}`), { recursive: true })
    writeFileSync(
      join(skills, `skill-${i}`, 'SKILL.md'),
      `---\nname: skill-${i}\ndescription: d${i}\n---\nbody\n`,
      'utf8',
    )
  }

  const start = process.hrtime.bigint()
  const snap = buildSnapshot({ cwd: root, dshHome: join(root, '.dsh'), agentsHome: join(root, '.agents') })
  const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6

  assert.equal(snap.observations.length, 300)
  assert.ok(elapsedMs < 500, `300 技能快照耗时 ${elapsedMs.toFixed(1)}ms，应 < 500ms`)
})
