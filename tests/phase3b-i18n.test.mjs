import { test } from 'node:test'
import assert from 'node:assert/strict'

import { LOCALES, LOCALE_IDS, localeKeySet } from '../src/client/locales.js'
import { resolveApiUrl, API_PREFIX, CSRF_HEADER } from '../src/client/api.js'

// ------------------------------------------------------------- 10 语一致性
test('恰好 10 种语言，顺序为 zh en ja ko fr de it ru es pt', () => {
  assert.deepEqual(LOCALE_IDS, ['zh', 'en', 'ja', 'ko', 'fr', 'de', 'it', 'ru', 'es', 'pt'])
})

test('10 份字典键集完全一致（以 zh 为真理源）', () => {
  const base = localeKeySet('zh')
  assert.ok(base.length > 50, `zh 键不应该太少，实际 ${base.length}`)
  for (const lang of LOCALE_IDS) {
    assert.deepEqual(localeKeySet(lang), base, `${lang} 的键集与 zh 不一致`)
  }
})

test('每份字典没有空字符串值（空值 = 漏翻译）', () => {
  for (const lang of LOCALE_IDS) {
    for (const [key, value] of Object.entries(LOCALES[lang])) {
      assert.equal(typeof value, 'string', `${lang}.${key} 必须是字符串`)
      assert.notEqual(value.trim(), '', `${lang}.${key} 是空值`)
    }
  }
})

test('关键键在所有语言里都不是中文占位（除 zh 外）', () => {
  // 抽查若干键，确认不是从 zh 复制过来忘了翻
  for (const lang of ['en', 'ja', 'ko', 'ru']) {
    assert.notEqual(LOCALES[lang].panelTitle, LOCALES.zh.panelTitle, `${lang}.panelTitle 疑似未翻译`)
  }
})

// ------------------------------------------------------------- API 出口
test('resolveApiUrl: 无 document 环境原样返回', () => {
  // Node 里没有 document，走降级分支
  assert.equal(resolveApiUrl('/abc'), '/abc')
})

test('resolveApiUrl: 非 / 开头原样返回', () => {
  assert.equal(resolveApiUrl('https://x/y'), 'https://x/y')
  assert.equal(resolveApiUrl('rel/path'), 'rel/path')
})

test('API 前缀与 CSRF 头常量固定', () => {
  assert.equal(API_PREFIX, '/dsh-skill-harbor/api')
  assert.equal(CSRF_HEADER, 'x-dsh-skill-harbor')
})

test('resolveApiUrl 在有 document 时锚定 baseURI（模拟反代带前缀）', () => {
  // 模拟浏览器环境
  const original = globalThis.document
  globalThis.document = { baseURI: 'https://host/app/dsh/index.html' }
  try {
    const url = resolveApiUrl(`${API_PREFIX}/list`)
    assert.equal(url, 'https://host/app/dsh/dsh-skill-harbor/api/list')
    assert.ok(url.includes('/app/dsh/'), '必须保留反代前缀')
  } finally {
    if (original === undefined) delete globalThis.document
    else globalThis.document = original
  }
})

// ------------------------------------------------------------- config
import { normalizeConfig, clampAnnouncement, ANNOUNCEMENT_HARD_LIMIT, DEFAULT_BUDGET_LIMIT } from '../src/config.js'

test('normalizeConfig: 默认不进 managementOnly、默认不写公告', () => {
  const config = normalizeConfig()
  assert.equal(config.managementOnly, false)
  assert.equal(config.announceToSystemPrompt, false, '默认不往 systemPrompt 写公告')
  assert.equal(config.budgetLimit, DEFAULT_BUDGET_LIMIT)
  assert.deepEqual(config.customSkillDirs, [])
})

test('normalizeConfig: 非法 budgetLimit 回落默认', () => {
  assert.equal(normalizeConfig({ budgetLimit: -5 }).budgetLimit, DEFAULT_BUDGET_LIMIT)
  assert.equal(normalizeConfig({ budgetLimit: 'x' }).budgetLimit, DEFAULT_BUDGET_LIMIT)
  assert.equal(normalizeConfig({ budgetLimit: 1234 }).budgetLimit, 1234)
})

test('clampAnnouncement: 硬上限 200，按码点裁剪不切坏 emoji', () => {
  assert.equal([...clampAnnouncement('a'.repeat(500))].length, ANNOUNCEMENT_HARD_LIMIT)
  const emoji = '😀'.repeat(400)
  const clamped = clampAnnouncement(emoji)
  assert.equal([...clamped].length, ANNOUNCEMENT_HARD_LIMIT)
  assert.ok(clamped.endsWith('😀'), '不应切出半个代理对')
})
