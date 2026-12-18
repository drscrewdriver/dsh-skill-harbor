import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import {
  BUNDLED_ZH_COPY,
  bundledCopyKey,
  descriptionDigest,
  withBundledZhCopy,
} from '../src/market/copy-zh.js'
import { DEFAULT_SOURCES } from '../src/market/defaults.js'
import { filterEntries, normalizeEntries } from '../src/market/catalog.js'
import { makeSource } from '../src/market/source.js'
import { saveSource } from '../src/market/store.js'
import { writeCatalogCache } from '../src/market/catalog-cache.js'
import { createMarketHandlers } from '../src/routes/market.js'

const PR_KEY = 'mattpocock/skills/pr'
const PR_EN = 'Use when writing a PR body.'
const PR_ZH = '撰写 PR 描述正文时使用。'
const SHA = 'a'.repeat(40)

function entry(overrides = {}) {
  return { sourceLabel: 'mattpocock/skills', name: 'pr', displayName: 'pr', description: PR_EN, ...overrides }
}

function req(url) {
  return { url, method: 'GET', headers: {}, socket: { remoteAddress: '127.0.0.1' } }
}
async function call(handler, url) {
  const res = { statusCode: 0, headers: {}, payload: null, setHeader(k, v) { this.headers[k] = v }, end(body) { this.payload = body } }
  await handler(req(url), res)
  return { status: res.statusCode, body: JSON.parse(res.payload ?? 'null') }
}

test('内置中文表覆盖五个内置源，每条都有 16 位描述指纹与非空译文', () => {
  const keys = Object.keys(BUNDLED_ZH_COPY)
  assert.ok(keys.length >= 120, 'five built-in sources should be covered')
  const labels = new Set(keys.map(key => key.split('/').slice(0, 2).join('/')))
  for (const source of DEFAULT_SOURCES) assert.ok(labels.has(`${source.owner}/${source.repo}`))
  for (const [key, [digest, text]] of Object.entries(BUNDLED_ZH_COPY)) {
    assert.match(key, /^[^/]+\/[^/]+\/[^/]+$/)
    assert.match(digest, /^[0-9a-f]{16}$/)
    assert.equal(typeof text, 'string')
    assert.ok(text.trim().length > 0)
    assert.ok(text.length <= 4000)
  }
  assert.equal(BUNDLED_ZH_COPY[PR_KEY][0], descriptionDigest(PR_EN))
  assert.equal(BUNDLED_ZH_COPY[PR_KEY][1], PR_ZH)
})

test('匹配的描述附加 i18n.zh.description，顶层英文原文不变且不改输入', () => {
  const input = entry()
  const [out] = withBundledZhCopy([input])
  assert.equal(bundledCopyKey(out), PR_KEY)
  assert.equal(out.description, PR_EN)
  assert.equal(out.i18n.zh.description, PR_ZH)
  assert.equal(input.i18n, undefined)
  assert.equal(withBundledZhCopy([out])[0], out, 'second pass must be a no-op')
})

test('上游改写描述后指纹不匹配，回退英文原文，不显示过期译文', () => {
  const [out] = withBundledZhCopy([entry({ description: 'Use when reviewing a PR body.' })])
  assert.equal(out.description, 'Use when reviewing a PR body.')
  assert.equal(out.i18n, undefined)
})

test('上游 manifest 自带的 i18n.zh 优先于内置译文', () => {
  const upstream = entry({ i18n: { zh: { description: '上游译文' } } })
  const [out] = withBundledZhCopy([upstream])
  assert.equal(out.i18n.zh.description, '上游译文')
})

test('normalizeEntries 构建新目录时同样附加内置中文说明', () => {
  const source = makeSource({ owner: 'mattpocock', repo: 'skills', ref: 'main', commitSha: SHA })
  const listed = [{ name: 'pr', displayName: 'pr', description: PR_EN, pathInRepo: 'skills/pr' }]
  const bodies = { 'skills/pr': { content: '---\nname: pr\ndescription: x\n---\nbody', bytes: 1, sha256: 'b'.repeat(64) } }
  const [out] = normalizeEntries(source, listed, bodies)
  assert.equal(out.description, PR_EN)
  assert.equal(out.i18n.zh.description, PR_ZH)
})

test('filterEntries 可按中文译文命中，未本地化的原条目不会误命中', () => {
  const [localized] = withBundledZhCopy([entry()])
  assert.equal(filterEntries([localized], '描述正文').length, 1)
  assert.equal(filterEntries([localized], 'PR body').length, 1)
  assert.equal(filterEntries([entry()], '描述正文').length, 0)
})

test('旧缓存（无 i18n）在 /market/catalog 响应中补上中文说明，并可按中文检索', async () => {
  const config = { dshHome: mkdtempSync(join(tmpdir(), 'harbor-mkt-copy-')) }
  const source = makeSource({ owner: 'mattpocock', repo: 'skills', ref: 'main', commitSha: SHA })
  saveSource(config, source)
  const cached = {
    sourceId: source.id, sourceLabel: 'mattpocock/skills', name: 'pr', displayName: 'pr', description: PR_EN,
    commitSha: SHA, ref: 'main', pathInRepo: 'skills/pr', files: 1, bytes: 1, auditVerdict: 'ok', findings: [],
    sha256: null, installed: null, nameValid: true,
  }
  writeCatalogCache(config, source, { via: 'tree', fetchedAt: Date.now(), entries: [cached] })
  const handlers = createMarketHandlers({ config, logger: { warn() {} }, fetchImpl: null })

  const zh = await call(handlers.catalog, '/market/catalog?q=' + encodeURIComponent('描述正文'))
  assert.equal(zh.status, 200)
  assert.equal(zh.body.entries.length, 1)
  assert.equal(zh.body.entries[0].description, PR_EN, 'top-level original stays English')
  assert.equal(zh.body.entries[0].i18n.zh.description, PR_ZH)
  const en = await call(handlers.catalog, '/market/catalog?q=' + encodeURIComponent('PR body'))
  assert.equal(en.body.entries.length, 1)
  assert.equal(en.body.entries[0].i18n.zh.description, PR_ZH)
})
