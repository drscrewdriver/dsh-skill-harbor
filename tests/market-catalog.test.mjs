import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  parseManifest,
  parseTree,
  githubAdapter,
  treeUrl,
  rawUrl,
  registerAdapter,
  getAdapter,
  adapterForSource,
  ADAPTER_LIMITS,
} from '../src/market/adapter.js'
import {
  normalizeEntries,
  aggregateCatalog,
  filterEntries,
  filterBySource,
  buildSourceCatalog,
  contentSha256,
  sourceLabelOf,
} from '../src/market/catalog.js'

const SHA_A = 'a'.repeat(40)
const SHA_B = 'b'.repeat(40)
const SOURCE = { id: 'ab12cd34ef56ab78', owner: 'acme', repo: 'skills', ref: 'main', commitSha: SHA_A }

/** 造一个最小的 fetch 桩：按 URL 尾段匹配返回内容，并记录调用次数。 */
function stubFetch(routes) {
  const calls = []
  const impl = async (url) => {
    calls.push(url)
    for (const [key, value] of Object.entries(routes)) {
      if (url.includes(key)) {
        if (value === null) return { ok: false, status: 404, url, headers: { get: () => null }, arrayBuffer: async () => new ArrayBuffer(0) }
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
  impl.calls = calls
  return impl
}

/** Buffer.from 可能拿连接池的 ArrayBuffer，必须拷成自有的。 */
function owned(body) {
  const bytes = Buffer.from(body, 'utf8')
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
}

// ------------------------------------------------------------ URL 构造
test('treeUrl/rawUrl: 钉死 sha 且只用白名单主机', () => {
  const tree = treeUrl({ owner: 'acme', repo: 'skills', sha: SHA_A })
  const raw = rawUrl({ owner: 'acme', repo: 'skills', sha: SHA_A, path: '/.dsh/skills.json' })
  assert.ok(tree.startsWith('https://api.github.com/repos/acme/skills/git/trees/'))
  assert.ok(tree.endsWith(`${SHA_A}?recursive=1`))
  assert.ok(raw.startsWith('https://raw.githubusercontent.com/acme/skills/'), '前导 / 必须削掉')
  assert.ok(raw.includes('.dsh/skills.json'))
})

// ------------------------------------------------------------ manifest
test('parseManifest: 数组与 {skills:[…]} 两种形状都吃，缺 name 丢弃并计数', () => {
  const a = parseManifest([{ name: 'foo', description: 'd' }, { description: 'no name' }])
  assert.equal(a.ok, true)
  assert.equal(a.entries.length, 1)
  assert.equal(a.dropped, 1)
  assert.equal(a.entries[0].pathInRepo, 'skills/foo', '缺 path 回落 skills/<name>')

  const b = parseManifest({ skills: [{ name: 'bar', path: '/pkg/bar/' }] })
  assert.equal(b.entries[0].pathInRepo, 'pkg/bar', '首尾斜杠归一')
  assert.equal(parseManifest({ nope: 1 }).reason, 'manifest-shape')
})

test('parseManifest: 透传 license/version/tags（条目自带元数据优先于抓取）', () => {
  const out = parseManifest([{ name: 'foo', license: 'MIT', version: '1.2.0', tags: ['a', 2, 'b'] }])
  assert.equal(out.entries[0].license, 'MIT')
  assert.equal(out.entries[0].version, '1.2.0')
  assert.deepEqual(out.entries[0].tags, ['a', 'b'], '非字符串 tag 过滤')
})

// ------------------------------------------------------------ tree
test('parseTree: 从 SKILL.md 反推技能目录，隐藏目录与顶层裸文件不算条目', () => {
  const out = parseTree({
    tree: [
      { type: 'blob', path: 'SKILL.md', size: 10 },
      { type: 'blob', path: 'skills/foo/SKILL.md', size: 100 },
      { type: 'blob', path: 'skills/foo/extra.md', size: 5 },
      { type: 'blob', path: 'nested/deep/bar/SKILL.md', size: 50 },
      { type: 'blob', path: '.disabled/foo/SKILL.md', size: 1 },
      { type: 'tree', path: 'skills/foo' },
    ],
  })
  assert.equal(out.ok, true)
  assert.deepEqual(out.entries.map(e => e.name).sort(), ['bar', 'foo'])
  assert.equal(out.entries.find(e => e.name === 'foo').pathInRepo, 'skills/foo')
  assert.ok(out.dropped >= 1, '隐藏目录条目要计入丢弃')
  assert.equal(parseTree({}).reason, 'tree-shape')
})

test('parseTree: GitHub 截断标记必须透传，否则「少几条」是静默失败', () => {
  const out = parseTree({ truncated: true, tree: [{ type: 'blob', path: 'a/SKILL.md' }] })
  assert.equal(out.truncated, true)
})

// ------------------------------------------------------------ normalize
test('normalizeEntries: 名称不合规当场标 nameValid:false 并给 slug', () => {
  const listed = [{ name: '文章转PPT底稿', displayName: '文章转PPT底稿', description: '', pathInRepo: 'skills/文章转PPT底稿' }]
  const bodies = { 'skills/文章转PPT底稿': { content: '---\nname: x\n---\nbody', sha256: 'x', bytes: 10 } }
  const [entry] = normalizeEntries(SOURCE, listed, bodies)
  assert.equal(entry.nameValid, false)
  assert.equal(typeof entry.slug, 'string')
  assert.notEqual(entry.slug, '')
  assert.equal(entry.sourceLabel, 'acme/skills')
  assert.equal(entry.commitSha, SHA_A)
})

test('normalizeEntries: 有正文才出审计结论，无正文标 pending 而不是假 ok', () => {
  const listed = [
    { name: 'good', pathInRepo: 'good' },
    { name: 'pending', pathInRepo: 'pending' },
  ]
  const entries = normalizeEntries(SOURCE, listed, { good: { content: 'hello', sha256: 'aa', bytes: 5 } })
  const good = entries.find(e => e.name === 'good')
  const pend = entries.find(e => e.name === 'pending')
  assert.equal(good.auditVerdict, 'ok')
  assert.equal(good.sha256, 'aa')
  assert.equal(pend.auditVerdict, 'unknown')
  assert.equal(pend.pending, true)
  assert.equal(pend.sha256, null)
})

test('normalizeEntries: 描述优先取 manifest，缺省回落 SKILL.md frontmatter', () => {
  const content = '---\nname: foo\ndescription: from frontmatter\n---\nbody\n'
  const withManifest = normalizeEntries(SOURCE, [{ name: 'foo', pathInRepo: 'foo', description: 'from manifest' }], { foo: { content, sha256: 's', bytes: 1 } })
  const without = normalizeEntries(SOURCE, [{ name: 'foo', pathInRepo: 'foo' }], { foo: { content, sha256: 's', bytes: 1 } })
  assert.equal(withManifest[0].description, 'from manifest')
  assert.equal(without[0].description, 'from frontmatter')
})

// ------------------------------------------------------------ aggregate
test('aggregateCatalog: 两源同名只出一条，胜者取最近抓取，败者进 alsoFrom', () => {
  const mk = (name, sourceId, label, sha) => ({ name, sourceId, sourceLabel: label, commitSha: sha, displayName: name, description: '', auditVerdict: 'ok', nameValid: true })
  const out = aggregateCatalog([
    { source: SOURCE, fetchedAt: 1000, entries: [mk('foo', 'aa', 'a/a', SHA_A), mk('solo', 'aa', 'a/a', SHA_A)] },
    { source: SOURCE, fetchedAt: 2000, entries: [mk('foo', 'bb', 'b/b', SHA_B)] },
  ])
  assert.equal(out.entries.length, 2)
  const foo = out.entries.find(e => e.name === 'foo')
  assert.equal(foo.sourceId, 'bb', '较新的抓取胜出')
  assert.equal(foo.sourceLabel, 'b/b')
  assert.equal(foo.multiSource, 2)
  assert.deepEqual(foo.alsoFrom, [{ sourceId: 'aa', sourceLabel: 'a/a', commitSha: SHA_A }])
  assert.equal(out.deduped, 1)
})

test('aggregateCatalog: fetchedAt 相同按 sourceId 字典序定胜者（结果必须确定）', () => {
  const entries = [
    { name: 'x', sourceId: 'ff', sourceLabel: 'f/f', commitSha: SHA_A, auditVerdict: 'ok', nameValid: true },
    { name: 'x', sourceId: 'cc', sourceLabel: 'c/c', commitSha: SHA_A, auditVerdict: 'ok', nameValid: true },
  ]
  const out = aggregateCatalog([
    { source: SOURCE, fetchedAt: 5, entries: [entries[0]] },
    { source: SOURCE, fetchedAt: 5, entries: [entries[1]] },
  ])
  assert.equal(out.entries[0].sourceId, 'cc')
})

test('filterEntries / filterBySource: 大小写不敏感，alsoFrom 里的源也能筛中', () => {
  const entries = [{ name: 'Foo', sourceId: 'aa', sourceLabel: 'a/a', description: 'Bar tool', alsoFrom: [{ sourceId: 'bb' }] }]
  assert.equal(filterEntries(entries, 'foo').length, 1)
  assert.equal(filterEntries(entries, 'BAR').length, 1)
  assert.equal(filterEntries(entries, '  ').length, 1, '空串不过滤')
  assert.equal(filterEntries(entries, 'nope').length, 0)
  assert.equal(filterBySource(entries, 'bb').length, 1)
  assert.equal(filterBySource(entries, 'zz').length, 0)
})

// ------------------------------------------------------------ buildSourceCatalog
test('buildSourceCatalog: manifest 缺失时回落 tree，并按条目抓 SKILL.md', async () => {
  const fetchImpl = stubFetch({
    'git/trees': { tree: [{ type: 'blob', path: 'skills/foo/SKILL.md', size: 12 }] },
    'skills/foo/SKILL.md': '---\nname: foo\ndescription: hi\n---\nbody\n',
  })
  const out = await buildSourceCatalog(SOURCE, { fetchImpl, now: () => 7777 })
  assert.equal(out.ok, true)
  assert.equal(out.via, 'tree')
  assert.equal(out.entries.length, 1)
  assert.equal(out.entries[0].auditVerdict, 'ok')
  assert.equal(out.fetchedAt, 7777)
  assert.ok(out.fetches >= 2, '一次 list + 一次 resolve')
})

test('buildSourceCatalog: manifest 命中就不再打 tree 端点（省 API 配额）', async () => {
  const fetchImpl = stubFetch({
    '.dsh/skills.json': { skills: [{ name: 'foo', path: 'pkg/foo' }] },
    'pkg/foo/SKILL.md': 'body',
  })
  const out = await buildSourceCatalog(SOURCE, { fetchImpl })
  assert.equal(out.via, 'manifest')
  assert.equal(out.entries[0].pathInRepo, 'pkg/foo')
  assert.ok(!fetchImpl.calls.some(u => u.includes('git/trees')), 'manifest 有结果时不该再扫树')
})

test('buildSourceCatalog: resolve 上限之外的条目留 pending，不假装审计过', async () => {
  const tree = { tree: ['a', 'b', 'c'].map(n => ({ type: 'blob', path: `skills/${n}/SKILL.md` })) }
  const fetchImpl = stubFetch({ 'git/trees': tree, 'skills/a/SKILL.md': 'only a' })
  const out = await buildSourceCatalog(SOURCE, { fetchImpl, limits: { maxResolvePerSource: 1, maxBytesPerSource: 1024 * 1024 } })
  const pending = out.entries.filter(e => e.pending === true)
  assert.equal(out.entries.length, 3)
  assert.equal(pending.length, 2)
  assert.equal(out.truncated, true)
})

test('buildSourceCatalog: 不传 fetchImpl 时回落 globalThis.fetch，不把 undefined 包成可用函数（真机冒烟踩到）', async () => {
  const fake = { id: 'fake-no-fetch', list: async () => ({ ok: true, via: 'manifest', entries: [{ name: 'foo', pathInRepo: 'foo' }] }), resolve: async () => ({ ok: true, content: 'hi', sha256: 'aa', bytes: 2 }) }
  const out = await buildSourceCatalog(SOURCE, { adapter: fake })
  assert.equal(out.ok, true, '缺 fetchImpl 不得变成 fetch-failed')
  assert.equal(out.entries[0].auditVerdict, 'ok')
})

test('buildSourceCatalog: 无适配器直接 ok:false，不把异常抛给路由', async () => {
  const out = await buildSourceCatalog({ id: 'x' }, { fetchImpl: stubFetch({}) })
  assert.equal(out.ok, false)
  assert.equal(out.reason, 'no-adapter')
})

// ------------------------------------------------------------ 注册表
test('registerAdapter: 形状不符拒收；同 id 覆盖便于测试替换', () => {
  assert.equal(registerAdapter(null).ok, false)
  assert.equal(registerAdapter({ id: 'x' }).reason, 'adapter-missing-methods')
  const fake = { id: 'test-only', list: async () => ({ ok: true, entries: [] }), resolve: async () => ({ ok: false, reason: 'nope' }) }
  assert.equal(registerAdapter(fake).ok, true)
  assert.equal(getAdapter('test-only'), fake)
  registerAdapter(githubAdapter)
  assert.equal(typeof adapterForSource(SOURCE).id, 'string')
  assert.equal(adapterForSource({}), null)
  assert.ok(ADAPTER_LIMITS.listEntries > 0)
})

test('contentSha256 稳定（台账指纹同一算法）', () => {
  assert.equal(contentSha256('abc'), contentSha256('abc'))
  assert.notEqual(contentSha256('abc'), contentSha256('abd'))
  assert.equal(sourceLabelOf({ owner: 'o', repo: 'r' }), 'o/r')
})
