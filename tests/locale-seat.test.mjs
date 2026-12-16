/**
 * 语言席位契约（0.9.70 切片草稿）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { LOCALE_SEAT_NS, bindHostLocale, createLocaleSeat, normalizeLang } from '../src/client/locale-seat.js'

const dicts = {
  zh: { hi: '你好 {n}', only: '仅中文有的键', bash: '多语言' },
  en: { hi: 'Hello {n}', bash: 'multi' },
}

test('语言码按基码归一，认不出的回 fallback', () => {
  assert.equal(normalizeLang('zh-CN', ['zh', 'en'], 'zh'), 'zh')
  assert.equal(normalizeLang('EN_us', ['zh', 'en'], 'zh'), 'en')
  assert.equal(normalizeLang('klingon', ['zh', 'en'], 'zh'), 'zh')
  assert.equal(normalizeLang(undefined, ['zh', 'en'], 'zh'), 'zh')
  assert.equal(normalizeLang(42, ['ja', 'en'], 'en'), 'en')
})

test('翻译走 本语言 → fallback → 键名，绝不给空白', () => {
  const seat = createLocaleSeat({ dicts, fallbackLang: 'zh', detect: () => 'en' })
  assert.equal(seat.lang, 'en')
  assert.equal(seat.t('hi', { n: 3 }), 'Hello 3')
  assert.equal(seat.t('only'), '仅中文有的键', 'en 缺键 → 回 zh')
  assert.equal(seat.t('absent'), 'absent', '两本都缺 → 键名本身（不是空白）')
  assert.equal(seat.t('hi'), 'Hello {n}', '没有参数就不替换占位符')
})

test('宿主语言一响，翻译立刻换语言（订阅即时生效）', () => {
  let push
  const service = {
    get: () => 'en',
    subscribe: (fn) => { push = fn; return () => { push = undefined } },
  }
  const bound = bindHostLocale({ get: (name) => (name === 'locale' ? service : undefined) }, { dicts, fallbackLang: 'zh' })
  assert.equal(bound.seat.source, 'host')
  assert.equal(bound.boundTranslator, true)
  assert.equal(bound.seat.t('bash'), 'multi')
  push('zh-CN')
  assert.equal(bound.seat.lang, 'zh')
  assert.equal(bound.seat.t('bash'), '多语言')
  bound.dispose()
  assert.equal(push, undefined, 'dispose 要解绑宿主订阅')
})

test('宿主没有 locale 服务：不抛，source=fallback，静态探测顶上', () => {
  const bound = bindHostLocale({}, { dicts, fallbackLang: 'zh', detect: () => 'en-US' })
  assert.equal(bound.registered, false)
  assert.equal(bound.seat.source, 'fallback')
  assert.equal(bound.seat.lang, 'en')
  assert.equal(bound.seat.t('hi', { n: 1 }), 'Hello 1')
  bound.dispose()
})

test('服务抛异常也不拖垮装配（soft probe）', () => {
  const bound = bindHostLocale({ get: () => { throw new Error('boom') } }, { dicts, fallbackLang: 'zh' })
  assert.equal(bound.seat.source, 'fallback')
  const broken = { register: () => { throw new Error('nope') }, get: () => { throw new Error('boom') } }
  const second = bindHostLocale({ get: () => broken }, { dicts, fallbackLang: 'zh' })
  assert.equal(second.registered, false, 'register 抛 = 没注册，但席位还在')
  assert.equal(second.seat.t('bash'), '多语言')
  second.dispose()
})

test('ctx.locale 直取（新线）也能接上，并注册字典', () => {
  const calls = []
  const service = { register: (ns, d) => calls.push([ns, Object.keys(d).length]), lang: 'en' }
  const bound = bindHostLocale({ locale: service }, { dicts, fallbackLang: 'zh' })
  assert.equal(bound.registered, true)
  assert.deepEqual(calls, [[LOCALE_SEAT_NS, 2]])
  assert.equal(bound.seat.lang, 'en')
  assert.equal(bound.seat.source, 'host')
})
