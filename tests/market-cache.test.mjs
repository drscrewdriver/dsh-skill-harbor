import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, existsSync, readdirSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import {
  catalogCacheFile,
  readCatalogCache,
  writeCatalogCache,
  invalidateCatalogCache,
  pruneCatalogCaches,
  CATALOG_TTL_MS,
} from '../src/market/catalog-cache.js'

const SHA = 'c'.repeat(40)
const ID = 'ab12cd34ef56ab78'
const SOURCE = { id: ID, owner: 'acme', repo: 'skills', ref: 'main', commitSha: SHA }

function home() {
  return { dshHome: mkdtempSync(join(tmpdir(), 'harbor-mkt-cache-')) }
}

function entry(over = {}) {
  return {
    name: 'foo',
    sourceId: ID,
    sourceLabel: 'acme/skills',
    commitSha: SHA,
    auditVerdict: 'ok',
    ...over,
  }
}

test('catalogCacheFile: 非 16 位十六进制的 id 一律拒绝（挡路径穿越）', () => {
  const config = home()
  assert.throws(() => catalogCacheFile(config, '../../evil'), /invalid-source-id/)
  assert.throws(() => catalogCacheFile(config, 'ZZZZZZZZZZZZZZZZ'), /invalid-source-id/)
  assert.ok(catalogCacheFile(config, ID).endsWith(`catalog-${ID}.json`))
})

test('写后读命中：cacheAgeMs 按 now 算，零网络即可复用', () => {
  const config = home()
  const written = writeCatalogCache(config, SOURCE, { entries: [entry()], via: 'manifest', fetchedAt: 1000 }, { now: 1000 })
  assert.equal(written.ok, true)

  const got = readCatalogCache(config, SOURCE, { now: 1000 + 60_000 })
  assert.equal(got.hit, true)
  assert.equal(got.cacheAgeMs, 60_000)
  assert.equal(got.entries.length, 1)
  assert.equal(got.via, 'manifest')
  assert.equal(got.rejected.length, 0)
})

test('TTL：超过 24h 判 expired 并保留 stale 条目（不删盘）', () => {
  const config = home()
  writeCatalogCache(config, SOURCE, { entries: [entry()], fetchedAt: 0 }, { now: 0 })
  const fresh = readCatalogCache(config, SOURCE, { now: CATALOG_TTL_MS })
  assert.equal(fresh.hit, true, '恰好等于 TTL 仍算新')

  const stale = readCatalogCache(config, SOURCE, { now: CATALOG_TTL_MS + 1 })
  assert.equal(stale.hit, false)
  assert.equal(stale.reason, 'expired')
  assert.equal(stale.entries.length, 1, '过期条目要留给调用方作降级展示')
  assert.ok(existsSync(catalogCacheFile(config, ID)), '过期不删盘')
})

test('源被篡改：sha 不一致 → 整份缓存判 miss（不是部分采信）', () => {
  const config = home()
  writeCatalogCache(config, SOURCE, { entries: [entry()], fetchedAt: 10 }, { now: 10 })
  const file = catalogCacheFile(config, ID)
  const payload = JSON.parse(readFileSync(file, 'utf8'))
  payload.commitSha = 'f'.repeat(40)
  writeFileSync(file, JSON.stringify(payload), 'utf8')

  const got = readCatalogCache(config, SOURCE, { now: 20 })
  assert.equal(got.hit, false)
  assert.equal(got.reason, 'sha-mismatch')
})

test('条目级校验：别的源的条目 / 缺名字 → 丢弃并回报 rejected', () => {
  const config = home()
  writeCatalogCache(config, SOURCE, { entries: [entry(), entry({ name: 'x', sourceId: 'ff' }), entry({ name: '' })], fetchedAt: 1 })
  const got = readCatalogCache(config, SOURCE, { now: 2 })
  assert.equal(got.entries.length, 1)
  assert.deepEqual(got.rejected.map(r => r.reason), ['source-mismatch', 'missing-name'])
})

test('全部条目被拒 → hit:false / all-rejected（不把空表当有效缓存）', () => {
  const config = home()
  writeCatalogCache(config, SOURCE, { entries: [entry({ sourceId: 'ff' })], fetchedAt: 1 })
  const got = readCatalogCache(config, SOURCE, { now: 2 })
  assert.equal(got.hit, false)
  assert.equal(got.reason, 'all-rejected')
})

test('缓存文件损坏（非 JSON）→ unreadable，不抛给路由', () => {
  const config = home()
  mkdirSync(join(config.dshHome, 'skill-harbor', 'market'), { recursive: true })
  writeFileSync(catalogCacheFile(config, ID), '{ nope', 'utf8')
  const got = readCatalogCache(config, SOURCE)
  assert.equal(got.hit, false)
  assert.equal(got.reason, 'unreadable')
})

test('缺文件 → missing；invalidate 后再读即 miss', () => {
  const config = home()
  assert.equal(readCatalogCache(config, SOURCE).reason, 'missing')
  writeCatalogCache(config, SOURCE, { entries: [entry()], fetchedAt: 1 })
  assert.equal(invalidateCatalogCache(config, ID).ok, true)
  assert.equal(readCatalogCache(config, SOURCE).reason, 'missing')
  assert.equal(invalidateCatalogCache(config, 'bad-id').reason, 'invalid-source-id')
})

test('pruneCatalogCaches：只删已登记源之外的孤儿文件，非目录名不误删', () => {
  const config = home()
  const dir = join(config.dshHome, 'skill-harbor', 'market')
  mkdirSync(dir, { recursive: true })
  writeCatalogCache(config, SOURCE, { entries: [entry()], fetchedAt: 1 })
  const orphanId = 'ff'.repeat(8)
  writeFileSync(join(dir, `catalog-${orphanId}.json`), '{}', 'utf8')
  writeFileSync(join(dir, 'installs.json'), '[]', 'utf8')

  const out = pruneCatalogCaches(config, [ID])
  assert.deepEqual(out.removed, [orphanId])
  assert.deepEqual(readdirSync(dir).sort(), [`catalog-${ID}.json`, 'installs.json'])
})
