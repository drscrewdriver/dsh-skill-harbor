import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { fetchText } from '../src/market/fetch.js'
import { createMarketHandlers } from '../src/routes/market.js'
import { makeSource } from '../src/market/source.js'
import { saveSource } from '../src/market/store.js'
import { writeCatalogCache } from '../src/market/catalog-cache.js'
import { detectLang } from '../src/client/lang.js'

const SHA = 'a'.repeat(40)
const SKILL_BODY = '---\nname: foo\ndescription: 做个 foo\n---\n\n用法定位\n'
const manifest = { skills: [{ name: 'foo', path: 'skills/foo' }] }

function owned(body) {
  const bytes = Buffer.from(body, 'utf8')
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
}
function okResponse(body, url) {
  return { ok: true, status: 200, url, headers: { get: () => String(Buffer.byteLength(String(body), 'utf8')) }, arrayBuffer: async () => owned(String(body)) }
}
function req(url) {
  return { url, method: 'GET', headers: {}, socket: { remoteAddress: '127.0.0.1' } }
}
async function call(handler, url) {
  const res = { statusCode: 0, headers: {}, payload: null, setHeader(k, v) { this.headers[k] = v }, end(body) { this.payload = body } }
  await handler(req(url), res)
  return { status: res.statusCode, body: JSON.parse(res.payload ?? 'null') }
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

test('fetchText 对瞬时 fetch 失败重试一次后成功，结果不降解', async () => {
  let calls = 0
  const fetchImpl = async (url) => {
    calls += 1
    if (calls === 1) throw new TypeError('fetch failed')
    return okResponse('hello', url)
  }
  const out = await fetchText('https://raw.githubusercontent.com/acme/skills/aaaa/skills/foo/SKILL.md', fetchImpl)
  assert.equal(out.ok, true)
  assert.equal(out.value, 'hello')
  assert.equal(calls, 2, '瞬时失败必须重试，成功后停止重试')
})

test('fetchText 对 404 不重试：终态失败不烧配额', async () => {
  let calls = 0
  const fetchImpl = async (url) => {
    calls += 1
    return { ok: false, status: 404, url, headers: { get: () => null }, arrayBuffer: async () => owned('') }
  }
  const out = await fetchText('https://raw.githubusercontent.com/acme/skills/aaaa/skills/foo/SKILL.md', fetchImpl)
  assert.equal(out.ok, false)
  assert.equal(out.reason, 'not-found')
  assert.equal(calls, 1)
})

test('含 pending 条目的缓存命中后自动后台重扫，下一次拉取补齐说明与审计', async () => {
  const config = { dshHome: mkdtempSync(join(tmpdir(), 'harbor-mkt-revalidate-')) }
  const source = makeSource({ owner: 'acme', repo: 'skills', ref: 'main', commitSha: SHA })
  saveSource(config, source)
  const stale = {
    sourceId: source.id, sourceLabel: 'acme/skills', name: 'foo', displayName: 'foo', description: '',
    commitSha: SHA, ref: 'main', pathInRepo: 'skills/foo', files: 1, bytes: 1,
    auditVerdict: 'unknown', findings: [], sha256: null, installed: null, nameValid: true, pending: true, pendingReason: 'timeout',
  }
  writeCatalogCache(config, source, { via: 'tree', fetchedAt: Date.now(), entries: [stale] })
  const calls = []
  const fetchImpl = async (url) => {
    calls.push(url)
    if (url.includes('/acme/skills/') && !url.includes('raw.githubusercontent.com')) {
      if (url.includes('/git/trees/')) return okResponse(JSON.stringify({ tree: [{ type: 'blob', path: 'skills/foo/SKILL.md', size: SKILL_BODY.length }] }), url)
    }
    if (url.includes('.dsh/skills.json')) return okResponse(JSON.stringify(manifest), url)
    if (url.includes('/acme/skills/') && url.includes('skills/foo/SKILL.md')) return okResponse(SKILL_BODY, url)
    return { ok: false, status: 404, url, headers: { get: () => null }, arrayBuffer: async () => owned('') }
  }
  const handlers = createMarketHandlers({ config, logger: { warn() {} }, fetchImpl, firstScreenWaitMs: 2000 })
  const first = await call(handlers.catalog, '/market/catalog')
  assert.equal(first.status, 200)
  assert.equal(first.body.warming, true, '命中旧缓存时先告诉客户端后台正在补扫')
  assert.equal(first.body.entries[0].pending, true, '先如实回旧缓存，不假装已补齐')

  let last = first
  for (let i = 0; i < 100; i += 1) {
    await sleep(20)
    last = await call(handlers.catalog, '/market/catalog')
    if (last.body.warming === false) break
  }
  assert.equal(last.body.warming, false)
  assert.equal(last.body.entries[0].pending, undefined)
  assert.equal(last.body.entries[0].auditVerdict, 'ok')
  assert.match(last.body.entries[0].description, /foo/)
  assert.ok(calls.some(u => u.includes('skills/foo/SKILL.md')), '后台确实重抓了缺失正文')
  assert.ok(calls.some(u => u.includes('.dsh/skills.json') || u.includes('git/trees')), '重新列举源清单')
})

test('detectLang 优先宿主 <html lang>，切换后跟随而不是卡在 navigator.language', () => {
  const prevDoc = globalThis.document
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  try {
    globalThis.document = { documentElement: { lang: 'en-US' } }
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'zh-CN' }, configurable: true })
    assert.equal(detectLang(), 'en')
    globalThis.document.documentElement.lang = 'zh-CN'
    assert.equal(detectLang(), 'zh')
    globalThis.document.documentElement.lang = 'ja-JP'
    assert.equal(detectLang(), 'ja')
  } finally {
    if (prevDoc === undefined) delete globalThis.document
    else globalThis.document = prevDoc
    if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav)
    else delete globalThis.navigator
  }
})

import { buildSourceCatalog } from '../src/market/catalog.js'
import { mirrorUrl } from '../src/market/fetch.js'

test('raw.githubusercontent 不可达时，SKILL.md 经固定 commit 的 jsDelivr 镜像补齐说明与审计', async () => {
  const source = makeSource({ owner: 'acme', repo: 'skills', ref: 'main', commitSha: SHA })
  const calls = []
  const fetchImpl = async (url) => {
    calls.push(url)
    if (url.startsWith('https://raw.githubusercontent.com/')) throw new TypeError('fetch failed')
    if (url.startsWith('https://cdn.jsdelivr.net/gh/')) {
      if (url.endsWith('/skills/foo/SKILL.md')) return okResponse(SKILL_BODY, url)
      return { ok: false, status: 404, url, headers: { get: () => null }, arrayBuffer: async () => owned('') }
    }
    if (url.startsWith('https://api.github.com/') && url.includes('/git/trees/')) {
      return okResponse(JSON.stringify({ tree: [{ type: 'blob', path: 'skills/foo/SKILL.md', size: SKILL_BODY.length }] }), url)
    }
    return { ok: false, status: 404, url, headers: { get: () => null }, arrayBuffer: async () => owned('') }
  }
  const built = await buildSourceCatalog(source, { fetchImpl, limits: { resolveConcurrency: 1 } })
  assert.equal(built.ok, true)
  assert.equal(built.entries.length, 1)
  assert.equal(built.entries[0].pending, undefined)
  assert.equal(built.entries[0].auditVerdict, 'ok')
  assert.match(built.entries[0].description, /foo/)
  const mirror = mirrorUrl({ owner: 'acme', repo: 'skills', sha: SHA, path: 'skills/foo/SKILL.md' })
  assert.ok(mirror.includes(`@${SHA}/`), '镜像 URL 必须钉死 commit SHA')
  assert.ok(calls.includes(mirror), 'raw 失败后确实走了 jsDelivr 镜像')
})
