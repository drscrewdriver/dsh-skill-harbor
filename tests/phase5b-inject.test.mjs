/**
 * 回归：webServer 依赖声明方式（0.5.1 线上事故）。
 *
 * 事故现象：插件卡片报 `cannot get property "webServer" without inject`。
 * 原因：`apply()` 直接读 `ctx.webServer`，但静态 `inject` 只声明了 `skills`，
 * Cordis 的严格上下文代理对未声明服务一律抛错。
 *
 * 修法不是把 webServer 塞进静态 inject（那样纯 CLI 无 Web 服务时整插件
 * 永远等不到依赖、不激活），而是用 `ctx.inject(['skills','webServer'], cb)`
 * 动态注入：服务就绪才挂路由，缺席安静跳过。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { inject, apply } from '../src/index.js'

test('静态 inject 只声明 skills，不把 webServer 当必需依赖', () => {
  assert.deepEqual([...inject], ['skills'])
})

test('apply 经动态注入获取 webServer，不直读 ctx.webServer', () => {
  const declared = []

  const ctx = {
    effect() {
      return () => {}
    },
    inject(names, callback) {
      declared.push([...names])
      assert.equal(typeof callback, 'function')
    },
  }

  // 复刻 Cordis 严格代理：未在 inject 里声明的服务，属性读取必须抛错
  Object.defineProperty(ctx, 'webServer', {
    get() {
      throw new Error('cannot get property "webServer" without inject')
    },
  })

  assert.doesNotThrow(() => apply(ctx, { managementOnly: true }))
  assert.equal(declared.length, 1)
  assert.deepEqual(declared[0], ['skills', 'webServer'])
})
