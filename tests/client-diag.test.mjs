/**
 * client 侧诊断通道（src/client/diag.js）。
 *
 * 「设置卡不出现」这类故障只发生在浏览器里，宿主只在崩溃时收 renderer console，
 * 所以 report() 是 client 半唯一的自证通道。它必须：写到正确的端点 + 带 CSRF 头
 * + 把 boot 图（entries/selfInject）如实带出去；任何失败都不许外溢。
 *
 * 回退守护：删掉 CSRF 头、删掉 boot 探针、或把 catch 去掉，本文件都会红。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { report } from '../src/client/diag.js'

/** 造一个最小浏览器侧全局，返回抓到的 fetch 调用。 */
function withBrowser({ boot = undefined, baseURI = 'http://127.0.0.1:9584/' } = {}) {
  const calls = []
  const saved = { document: globalThis.document, window: globalThis.window, fetch: globalThis.fetch }
  globalThis.document = { baseURI }
  globalThis.window = boot === undefined ? {} : { __DSH_BOOT__: boot }
  globalThis.fetch = (url, init) => {
    calls.push({ url, init })
    return Promise.resolve({ ok: true })
  }
  return {
    calls,
    restore() {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) Reflect.deleteProperty(globalThis, key)
        else globalThis[key] = value
      }
    },
  }
}

// ── A：端点 / CSRF 头 / boot 探针三件套 ────────────────────────────
test('client diag: POST 到 dsh-skill-harbor/api/diag，带 x-dsh-skill-harbor 头与 boot 探针', () => {
  const browser = withBrowser({
    boot: {
      rev: 'abc',
      entries: [
        { id: 'other', inject: null },
        { id: 'dsh-skill-harbor', inject: { slot: 'settings' } },
      ],
    },
  })
  try {
    report('slots', { hasSlots: true, inject: { ok: true }, error: 'boom' })
  } finally {
    browser.restore()
  }

  assert.equal(browser.calls.length, 1, '必须恰好发一次')
  const [{ url, init }] = browser.calls
  assert.equal(url, 'http://127.0.0.1:9584/dsh-skill-harbor/api/diag')
  assert.equal(init.method, 'POST')
  // 写方法必须带自定义头（与 host 侧 CSRF 闸对齐），否则 host 会 403。
  assert.equal(init.headers['x-dsh-skill-harbor'], '1')
  assert.equal(init.headers['content-type'], 'application/json')

  const body = JSON.parse(init.body)
  assert.equal(body.stage, 'slots')
  assert.equal(body.hasSlots, true)
  assert.deepEqual(body.inject, { ok: true })
  assert.equal(body.error, 'boom')
  // boot 图是 {rev, release, entries, batches}，不是 modules/plugins：如实读 entries。
  assert.equal(body.boot.entryCount, 2)
  assert.equal(body.boot.hasSelf, true)
  assert.deepEqual(body.boot.selfInject, { slot: 'settings' })
  assert.deepEqual(body.boot.keys.sort(), ['entries', 'rev'])
})

// ── B：没有 boot 图时如实上报 null，不抛 ──────────────────────────
test('client diag: 无 __DSH_BOOT__ 时 boot=null 仍然上报，且不抛', () => {
  const browser = withBrowser({})
  try {
    report('panel', { hasSlots: false })
  } finally {
    browser.restore()
  }
  assert.equal(browser.calls.length, 1)
  const body = JSON.parse(browser.calls[0].init.body)
  assert.equal(body.boot, null)
  assert.equal(body.hasSlots, false)
})

// ── C：诊断失败绝不影响主功能 ─────────────────────────────────────
test('client diag: fetch 拒绝 / document 抛错都被吞掉，report 不抛', async () => {
  const browser = withBrowser({ boot: { entries: [] } })
  globalThis.fetch = () => Promise.reject(new Error('offline'))
  try {
    assert.doesNotThrow(() => report('slots', { hasSlots: true }))
    assert.equal(browser.calls.length, 0)
  } finally {
    browser.restore()
  }

  // baseURI 非法 → new URL 抛，report 仍然不抛（诊断不能反噬主功能）。
  const broken = withBrowser({ boot: {} })
  globalThis.document = { baseURI: 'not a url' }
  try {
    assert.doesNotThrow(() => report('mount', {}))
    assert.equal(broken.calls.length, 0, 'URL 都算不出来时连 fetch 都不该发')
  } finally {
    broken.restore()
  }
})
