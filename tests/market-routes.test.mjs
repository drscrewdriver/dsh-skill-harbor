import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { createMarketHandlers } from '../src/routes/market.js'
import { makeSource } from '../src/market/source.js'
import { saveSource, writeSources, sourcesFile } from '../src/market/store.js'

const SHA = 'd'.repeat(40)
const SKILL_BODY = '---\nname: foo\ndescription: 做个 foo\n---\n\n用法定位\n'

function harness(routes = {}, opts = {}) {
  const config = { dshHome: mkdtempSync(join(tmpdir(), 'harbor-mkt-route-')) }
  const calls = []
  const fetchImpl = async (url) => {
    calls.push(url)
    for (const [key, value] of Object.entries(routes)) {
      if (url.includes(key)) {
        const body = typeof value === 'string' ? value : JSON.stringify(value)
        return {
          ok: true,
          status: 200,
          url,
          headers: { get: () => String(Buffer.byteLength(body, 'utf8')) },
          arrayBuffer: async () => owned(body),
        }
      }
    }
    return { ok: false, status: 404, url, headers: { get: () => null }, arrayBuffer: async () => new ArrayBuffer(0) }
  }
  const handlers = createMarketHandlers({ config, logger: { warn() {} }, fetchImpl, ...opts })
  return { config, calls, handlers }
}

function req(url) {
  return { url, method: 'GET', headers: {}, socket: { remoteAddress: '127.0.0.1' } }
}

/** Buffer.from 可能拿连接池的 ArrayBuffer，必须拷成自有的。 */
function owned(body) {
  const bytes = Buffer.from(body, 'utf8')
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
}

async function call(handler, url) {
  const res = { statusCode: 0, headers: {}, payload: null, setHeader(k, v) { this.headers[k] = v }, end(body) { this.payload = body } }
  await handler(req(url), res)
  return { status: res.statusCode, body: JSON.parse(res.payload ?? 'null') }
}

const manifest = { skills: [{ name: 'foo', path: 'skills/foo', description: '做个 foo' }] }

// ------------------------------------------------------------ catalog
test('没有登记源：200 空表（不是 404，面板据此显示空态）', async () => {
  const { handlers } = harness()
  const out = await call(handlers.catalog, '/market/catalog')
  assert.equal(out.status, 200)
  assert.deepEqual(out.body.entries, [])
  assert.deepEqual(out.body.sources, [])
})

test('首次抓取落缓存，第二次命中缓存且零网络', async () => {
  const h = harness({ '.dsh/skills.json': manifest, 'skills/foo/SKILL.md': SKILL_BODY })
  saveSource(h.config, makeSource({ owner: 'acme', repo: 'skills', ref: 'main', commitSha: SHA }))

  const first = await call(h.handlers.catalog, '/market/catalog')
  assert.equal(first.status, 200)
  assert.equal(first.body.entries.length, 1)
  assert.equal(first.body.entries[0].auditVerdict, 'ok')
  assert.equal(first.body.entries[0].nameValid, true)
  assert.equal(first.body.sources[0].hit, false)
  const fetchesAfterFirst = h.calls.length
  assert.ok(fetchesAfterFirst > 0)

  const second = await call(h.handlers.catalog, '/market/catalog')
  assert.equal(second.body.sources[0].hit, true)
  assert.ok(Number.isFinite(second.body.sources[0].cacheAgeMs))
  assert.equal(h.calls.length, fetchesAfterFirst, '缓存命中不得再发一个请求')
  assert.equal(second.body.entries.length, 1)
})

test('refresh=1 必然重拉；q 过滤在聚合之后生效', async () => {
  const h = harness({ '.dsh/skills.json': manifest, 'skills/foo/SKILL.md': SKILL_BODY })
  saveSource(h.config, makeSource({ owner: 'acme', repo: 'skills', ref: 'main', commitSha: SHA }))
  await call(h.handlers.catalog, '/market/catalog')
  const before = h.calls.length

  const refreshed = await call(h.handlers.catalog, '/market/catalog?refresh=1')
  assert.equal(refreshed.body.refreshed, true)
  assert.ok(h.calls.length > before, '显式刷新必须真的重新抓')

  const hit = await call(h.handlers.catalog, '/market/catalog?q=foo')
  assert.equal(hit.body.entries.length, 1)
  const miss = await call(h.handlers.catalog, '/market/catalog?q=%E4%B8%8D%E5%AD%98%E5%9C%A8')
  assert.equal(miss.body.entries.length, 0)
  assert.equal(miss.body.total, 0)
})

test('?source 指到没登记的 id → 404 且带 reason，不返回半张表', async () => {
  const h = harness({ '.dsh/skills.json': manifest })
  const out = await call(h.handlers.catalog, `/market/catalog?source=${'ff'.repeat(8)}`)
  assert.equal(out.status, 404)
  assert.equal(out.body.error, 'source-not-found')
})

test('源被篡改（id 与内容不符）→ 整条丢弃并在 rejected 里可见', async () => {
  const h = harness({ '.dsh/skills.json': manifest, 'skills/foo/SKILL.md': SKILL_BODY })
  const good = makeSource({ owner: 'acme', repo: 'skills', ref: 'main', commitSha: SHA })
  writeSources(h.config, [good, { ...good, commitSha: 'e'.repeat(40) }])
  assert.ok(existsSync(sourcesFile(h.config)))

  const out = await call(h.handlers.catalog, '/market/catalog')
  assert.equal(out.body.sources.length, 1, '篡改条目不进列表')
  assert.ok(out.body.rejected.some(x => x.reason === 'id-mismatch'), 'rejected 必须回报')
})

test('抓取失败的源不阻断整张表：该源带 error，其余照常出', async () => {
  const config = { dshHome: mkdtempSync(join(tmpdir(), 'harbor-mkt-route2-')) }
  const a = makeSource({ owner: 'acme', repo: 'good', ref: 'main', commitSha: SHA })
  const b = makeSource({ owner: 'acme', repo: 'broken', ref: 'main', commitSha: SHA })
  writeSources(config, [a, b])
  const calls = []
  const fetchImpl = async (url) => {
    calls.push(url)
    if (url.includes('/acme/broken/')) return { ok: false, status: 403, url, headers: { get: () => null }, arrayBuffer: async () => new ArrayBuffer(0) }
    const body = url.includes('skills.json') ? JSON.stringify(manifest) : SKILL_BODY
    return { ok: true, status: 200, url, headers: { get: () => null }, arrayBuffer: async () => owned(body) }
  }
  const handlers = createMarketHandlers({ config, logger: { warn() {} }, fetchImpl })
  const out = await call(handlers.catalog, '/market/catalog')
  assert.equal(out.status, 200)
  const broken = out.body.sources.find(s => s.label === 'acme/broken')
  assert.equal(broken.error, 'http-403')
  assert.equal(out.body.entries.length, 1, '好源的条目照样出')
  assert.ok(out.body.rejected.some(x => x.scope === 'fetch' && x.reason === 'http-403'))
})

// ------------------------------------------------------------ item
test('item：返回正文与审计，与 auditSkillText 同口径', async () => {
  const h = harness({ '.dsh/skills.json': manifest, 'skills/foo/SKILL.md': SKILL_BODY })
  const source = makeSource({ owner: 'acme', repo: 'skills', ref: 'main', commitSha: SHA })
  saveSource(h.config, source)
  await call(h.handlers.catalog, '/market/catalog')

  const out = await call(h.handlers.item, `/market/item?sourceId=${source.id}&name=FOO`)
  assert.equal(out.status, 200)
  assert.equal(out.body.content, SKILL_BODY)
  assert.equal(out.body.audit.verdict, 'ok')
  assert.equal(out.body.entry.auditVerdict, 'ok')
  assert.equal(out.body.entry.pending, false)
  assert.match(out.body.entry.sha256, /^[0-9a-f]{64}$/)
})

test('item：缺参 400 / 未知源 404 / 未知条目 404（都带 reason）', async () => {
  const h = harness({ '.dsh/skills.json': manifest, 'skills/foo/SKILL.md': SKILL_BODY })
  const source = makeSource({ owner: 'acme', repo: 'skills', ref: 'main', commitSha: SHA })
  saveSource(h.config, source)

  assert.equal((await call(h.handlers.item, '/market/item')).status, 400)
  const noSource = await call(h.handlers.item, '/market/item?sourceId=abababababababab&name=foo')
  assert.equal(noSource.status, 404)
  assert.equal(noSource.body.error, 'source-not-found')
  const noEntry = await call(h.handlers.item, `/market/item?sourceId=${source.id}&name=nope`)
  assert.equal(noEntry.status, 404)
  assert.equal(noEntry.body.error, 'entry-not-found')
})

test('item：缓存缺失时回落列目录，不要求先跑过 catalog', async () => {
  const h = harness({ '.dsh/skills.json': manifest, 'skills/foo/SKILL.md': SKILL_BODY })
  const source = makeSource({ owner: 'acme', repo: 'skills', ref: 'main', commitSha: SHA })
  saveSource(h.config, source)
  const out = await call(h.handlers.item, `/market/item?sourceId=${source.id}&name=foo`)
  assert.equal(out.status, 200)
  assert.equal(out.body.entry.name, 'foo')
})

test('路由是只读的：跑完 catalog 不动 sources.json', async () => {
  const h = harness({ '.dsh/skills.json': manifest, 'skills/foo/SKILL.md': SKILL_BODY })
  saveSource(h.config, makeSource({ owner: 'acme', repo: 'skills', ref: 'main', commitSha: SHA }))
  const before = readFileSync(sourcesFile(h.config), 'utf8')
  await call(h.handlers.catalog, '/market/catalog')
  await call(h.handlers.catalog, '/market/catalog')
  assert.equal(readFileSync(sourcesFile(h.config), 'utf8'), before)
})
