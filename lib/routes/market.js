/**
 * 市场目录路由（`0.9.0-rc.0`：只读浏览，无写盘动作、无安装）。
 *
 * - `GET /market/catalog?q=&source=&refresh=0|1` —— 聚合目录；缓存命中直接返回并附 `cacheAgeMs`
 * - `GET /market/item?sourceId=&name=` —— 单条目详情（SKILL.md 正文 + 审计）
 *
 * 纪律：
 * - 只读；唯一的盘上副作用是刷新时写自己的缓存文件（`market/catalog-<id>.json`），
 *   `refresh=0` 且缓存命中时**零写入零网络**。
 * - 一个源抓取失败**不阻断整张表**：该源进 `sources[]` 并带 `error`，其余照常返回。
 * - 源被删/篡改：`sources.json` 由 `store.js` 逐条校验（id 不符整条丢弃并回报 `rejected`），
 *   缓存文件名按 id 索引 → 篡改后天然不命中（见 `market/catalog-cache.js` 头注）。
 */
import { sendJson } from './guard.js'
import { appendDiag } from './diag.js'
import { readSources } from '../market/store.js'
import {
  buildSourceCatalog,
  aggregateCatalog,
  filterEntries,
  filterBySource,
  sourceLabelOf,
} from '../market/catalog.js'
import { auditSkillText } from '../audit/rules.js'
import {
  readCatalogCache,
  writeCatalogCache,
  pruneCatalogCaches,
  CATALOG_TTL_MS,
} from '../market/catalog-cache.js'
import { adapterForSource } from '../market/adapter.js'

/** 状态码映射：把抓取失败说清楚，而不是笼统 500。 */
function statusFor(reason) {
  if (reason === 'not-found') return 404
  if (reason === 'source-not-found' || reason === 'entry-not-found' || reason === 'invalid-source-id') return 404
  if (reason === 'timeout' || reason === 'fetch-failed' || reason === 'http-500' || reason === 'http-502') return 502
  if (reason === 'url-not-allowed' || reason === 'redirect-host-not-allowed' || reason === 'fetch-unavailable') return 403
  if (reason === 'payload-too-large') return 413
  return 502
}

/** 观测失败绝不影响主流程。 */
function diag(config, record) {
  try {
    appendDiag(config, { ...record, ts: Date.now() })
  } catch {
    /* ignore */
  }
}

/**
 * @param {{config:object, logger?:object, fetchImpl?:Function, limits?:object, now?:()=>number}} deps
 */
export function createMarketHandlers(deps) {
  const { config, logger } = deps
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch
  const now = deps.now ?? (() => Date.now())

  /** 有 fetchImpl 才允许真联网（测试注入桩，或宿主环境有 fetch）。 */
  const canFetch = typeof fetchImpl === 'function'

  async function catalog(req, res) {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const q = url.searchParams.get('q') ?? ''
    const sourceFilter = (url.searchParams.get('source') ?? '').trim()
    const refresh = url.searchParams.get('refresh') === '1'
    const ttlMs = Number.isFinite(deps.ttlMs) ? deps.ttlMs : CATALOG_TTL_MS

    const { sources, rejected } = readSources(config)
    if (sourceFilter !== '' && !sources.some(source => source.id === sourceFilter)) {
      sendJson(res, 404, { error: 'source-not-found', sourceId: sourceFilter, known: sources.map(s => s.id) })
      return
    }
    const targets = sourceFilter === '' ? sources : sources.filter(source => source.id === sourceFilter)

    const groups = []
    const listed = []

    for (const source of targets) {
      const label = sourceLabelOf(source)
      if (!refresh) {
        const cached = readCatalogCache(config, source, { ttlMs, now: now() })
        if (cached.hit) {
          groups.push({ source, entries: cached.entries, fetchedAt: cached.fetchedAt })
          listed.push({
            id: source.id, label, hit: true, via: cached.via ?? null,
            cacheAgeMs: cached.cacheAgeMs, fetchedAt: cached.fetchedAt,
            entries: cached.entries.length, rejected: cached.rejected.length,
          })
          continue
        }
      }

      if (!canFetch) {
        listed.push({ id: source.id, label, hit: false, error: 'fetch-unavailable' })
        continue
      }
      const built = await buildSourceCatalog(source, { fetchImpl, limits: deps.limits, now })
      if (!built.ok) {
        logger?.warn?.('[dsh-skill-harbor] market catalog fetch failed', label, built.reason)
        listed.push({ id: source.id, label, hit: false, error: built.reason })
        diag(config, { action: 'market-catalog', source: source.id, label, ok: false, reason: built.reason })
        continue
      }
      writeCatalogCache(config, source, built, { now: now() })
      groups.push({ source, entries: built.entries, fetchedAt: built.fetchedAt })
      listed.push({
        id: source.id, label, hit: false, via: built.via, cacheAgeMs: 0, fetchedAt: built.fetchedAt,
        entries: built.entries.length, fetches: built.fetches,
        truncated: built.truncated, dropped: built.dropped,
      })
      diag(config, { action: 'market-catalog', source: source.id, label, ok: true, via: built.via, entries: built.entries.length, fetches: built.fetches })
    }

    // 孤儿缓存只在显式刷新时清理（默认 GET 不删盘）
    const pruned = refresh && sourceFilter === '' ? pruneCatalogCaches(config, sources.map(s => s.id)).removed : []

    const aggregated = aggregateCatalog(groups)
    const entries = filterBySource(filterEntries(aggregated.entries, q), sourceFilter)
    sendJson(res, 200, {
      ok: true,
      takenAt: now(),
      query: q,
      source: sourceFilter === '' ? null : sourceFilter,
      refreshed: refresh,
      total: entries.length,
      deduped: aggregated.deduped,
      entries,
      sources: listed,
      rejected: [...rejected.map(x => ({ scope: 'source', reason: x.reason })), ...listed.filter(x => x.error).map(x => ({ scope: 'fetch', sourceId: x.id, reason: x.error }))],
      pruned,
    })
  }

  async function item(req, res) {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const sourceId = (url.searchParams.get('sourceId') ?? '').trim()
    const name = (url.searchParams.get('name') ?? '').trim()
    if (sourceId === '' || name === '') {
      sendJson(res, 400, { error: 'sourceId-and-name-required' })
      return
    }

    const { sources } = readSources(config)
    const source = sources.find(s => s.id === sourceId)
    if (source === undefined) {
      sendJson(res, 404, { error: 'source-not-found', sourceId })
      return
    }
    const adapter = adapterForSource(source)
    if (adapter === null) {
      sendJson(res, 400, { error: 'no-adapter', sourceId })
      return
    }

    // 先查缓存里已知的 pathInRepo（省一次 list 抓取）；缓存没有再列一次目录
    const cached = readCatalogCache(config, source, { ttlMs: deps.ttlMs, now: now() })
    let known = cached.entries.find(e => String(e.name).toLowerCase() === name.toLowerCase())
    if (known === undefined) {
      if (!canFetch) {
        sendJson(res, 404, { error: 'entry-not-found', name, reason: 'cache-miss-no-fetch' })
        return
      }
      const listed = await adapter.list(source, { fetchImpl })
      if (!listed.ok) {
        sendJson(res, statusFor(listed.reason), { error: listed.reason, sourceId })
        return
      }
      known = listed.entries.find(e => String(e.name).toLowerCase() === name.toLowerCase())
      if (known === undefined) {
        sendJson(res, 404, { error: 'entry-not-found', name, sourceId, known: listed.entries.map(e => e.name) })
        return
      }
    }

    if (!canFetch) {
      sendJson(res, 200, { ok: true, entry: known, content: null, audit: null, reason: 'fetch-unavailable' })
      return
    }
    const got = await adapter.resolve(source, known, { fetchImpl })
    if (!got.ok) {
      sendJson(res, statusFor(got.reason), { error: got.reason, sourceId, name })
      return
    }
    const audit = auditSkillText(got.content, { name: known.name })
    sendJson(res, 200, {
      ok: true,
      entry: { ...known, sha256: got.sha256, bytes: got.bytes, auditVerdict: audit.verdict, findings: audit.findings, pending: false },
      content: got.content,
      audit,
    })
  }

  return { catalog, item }
}
