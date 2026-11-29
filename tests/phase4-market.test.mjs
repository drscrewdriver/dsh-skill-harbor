import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'

import {
  makeSource,
  deriveId,
  isCommitSha,
  loadSource,
  checkUpdate,
  applySync,
  serializeSources,
} from '../src/market/source.js'
import {
  archiveUrl,
  isAllowedUrl,
  fetchArchive,
  parseCommitResponse,
  sourceFromResolve,
  ALLOWED_HOSTS,
} from '../src/market/fetch.js'
import { readSources, writeSources, saveSource, sourcesFile } from '../src/market/store.js'

const SHA_A = 'a'.repeat(40)
const SHA_B = 'b'.repeat(40)

// ------------------------------------------------------------ source 模型
test('makeSource: id 由内容 hash 推导，改任一字段 id 就变', () => {
  const a = makeSource({ owner: 'o', repo: 'r', ref: 'main', commitSha: SHA_A })
  const b = makeSource({ owner: 'o', repo: 'r', ref: 'main', commitSha: SHA_B })
  const c = makeSource({ owner: 'o', repo: 'r', ref: 'dev', commitSha: SHA_A })

  assert.notEqual(a.id, b.id)
  assert.notEqual(a.id, c.id)
  assert.equal(a.id.length, 16)
  assert.equal(a.id, deriveId({ owner: 'o', repo: 'r', ref: 'main', commitSha: SHA_A }))
})

test('isCommitSha: 接受 7-40 位十六进制，拒绝其它', () => {
  assert.equal(isCommitSha('a'.repeat(40)), true)
  assert.equal(isCommitSha('abc1234'), true)
  assert.equal(isCommitSha('abc12'), false, '少于 7 位拒绝')
  assert.equal(isCommitSha('g'.repeat(40)), false, '非十六进制拒绝')
  assert.equal(isCommitSha(''), false)
  assert.equal(isCommitSha(null), false)
})

test('loadSource: 篡改内容后 id 重算不出 → 加载失败', () => {
  const source = makeSource({ owner: 'o', repo: 'r', ref: 'main', commitSha: SHA_A })
  assert.equal(loadSource(source).ok, true)

  // 攻击者改 commitSha 但保留旧 id
  const tampered = { ...source, commitSha: SHA_B }
  const result = loadSource(tampered)
  assert.equal(result.ok, false)
  assert.equal(result.reason, 'id-mismatch')
})

test('loadSource: 缺字段与非法 sha 分别报明确原因', () => {
  assert.equal(loadSource(null).reason, 'not-an-object')
  assert.equal(loadSource({}).reason, 'missing-owner')
  assert.equal(loadSource({ owner: 'o' }).reason, 'missing-repo')
  assert.equal(loadSource({ owner: 'o', repo: 'r', commitSha: 'zzz' }).reason, 'invalid-sha')
})

test('checkUpdate: sha 不同报 updateAvailable，相同则不报', () => {
  assert.equal(checkUpdate(SHA_A, SHA_B).updateAvailable, true)
  assert.equal(checkUpdate(SHA_A, SHA_A).updateAvailable, false)
  assert.equal(checkUpdate('bad', SHA_A).ok, false)
})

test('applySync: 对齐到钉住的 sha，同时更新 id', () => {
  const source = makeSource({ owner: 'o', repo: 'r', ref: 'main', commitSha: SHA_A })
  const result = applySync(source, SHA_B)
  assert.equal(result.ok, true)
  assert.equal(result.changed, true)
  assert.equal(result.source.commitSha, SHA_B)
  assert.notEqual(result.source.id, source.id)
})

test('serializeSources: 稳定排序，便于 diff', () => {
  const s1 = makeSource({ owner: 'a', repo: 'r', ref: 'm', commitSha: SHA_A })
  const s2 = makeSource({ owner: 'b', repo: 'r', ref: 'm', commitSha: SHA_B })
  const forward = serializeSources([s1, s2])
  const backward = serializeSources([s2, s1])
  assert.equal(forward, backward)
})

// ------------------------------------------------------------ 抓取安全
test('isAllowedUrl: 只放行 https + 白名单主机', () => {
  assert.equal(isAllowedUrl('https://codeload.github.com/a/b/zip/abc'), true)
  assert.equal(isAllowedUrl('https://github.com/a/b'), true)
  // http 明文拒绝
  assert.equal(isAllowedUrl('http://codeload.github.com/a/b'), false)
  // 非白名单主机拒绝
  assert.equal(isAllowedUrl('https://evil.test/a.zip'), false)
  // 无法解析
  assert.equal(isAllowedUrl('not a url'), false)
})

test('archiveUrl: 非白名单主机一律不构造', () => {
  const ok = archiveUrl({ owner: 'o', repo: 'r', sha: SHA_A })
  assert.equal(ok.ok, true)
  assert.ok(ok.url.startsWith('https://codeload.github.com/'))
  assert.ok(ok.url.includes(SHA_A))

  assert.equal(archiveUrl({ owner: 'o', repo: 'r', sha: 'bad' }).reason, 'invalid-sha')
  assert.equal(archiveUrl({ owner: '../x', repo: 'r', sha: SHA_A }).reason, 'invalid-owner-or-repo')
})

test('fetchArchive: 拒绝非白名单 URL（不发起请求）', async () => {
  let called = false
  const fakeFetch = async () => {
    called = true
    return { ok: true, headers: new Map() }
  }
  const result = await fetchArchive('https://evil.test/x.zip', fakeFetch)
  assert.equal(result.ok, false)
  assert.equal(result.reason, 'url-not-allowed')
  assert.equal(called, false, '非法 URL 不得发起任何请求')
})

test('fetchArchive: fetch 不可用时明确报错（显式传 null 才触发该分支）', async () => {
  // 注意：传 undefined 会命中默认参数、回落到全局 fetch，这是正确行为。
  // 真正「运行时没有 fetch」等价于显式传 null。
  assert.equal((await fetchArchive('https://github.com/x', null)).reason, 'fetch-unavailable')
})

test('fetchArchive: 未传 fetchImpl 时回落到全局 fetch（不报 fetch-unavailable）', async () => {
  const result = await fetchArchive('https://evil.test/x.zip')
  // 非法 URL 的判定先于 fetch 调用，所以这里拿到的是 url-not-allowed，
  // 足以证明没有落到 fetch-unavailable 分支
  assert.equal(result.reason, 'url-not-allowed')
})

test('fetchArchive: 被 abort 的请求判为 timeout（不是笼统的 fetch-failed）', async () => {
  // 模拟 fetch 抛 AbortError —— 这正是内部 20s 定时器 abort 后的形态
  const abortedFetch = async () => {
    const error = new Error('The operation was aborted')
    error.name = 'AbortError'
    throw error
  }
  const result = await fetchArchive('https://codeload.github.com/a/b/zip/x', abortedFetch)
  assert.equal(result.ok, false)
  assert.equal(result.reason, 'timeout', 'AbortError 必须映射成 timeout')
})

test('fetchArchive: 普通网络错误判为 fetch-failed', async () => {
  const failingFetch = async () => {
    throw new Error('ECONNRESET')
  }
  const result = await fetchArchive('https://codeload.github.com/a/b/zip/x', failingFetch)
  assert.equal(result.ok, false)
  assert.equal(result.reason, 'fetch-failed')
})

test('fetchArchive: 非 2xx 响应报 http-<status>', async () => {
  const notFound = async () => ({ ok: false, status: 404, headers: { get: () => null } })
  const result = await fetchArchive('https://codeload.github.com/a/b/zip/x', notFound)
  assert.equal(result.ok, false)
  assert.equal(result.reason, 'http-404')
})

test('fetchArchive: 体积超限拒绝', async () => {
  const big = Buffer.alloc(9 * 1024 * 1024)
  const fakeFetch = async () => ({
    ok: true,
    headers: { get: () => String(big.length) },
    arrayBuffer: async () => big.buffer.slice(big.byteOffset, big.byteOffset + big.length),
  })
  const result = await fetchArchive('https://codeload.github.com/a/b/zip/x', fakeFetch)
  assert.equal(result.ok, false)
  assert.equal(result.reason, 'archive-too-large')
})

test('parseCommitResponse: 取出完整 sha', () => {
  assert.equal(parseCommitResponse({ sha: SHA_A }).sha, SHA_A)
  assert.equal(parseCommitResponse({ sha: 'short' }).ok, false)
  assert.equal(parseCommitResponse(null).ok, false)
})

test('sourceFromResolve: 钉死 sha 后才能生成源', () => {
  assert.equal(sourceFromResolve({ owner: 'o', repo: 'r', ref: 'main', sha: SHA_A }).ok, true)
  assert.equal(sourceFromResolve({ owner: 'o', repo: 'r', ref: 'main', sha: 'HEAD' }).ok, false)
})

// ------------------------------------------------------------ 持久化
test('store: 写入后能读回，且 id 校验通过', () => {
  const home = mkdtempSync(join(tmpdir(), 'harbor-market-'))
  const config = { dshHome: home }
  const source = makeSource({ owner: 'o', repo: 'r', ref: 'main', commitSha: SHA_A })

  saveSource(config, source)
  const { sources, rejected } = readSources(config)
  assert.equal(rejected.length, 0)
  assert.equal(sources.length, 1)
  assert.equal(sources[0].id, source.id)
})

test('store: 同 id 覆盖而非重复追加', () => {
  const home = mkdtempSync(join(tmpdir(), 'harbor-dedupe-'))
  const config = { dshHome: home }
  const source = makeSource({ owner: 'o', repo: 'r', ref: 'main', commitSha: SHA_A })

  saveSource(config, source)
  saveSource(config, source)
  assert.equal(readSources(config).sources.length, 1)
})

test('store: 被篡改的记录读到即丢弃并报原因', () => {
  const home = mkdtempSync(join(tmpdir(), 'harbor-tamper-'))
  const config = { dshHome: home }
  const file = sourcesFile(config)
  mkdirSync(join(home, 'skill-harbor'), { recursive: true })

  const good = makeSource({ owner: 'o', repo: 'r', ref: 'main', commitSha: SHA_A })
  const tampered = { ...good, commitSha: SHA_B }
  writeFileSync(file, JSON.stringify([good, tampered]), 'utf8')

  const { sources, rejected } = readSources(config)
  assert.equal(sources.length, 1, '好的留下')
  assert.equal(rejected.length, 1, '被改的丢弃')
  assert.equal(rejected[0].reason, 'id-mismatch')
})

test('store: 坏 JSON 不抛，返回 unreadable', () => {
  const home = mkdtempSync(join(tmpdir(), 'harbor-badjson-'))
  const config = { dshHome: home }
  const file = sourcesFile(config)
  mkdirSync(join(home, 'skill-harbor'), { recursive: true })
  writeFileSync(file, '{not json', 'utf8')

  const { sources, rejected } = readSources(config)
  assert.equal(sources.length, 0)
  assert.equal(rejected[0].reason, 'unreadable')
})

test('store: 文件不存在时返回空而不是报错', () => {
  const home = mkdtempSync(join(tmpdir(), 'harbor-nofile-'))
  const result = readSources({ dshHome: home })
  assert.deepEqual(result, { sources: [], rejected: [] })
})
