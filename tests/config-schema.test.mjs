/**
 * host 半 Config 契约测试。
 *
 * 设置面不是「UI 没做」，而是宿主**根本不会派发**：没有 schemastery Config
 * 的 entry 连 configForms.describe() 都进不去，plugins.bundle.config 槽永远没人问。
 * 所以这里钉死的是「宿主能认到什么」，不是「我们写了什么」。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import z from '@deepseek-ai/schemastery'

import { Config, name, inject } from '../src/index.js'
import { DEFAULT_BUDGET_LIMIT, normalizeConfig } from '../src/config.js'
import { volatileForm } from './helpers/volatile-form.mjs'

test('host 半导出 Config，且是带 toJSON 的 schemastery schema', () => {
  assert.ok(Config !== undefined, '没有 Config 的 entry 永远进不了 configForms.describe()')
  assert.equal(typeof Config.toJSON, 'function', '宿主用 "toJSON" in schema 判定它是不是 schema')
  assert.equal(Config.type, 'object')
})

test('volatileForm(Config) 非空 —— 否则 describe() 直接返回 []', () => {
  const form = volatileForm(Config)
  assert.ok(form !== undefined, 'volatileForm 为 undefined 时该 entry 不进 describe，且不报错（静默无设置面）')
  assert.equal(form.type, 'object')
  assert.deepEqual(
    Object.keys(form.dict ?? {}).sort(),
    ['announceToSystemPrompt', 'budgetLimit', 'managementOnly'],
  )
})

test('customSkillDirs 不标 volatile —— 它改了要重挂 provider/路由', () => {
  const form = volatileForm(Config)
  assert.equal(form.dict.customSkillDirs, undefined, '标成热改会得到一个「改了没反应」的假面')
  assert.ok(Config.dict.customSkillDirs !== undefined, '字段本身要在 schema 里（只是不进热改表单）')
  assert.equal(Config.dict.customSkillDirs.meta.volatile, undefined)
})

test('Config 默认值与 normalizeConfig({}) 一致（不出现两套默认值）', () => {
  const defaults = normalizeConfig({})
  const meta = Config.dict

  assert.equal(meta.budgetLimit.meta.default, defaults.budgetLimit)
  assert.equal(meta.budgetLimit.meta.default, DEFAULT_BUDGET_LIMIT)
  assert.equal(meta.announceToSystemPrompt.meta.default, defaults.announceToSystemPrompt)
  assert.equal(meta.managementOnly.meta.default, defaults.managementOnly)
  assert.deepEqual(meta.customSkillDirs.meta.default, defaults.customSkillDirs)
})

test('schema 校验：越界 budgetLimit 被拒，未知键原样透传（不炸 profile）', () => {
  // vendor/cordis/src/fiber.ts:80-92 在插件启动前跑 validate，issues 存在即抛
  // ValidationError → fiber 起不来。所以「profile 里已有额外键」必须不报 issue。
  const ok = Config['~standard'].validate({ budgetLimit: 5000 })
  assert.equal(ok.issues, undefined)
  // volatile 字段校验后是响应式包装（cosmokit.volatile），取值走 .get()
  const budget = ok.value.budgetLimit
  assert.equal(typeof budget === 'function' ? budget() : budget.get(), 5000)

  const extra = Config['~standard'].validate({ budgetLimit: 5000, unknownKey: 'x' })
  assert.equal(extra.issues, undefined, '未知键透传，补 Config 不会因 profile 里多出的键而炸')

  const bad = Config['~standard'].validate({ budgetLimit: 0 })
  assert.ok(bad.issues !== undefined && bad.issues.length > 0, 'min(1) 必须真的拦住 0')
})

test('既有静态 inject 形态未被 Config 改动影响', () => {
  assert.equal(name, 'dsh-skill-harbor')
  assert.deepEqual(Array.from(inject), ['skills'], 'webServer 仍走 apply 期动态注入（0.5.2 的修复）')
})
