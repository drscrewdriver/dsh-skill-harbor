/**
 * 目录缓存（离线可看 + 省 GitHub API 配额）。
 *
 * 落盘 `~/.dsh/skill-harbor/market/catalog-<sourceId>.json`：
 * - **文件名带 sourceId**，而 id = hash(owner/repo@ref#sha)：源一旦改动（换 ref / 钉新 sha），
 *   id 变 → 缓存文件名自然不同 → 旧缓存不可能命中。这就是 spec 约束「源被篡改时缓存不再命中」的实现方式，
 *   不需要额外的失效逻辑。
 * - 载荷里再校验一次 `commitSha`（纵深：有人手改文件内容而没改文件名时，照样判 miss）。
 * - TTL 24h，过期只报 `expired` 不删盘（下次刷新覆盖），`cacheAgeMs` 一律回给前端显示。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, unlinkSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

/** 默认 TTL：24 小时（spec §模块）。 */
export const CATALOG_TTL_MS = 24 * 60 * 60 * 1000

const CACHE_VERSION = 1
const ID_RE = /^[0-9a-f]{16}$/

function marketDir(config) {
  const base = config.dshHome ?? join(process.env.USERPROFILE ?? process.env.HOME ?? '.', '.dsh')
  return join(base, 'skill-harbor', 'market')
}

/** 缓存文件路径；id 形状不符直接抛（挡路径穿越）。 */
export function catalogCacheFile(config, sourceId) {
  if (typeof sourceId !== 'string' || !ID_RE.test(sourceId)) {
    throw new Error('invalid-source-id')
  }
  return join(marketDir(config), `catalog-${sourceId}.json`)
}

/** 原子写：临时文件 + rename（与 sources.json 同一套纪律）。 */
function atomicWrite(file, content) {
  mkdirSync(dirname(file), { recursive: true })
  const temp = `${file}.tmp-${process.pid}`
  writeFileSync(temp, content, 'utf8')
  try {
    renameSync(temp, file)
  } catch (error) {
    try {
      if (existsSync(temp)) unlinkSync(temp)
    } catch {
      /* ignore */
    }
    throw error
  }
}

/** 条目级校验：形状不符或不属于这个源的条目一律丢，并回报原因。 */
function acceptEntry(entry, source) {
  if (entry === null || typeof entry !== 'object') return 'not-an-object'
  if (typeof entry.name !== 'string' || entry.name === '') return 'missing-name'
  if (entry.sourceId !== source.id) return 'source-mismatch'
  if (typeof entry.commitSha === 'string' && entry.commitSha !== source.commitSha) return 'sha-mismatch'
  if (typeof entry.auditVerdict !== 'string') return 'missing-verdict'
  return null
}

/**
 * 读缓存。
 * @param {object} config
 * @param {{id:string, commitSha:string}} source
 * @param {{ttlMs?:number, now?:number}} [opts]
 * @returns {{hit:boolean, reason?:string, entries:Array<object>, rejected:Array<object>, cacheAgeMs?:number, fetchedAt?:number}}
 */
export function readCatalogCache(config, source, opts = {}) {
  const ttl = Number.isFinite(opts.ttlMs) ? opts.ttlMs : CATALOG_TTL_MS
  const now = Number.isFinite(opts.now) ? opts.now : Date.now()
  const empty = { hit: false, entries: [], rejected: [] }

  let file
  try {
    file = catalogCacheFile(config, source.id)
  } catch {
    return { ...empty, reason: 'invalid-source-id' }
  }
  if (!existsSync(file)) return { ...empty, reason: 'missing' }

  let parsed
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    return { ...empty, reason: 'unreadable', message: String(error?.message ?? error) }
  }

  if (parsed === null || typeof parsed !== 'object'
    || parsed.version !== CACHE_VERSION
    || parsed.sourceId !== source.id
    || parsed.commitSha !== source.commitSha
    || !Array.isArray(parsed.entries)) {
    return { ...empty, reason: 'sha-mismatch' }
  }

  const fetchedAt = Number.isFinite(parsed.fetchedAt) ? parsed.fetchedAt : 0
  const cacheAgeMs = Math.max(0, now - fetchedAt)
  const entries = []
  const rejected = []
  for (const entry of parsed.entries) {
    const bad = acceptEntry(entry, source)
    if (bad === null) entries.push(entry)
    else rejected.push({ reason: bad })
  }

  if (cacheAgeMs > ttl) return { hit: false, reason: 'expired', entries, rejected, cacheAgeMs, fetchedAt }
  if (entries.length === 0 && rejected.length > 0) {
    return { hit: false, reason: 'all-rejected', entries, rejected, cacheAgeMs, fetchedAt }
  }
  return { hit: true, entries, rejected, cacheAgeMs, fetchedAt, via: parsed.via, truncated: parsed.truncated === true }
}

/** 写缓存（只存我们信任的字段；写失败不抛给调用方，缓存是加速器不是真相）。 */
export function writeCatalogCache(config, source, result, opts = {}) {
  const now = Number.isFinite(opts.now) ? opts.now : Date.now()
  try {
    const file = catalogCacheFile(config, source.id)
    const payload = {
      version: CACHE_VERSION,
      sourceId: source.id,
      commitSha: source.commitSha,
      fetchedAt: Number.isFinite(result.fetchedAt) ? result.fetchedAt : now,
      via: result.via ?? null,
      truncated: result.truncated === true,
      entries: result.entries ?? [],
    }
    atomicWrite(file, JSON.stringify(payload, null, 2))
    return { ok: true, file }
  } catch (error) {
    return { ok: false, reason: 'write-failed', message: String(error?.message ?? error) }
  }
}

/** 失效一条缓存（卸载/更新后、或源被删时调用）。 */
export function invalidateCatalogCache(config, sourceId) {
  try {
    const file = catalogCacheFile(config, sourceId)
    if (existsSync(file)) unlinkSync(file)
    return { ok: true, removed: true }
  } catch (error) {
    if (error instanceof Error && error.message === 'invalid-source-id') return { ok: false, reason: 'invalid-source-id' }
    return { ok: false, reason: 'unlink-failed', message: String(error?.message ?? error) }
  }
}

/**
 * 清理已登记源之外的孤儿缓存（源被删后遗留的 catalog 文件）。
 * 只在显式 refresh 路径调用：默认 GET 保持只读，不偷偷删盘。
 * @param {object} config
 * @param {string[]} validIds
 */
export function pruneCatalogCaches(config, validIds) {
  const keep = new Set((validIds ?? []).filter(id => typeof id === 'string' && ID_RE.test(id)))
  const removed = []
  let names = []
  try {
    names = existsSync(marketDir(config)) ? readdirSync(marketDir(config)) : []
  } catch {
    return { removed, failed: true }
  }
  for (const name of names) {
    if (!/^catalog-[0-9a-f]{16}\.json$/.test(name)) continue
    const id = name.slice('catalog-'.length, -'.json'.length)
    if (keep.has(id)) continue
    try {
      unlinkSync(join(marketDir(config), name))
      removed.push(id)
    } catch {
      /* 删不掉不影响主流程 */
    }
  }
  return { removed }
}
