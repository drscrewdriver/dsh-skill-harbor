/**
 * 内置市场源（0.9.0-rc.5）+ 首屏联网预算 + 抓取并发。
 *
 * 钉住的四条行为：
 * 1. 内置表每条都必须是「能被自己的校验器接受」的钉死源（40 位 sha、id 自算自洽）；
 * 2. 种源只在 `sources.json` 不存在时发生，且**只发生一次**（用户删掉的内置不复活）；
 * 3. 首屏最多为 2 个未缓存源联网，其余标 `deferred`；选定单源与 `refresh=1` 不受预算限制；
 * 4. 源内并发抓取与串行**产物逐字节等价**（并发只许改到达顺序，不许改目录顺序）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import {
  DEFAULT_SOURCES, DEFAULTS_VERSION, defaultSources, defaultSourceIds,
  seedDefaultSources, sourceRank,
} from '../src/market/defaults.js'
import { makeSource, loadSource } from '../src/market/source.js'
import { readSources, writeSources, saveSource, sourcesFile } from '../src/market/store.js'
import { buildSourceCatalog, CATALOG_LIMITS } from '../src/market/catalog.js'
import { createMarketHandlers } from '../src/routes/market.js'

const SHA = 'd'.repeat(40)

function owned(text) {
  const bytes = Buffer.from(text, 'utf8')
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
}

function tempConfig() {
  return { dshHome: mkdtempSync(join(tmpdir(), 'harbor-defaults-')) }
}

function call(handler, url, method = 'GET', body) {
  const res = { statusCode: 0, headers: {}, payload: null, setHeader(k, v) { this.headers[k] = v }, end(b) { this.payload = b } }
  return handler({ url, method, headers: {}, socket: { remoteAddress: '127.0.0.1' }, body }, res)
    .then(() => ({ status: res.statusCode, body: JSON.parse(res.payload ?? 'null') }))
}

// ---------------------------------------------------------------- 内置表形状
test('内置表：非空、owner/repo 唯一、sha 是 40 位、ref 固定，且每条自算 id 能通过自己的校验', () => {
  assert.ok(DEFAULT_SOURCES.length >= 5, '内置源少于 5 个，市场首屏太薄')
  const seen = new Set()
  for (const item of DEFAULT_SOURCES) {
    const key = `${item.owner}/${item.repo}`
    assert.ok(!seen.has(key), `重复的 ${key}`)
    seen.add(key)
    assert.match(item.commitSha, /^[0-9a-f]{40}$/, `${key} 必须钉 40 位完整 sha`)
    assert.ok(typeof item.ref === 'string' && item.ref !== '', `${key} 缺 ref`)
    assert.ok(typeof item.why === 'string' && item.why !== '', `${key} 缺入表依据`)

    const source = makeSource(item)
    const round = loadSource(JSON.parse(JSON.stringify(source)))
    assert.ok(round.ok, `${key} 的 id 与内容不自洽：${round.reason}`)
  }
  assert.equal(defaultSourceIds().size, DEFAULT_SOURCES.length, '内置 id 有碰撞')
  assert.ok(Number.isFinite(DEFAULTS_VERSION) && DEFAULTS_VERSION >= 1)
})

test('内置标记能穿过一次落盘回读（面板据此标「内置」，其余多余键照旧丢弃）', () => {
  const config = tempConfig()
  writeSources(config, defaultSources())
  const { sources, rejected } = readSources(config)
  assert.equal(rejected.length, 0)
  assert.equal(sources.length, DEFAULT_SOURCES.length)
  assert.ok(sources.every(item => item.builtin === true), 'builtin 标记落盘后丢了')
  assert.ok(sources.every(item => item.why === undefined), 'why 这类注释性字段不该进持久化形状')
})

// ---------------------------------------------------------------- 种源语义
test('种源只在没有 sources.json 时发生；已有文件一律不动（含用户删掉的内置，不复活）', () => {
  const config = tempConfig()
  assert.ok(!existsSync(sourcesFile(config)))

  const first = seedDefaultSources(config)
  assert.equal(first.seeded, true)
  assert.equal(first.added.length, DEFAULT_SOURCES.length)
  assert.equal(readSources(config).sources.length, DEFAULT_SOURCES.length)

  const bytes = readFileSync(sourcesFile(config), 'utf8')
  const second = seedDefaultSources(config)
  assert.equal(second.seeded, false)
  assert.equal(second.reason, 'sources-exists')
  assert.equal(readFileSync(sourcesFile(config), 'utf8'), bytes, '第二次调用不该改文件')

  // 用户删掉一条内置 + 一条自配：重启后既不多出来也不少回去
  // （sources.json 按 id 字典序存，所以下标切片不能用来“删 anthropics”，必须按名字筛）
  const kept = readSources(config).sources.filter(x => !(x.owner === 'anthropics' && x.repo === 'skills'))
  assert.equal(kept.length, DEFAULT_SOURCES.length - 1)
  const mine = makeSource({ owner: 'acme', repo: 'mine', ref: 'main', commitSha: SHA })
  writeSources(config, [...kept, { ...mine, builtin: true }])
  const third = seedDefaultSources(config)
  assert.equal(third.seeded, false)
  const after = readSources(config).sources
  assert.equal(after.length, kept.length + 1, '已存在的源文件被改写了')
  assert.ok(!after.some(x => x.owner === 'anthropics' && x.repo === 'skills'), '被删的内置源复活了')
})

test('selfTest：把内置表喂给真实校验器，任何一条被手改坏 id 都读不进来', () => {
  const config = tempConfig()
  const list = defaultSources()
  list[0] = { ...list[0], commitSha: 'a'.repeat(40) } // 改内容不改 id → 篡改
  writeSources(config, list)
  const { sources, rejected } = readSources(config)
  assert.equal(sources.length, DEFAULT_SOURCES.length - 1)
  assert.equal(rejected[0].reason, 'id-mismatch')
})

// ---------------------------------------------------------------- 首屏排序
test('排序权重：用户自配的源排在内置之前，内置按表内顺序', () => {
  const mine = makeSource({ owner: 'acme', repo: 'whatever', ref: 'main', commitSha: SHA })
  assert.equal(sourceRank(mine), -1)
  const first = defaultSources()[0]
  const last = defaultSources().at(-1)
  assert.equal(sourceRank(first), 0)
  assert.ok(sourceRank(last) > sourceRank(first))
})

// ---------------------------------------------------------------- 首屏联网预算
/** 三个都未缓存的自建源；fetchImpl 按 repo 名分派不同条目名，避免聚合去重掩盖结果。 */
function budgetHarness() {
  const config = { dshHome: mkdtempSync(join(tmpdir(), 'harbor-budget-')) }
  const calls = []
  const fetchImpl = async (url) => {
    calls.push(url)
    const repo = /githubusercontent\.com\/acme\/([a-z]+)\//.exec(url)?.[1] ?? '?'
    if (url.endsWith('.dsh/skills.json')) {
      return { ok: true, status: 200, url, headers: { get: () => '2' }, arrayBuffer: async () => owned(JSON.stringify({ skills: [{ name: `skill-${repo}`, path: `skills/${repo}` }] })) }
    }
    if (url.includes('/SKILL.md')) {
      const body = `---\nname: skill-${repo}\ndescription: ${repo} 的技能\n---\n\n正文\n`
      return { ok: true, status: 200, url, headers: { get: () => String(body.length) }, arrayBuffer: async () => owned(body) }
    }
    return { ok: false, status: 404, url, headers: { get: () => null }, arrayBuffer: async () => new ArrayBuffer(0) }
  }
  const sources = ['a', 'b', 'c'].map(repo => makeSource({ owner: 'acme', repo, ref: 'main', commitSha: SHA }))
  writeSources(config, sources)
  const handlers = createMarketHandlers({ config, logger: { warn() {} }, fetchImpl })
  return { config, calls, handlers, sources }
}

test('首屏：3 个未缓存源只扫 2 个，第 3 个标 deferred 且不联网', async () => {
  const { calls, handlers, sources } = budgetHarness()
  const out = await call(handlers.catalog, '/market/catalog')
  assert.equal(out.status, 200)
  assert.equal(out.body.sources.length, 3)
  const scanned = out.body.sources.filter(s => s.deferred !== true)
  assert.equal(scanned.length, 2, '首屏联网源数不等于预算')
  const deferred = out.body.sources.find(s => s.deferred === true)
  assert.ok(deferred, '没有 deferred 标记')
  assert.deepEqual(out.body.deferred, [deferred.id])
  assert.equal(out.body.firstScreenSources, 2)
  const repo = sources.find(s => s.id === deferred.id).repo
  assert.ok(!calls.some(url => url.includes(`/acme/${repo}/`)), `被押后的源 ${repo} 仍然联网了`)
  assert.ok(out.body.entries.length > 0, '已扫的两个源必须出条目')
})

test('首屏第二趟：命中缓存的源不占预算，于是第 3 个源自然被补扫', async () => {
  const { calls, handlers } = budgetHarness()
  const first = await call(handlers.catalog, '/market/catalog')
  const deferredId = first.body.deferred[0]
  assert.ok(typeof deferredId === 'string' && deferredId.length === 16)
  const before = calls.length

  const second = await call(handlers.catalog, '/market/catalog')
  assert.deepEqual(second.body.deferred, [], '缓存已热，这一趟就该把最后一个源扫掉')
  assert.ok(calls.length > before, '第二趟一个请求都没发，说明预算判定没走缓存')
  const nowScanned = second.body.sources.find(s => s.id === deferredId)
  assert.equal(nowScanned.hit, false, '刚扫的源不该报命中')
  assert.ok(nowScanned.entries > 0)
})

test('选定单源不受预算限制；refresh=1 一次扫全表', async () => {
  const h1 = budgetHarness()
  const first = await call(h1.handlers.catalog, '/market/catalog')
  const deferredId = first.body.deferred[0]
  const one = await call(h1.handlers.catalog, `/market/catalog?source=${deferredId}`)
  assert.equal(one.status, 200)
  assert.deepEqual(one.body.deferred, [])
  assert.equal(one.body.sources.length, 1)
  assert.equal(one.body.sources[0].deferred, undefined)
  assert.ok(one.body.entries.some(x => x.sourceId === deferredId), '点名的源没被扫')

  const h2 = budgetHarness()
  const all = await call(h2.handlers.catalog, '/market/catalog?refresh=1')
  assert.equal(all.body.deferred.length, 0, '显式刷新必须扫全表')
  assert.equal(all.body.sources.filter(s => s.deferred === true).length, 0)
})

test('冷源超过等待预算：先回 warming 不卡死，后台抓完下一趟直接出条目', async () => {
  const config = tempConfig()
  const source = makeSource({ owner: 'acme', repo: 'slow', ref: 'main', commitSha: SHA })
  writeSources(config, [source])
  let release
  const gate = new Promise(resolve => { release = resolve })
  const calls = []
  const answer = async (url) => {
    if (url.endsWith('.dsh/skills.json')) {
      const body = JSON.stringify({ skills: [{ name: 'slow-skill', path: 'skills/slow' }] })
      return { ok: true, status: 200, url, headers: { get: () => String(body.length) }, arrayBuffer: async () => owned(body) }
    }
    const body = '---\nname: slow-skill\ndescription: 慢源技能\n---\n\n正文\n'
    return { ok: true, status: 200, url, headers: { get: () => String(body.length) }, arrayBuffer: async () => owned(body) }
  }
  const fetchImpl = async (url) => { calls.push(url); await gate; return answer(url) }
  const handlers = createMarketHandlers({ config, logger: { warn() {} }, fetchImpl, firstScreenWaitMs: 20 })

  const started = Date.now()
  const first = await call(handlers.catalog, '/market/catalog')
  assert.equal(first.status, 200)
  assert.ok(Date.now() - started < 1000, '请求不能被慢源拖到客户端超时')
  assert.equal(first.body.warming, true, '没抓完必须明确告诉客户端还在扫')
  assert.deepEqual(first.body.deferred, [source.id])
  assert.equal(first.body.sources[0].warming, true)
  assert.equal(first.body.sources[0].deferred, true)
  assert.equal(first.body.entries.length, 0)

  release()
  let second = await call(handlers.catalog, '/market/catalog')
  if (second.body.warming === true) second = await call(handlers.catalog, '/market/catalog')
  assert.equal(second.body.warming, false, '后台构建完成后不该再报 warming')
  assert.deepEqual(second.body.deferred, [])
  assert.equal(second.body.entries.length, 1)
  assert.equal(second.body.entries[0].name, 'slow-skill')
  assert.equal(calls.filter(url => url.endsWith('.dsh/skills.json')).length, 1, '续等请求必须共用同一趟在途构建')
})

// ---------------------------------------------------------------- 抓取并发
/** manifest 源的 6 条条目；乱序完成（第 i 条延迟 (6-i)*2ms）以暴露顺序依赖。 */
function poolHarness(concurrency) {
  const names = ['one', 'two', 'three', 'four', 'five', 'six']
  const source = makeSource({ owner: 'acme', repo: 'pool', ref: 'main', commitSha: SHA })
  const fetches = []
  const fetchImpl = async (url) => {
    fetches.push(url)
    if (url.endsWith('.dsh/skills.json')) {
      const body = JSON.stringify({ skills: names.map(n => ({ name: n, path: `skills/${n}`, description: `d-${n}` })) })
      return { ok: true, status: 200, url, headers: { get: () => String(body.length) }, arrayBuffer: async () => owned(body) }
    }
    const name = /skills\/([a-z]+)\/SKILL\.md/.exec(url)?.[1] ?? '?'
    const delay = (6 - names.indexOf(name)) * 2
    await new Promise(resolve => setTimeout(resolve, delay))
    const body = `---\nname: ${name}\ndescription: d-${name}\n---\n\n${name} 正文\n`
    return { ok: true, status: 200, url, headers: { get: () => String(body.length) }, arrayBuffer: async () => owned(body) }
  }
  return { source, fetches, fetchImpl, concurrency }
}

test('源内并发抓取与串行等价：条目顺序、正文 sha、抓取次数全一致', async () => {
  const serial = await buildSourceCatalog(poolHarness(1).source, {
    fetchImpl: poolHarness(1).fetchImpl, limits: { resolveConcurrency: 1 },
  })
  const par = poolHarness(4)
  const concurrent = await buildSourceCatalog(par.source, { fetchImpl: par.fetchImpl, limits: { resolveConcurrency: 4 } })

  assert.equal(serial.ok, true)
  assert.equal(concurrent.ok, true)
  assert.equal(concurrent.entries.length, serial.entries.length)
  assert.deepEqual(
    concurrent.entries.map(x => ({ ...x, fetchedAt: 0 })),
    serial.entries.map(x => ({ ...x, fetchedAt: 0 })),
    '并发改变了条目顺序或正文归一结果',
  )
  assert.equal(concurrent.fetches, serial.fetches, '并发不该多抓或少抓')
  assert.equal(serial.fetches, 1 + 6, '一次 manifest + 六次正文')
  assert.ok(CATALOG_LIMITS.resolveConcurrency >= 2, '默认值就该是并发的')
})
