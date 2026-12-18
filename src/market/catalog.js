/**
 * 目录聚合（多源 → 一张可搜索的表）。
 *
 * 三条口径来自 findings §6，写死在此以免 UI 分叉：
 * 1. **同名跨源只出一条**（key = 归一后的技能名），胜者 = 最近一次成功抓取（`fetchedAt`），
 *    其余进 `alsoFrom` 并标 `multiSource`。
 *    勘误：spec/tasks 原写「冲突取较新 commitSha」—— sha 字符串之间没有可比的时间序
 *    （不是单调递增的号），要判先后必须再打一次 `commits/{sha}` API。首版不做逐条 API，
 *    改用「谁最近被抓取谁胜出」，并把该限制写在这里而不是假装算过。
 * 2. **名称合规在 catalog 层就标**（`nameValid` + `slug`），不等安装才炸
 *    （`2026heshao/dsh-armory#22`：市场装完静默不可加载）。
 * 3. **审计口径与 drop 同源**：`auditSkillText` 的四值判定原样透出
 *    （`ok/warn/fail/unknown`），不改名成 `pass` —— 全插件一套档位词，避免两套语义。
 */
import { createHash } from 'node:crypto'

import { isValidSkillName } from '../provider/candidates.js'
import { slugifyName } from '../vault/ssot.js'
import { auditSkillText } from '../audit/rules.js'
import { extractSkillMeta } from '../collect/frontmatter.js'
import { adapterForSource } from './adapter.js'
import { withBundledZhCopy } from './copy-zh.js'

/** Locale keys are bounded like the registry catalog: lowercase language plus optional region. */
const I18N_LOCALE = /^[a-z]{2}(-[A-Z]{2})?$/
const I18N_MAX_LOCALES = 64
const I18N_NAME_MAX = 80
const I18N_DESC_MAX = 4000
const I18N_TAG_ITEM_MAX = 64
const I18N_TAG_LIST_MAX = 64

function cleanI18nText(value, max) {
  if (typeof value !== 'string') return ''
  const text = value.trim()
  return text !== '' && text.length <= max ? text : ''
}

function cleanI18nTags(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > I18N_TAG_LIST_MAX) return null
  const out = []
  for (const item of value) {
    if (typeof item !== 'string') return null
    const tag = item.trim()
    if (tag === '' || tag.length > I18N_TAG_ITEM_MAX) return null
    out.push(tag)
  }
  return out
}

/**
 * Validate the optional per-entry `i18n` map from a manifest/adapter.
 * Bad locale keys, bad buckets and over-limit fields are dropped individually —
 * the skill entry itself and its top-level copy always survive.
 * @param {unknown} raw
 * @returns {Record<string, { displayName?: string, name?: string, description?: string, tags?: string[] }> | null}
 */
export function normalizeEntryI18n(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null
  const out = {}
  for (const key of Object.keys(raw)) {
    if (Object.keys(out).length >= I18N_MAX_LOCALES) break
    if (!I18N_LOCALE.test(key)) continue
    const rec = raw[key]
    if (rec === null || typeof rec !== 'object' || Array.isArray(rec)) continue
    const text = {}
    for (const field of ['displayName', 'name']) {
      const value = cleanI18nText(rec[field], I18N_NAME_MAX)
      if (value !== '') text[field] = value
    }
    const description = cleanI18nText(rec.description, I18N_DESC_MAX)
    if (description !== '') text.description = description
    const tags = cleanI18nTags(rec.tags)
    if (tags !== null) text.tags = tags
    if (Object.keys(text).length > 0) out[key] = text
  }
  return Object.keys(out).length > 0 ? out : null
}

/** 每源默认抓取正文的条目上限（超出只列条目不审计，标 `pending`）。 */
export const CATALOG_LIMITS = Object.freeze({
  maxResolvePerSource: 40,
  maxBytesPerSource: 4 * 1024 * 1024,
  // 一个源内的正文抓取并发。真机 desktop 量过：raw.githubusercontent.com 单次 ~2.6s（还间歇
  // ECONNRESET），20 条串行就是 60s —— 串行是「市场一直加载中」的真因，不是配额。
  // 4 是保守值：再高对上游没好处，且 `maxBytesPerSource` 的停止判据会变虚。
  resolveConcurrency: 4,
})

/** sha256（用于安装前复验与台账指纹）。 */
export function contentSha256(text) {
  return createHash('sha256').update(String(text ?? ''), 'utf8').digest('hex')
}

/** 源标签：`owner/repo`（列表与预览都以此为人可读身份）。 */
export function sourceLabelOf(source) {
  return `${source.owner}/${source.repo}`
}

/**
 * 一个源的一组条目 → `CatalogEntry[]`。
 * `bodies` 是 `{ [pathInRepo]: { content, sha256, bytes, reason? } }`（适配器 resolve 的结果）。
 * 没有正文的条目仍然出现，但 `auditVerdict:'unknown'` + `pending:true`（不假装有结论）。
 *
 * @param {object} source `market/source.js` 校验过的源
 * @param {Array<object>} listed 适配器 list 的条目
 * @param {Record<string, object>} bodies 已抓正文（键 = pathInRepo）
 * @returns {Array<object>}
 */
export function normalizeEntries(source, listed, bodies = {}) {
  const label = sourceLabelOf(source)
  const out = []

  for (const item of listed ?? []) {
    const name = typeof item?.name === 'string' ? item.name.trim() : ''
    if (name === '') continue
    const pathInRepo = typeof item.pathInRepo === 'string' && item.pathInRepo !== '' ? item.pathInRepo : name
    const body = bodies[pathInRepo] ?? null
    const content = typeof body?.content === 'string' ? body.content : null

    const meta = content === null ? { name: '', description: '' } : extractSkillMeta(content)
    const description = typeof item.description === 'string' && item.description !== ''
      ? item.description
      : meta.description ?? ''
    const displayName = typeof item.displayName === 'string' && item.displayName !== ''
      ? item.displayName
      : meta.name !== '' ? meta.name : name

    const nameValid = isValidSkillName(name)
    const audit = content === null
      ? { verdict: 'unknown', findings: [] }
      : auditSkillText(content, { name })
    const i18n = normalizeEntryI18n(item?.i18n)

    out.push(withBundledZhCopy([{
      sourceId: source.id,
      sourceLabel: label,
      name,
      displayName,
      description,
      commitSha: source.commitSha,
      ref: source.ref,
      pathInRepo,
      files: Number.isFinite(item.files) ? item.files : null,
      bytes: Number.isFinite(item.bytes) ? item.bytes : (Number.isFinite(body?.bytes) ? body.bytes : null),
      auditVerdict: audit.verdict,
      findings: audit.findings,
      sha256: content === null ? null : (body?.sha256 ?? contentSha256(content)),
      installed: null,
      nameValid,
      ...nameValid ? {} : { slug: slugifyName(name) },
      ...(content === null ? { pending: true, pendingReason: body?.reason ?? 'no-content' } : {}),
      ...item.license === undefined ? {} : { license: item.license },
      ...item.version === undefined ? {} : { version: item.version },
      ...item.tags === undefined ? {} : { tags: item.tags },
      ...i18n === null ? {} : { i18n },
    }])[0])
  }

  return out
}

/**
 * 一个源的完整目录（list + 有界 resolve）。fetch 计数可注入，测试据此断言「缓存命中 = 0 次网络」。
 *
 * @param {object} source
 * @param {{adapter?:object, fetchImpl?:Function, limits?:object, now?:()=>number}} [deps]
 * @returns {Promise<{ok:true, entries:Array<object>, via:string, truncated:boolean, dropped:number, fetches:number, fetchedAt:number} | {ok:false, reason:string}>}
 */
export async function buildSourceCatalog(source, deps = {}) {
  const adapter = deps.adapter ?? adapterForSource(source)
  if (adapter === null) return { ok: false, reason: 'no-adapter' }

  const limits = { ...CATALOG_LIMITS, ...(deps.limits ?? {}) }
  const baseFetch = deps.fetchImpl ?? globalThis.fetch
  if (typeof baseFetch !== 'function') return { ok: false, reason: 'fetch-unavailable' }

  let fetches = 0
  const countingFetch = async (url, init) => {
    fetches += 1
    return baseFetch(url, init)
  }
  const listed = await adapter.list(source, { fetchImpl: countingFetch })
  if (!listed.ok) return { ok: false, reason: listed.reason, message: listed.message }

  // 有界并发抓正文。结果按 pathInRepo 落进 map，`normalizeEntries` 仍按 `listed.entries` 顺序出表
  // —— 并发只改到达顺序，不改产物顺序（与串行版逐字节等价，测试据此对拍）。
  const bodies = {}
  const items = listed.entries.slice(0, limits.maxResolvePerSource)
  const workers = Math.max(1, Math.min(limits.resolveConcurrency, items.length === 0 ? 1 : items.length))
  let spent = 0
  let cursor = 0
  async function resolveWorker() {
    while (cursor < items.length) {
      // 字节预算在每次领活前检查：并发下只能做到「不再开新枪」，不承诺精确截断点
      if (spent >= limits.maxBytesPerSource) return
      const item = items[cursor]
      cursor += 1
      const got = await adapter.resolve(source, item, { fetchImpl: countingFetch })
      if (!got.ok) {
        bodies[item.pathInRepo] = { reason: got.reason }
        continue
      }
      spent += got.bytes ?? 0
      bodies[item.pathInRepo] = got
    }
  }
  await Promise.all(Array.from({ length: workers }, () => resolveWorker()))

  return {
    ok: true,
    entries: normalizeEntries(source, listed.entries, bodies),
    via: listed.via,
    truncated: listed.truncated === true || listed.entries.length > limits.maxResolvePerSource,
    dropped: listed.dropped ?? 0,
    fetches,
    fetchedAt: (deps.now ?? Date.now)(),
  }
}

/** 去重键：技能名（大小写不敏感）。 */
function keyOf(name) {
  return String(name).toLowerCase()
}

/**
 * 多源聚合。同名 → 出一条，胜者取 `fetchedAt` 较新（相同则 sourceId 字典序，保证确定性）；
 * 败者收进 `alsoFrom`，前端据此显示「多源 N」。
 *
 * @param {Array<{source:object, entries:Array<object>, fetchedAt?:number}>} groups
 */
export function aggregateCatalog(groups) {
  const byName = new Map()
  let deduped = 0

  for (const group of groups ?? []) {
    const fetchedAt = Number.isFinite(group?.fetchedAt) ? group.fetchedAt : 0
    for (const entry of group?.entries ?? []) {
      const key = keyOf(entry.name)
      const prev = byName.get(key)
      const candidate = { ...entry, fetchedAt }
      if (prev === undefined) {
        byName.set(key, { winner: candidate, also: [] })
        continue
      }
      deduped += 1
      const bucket = prev
      const newerWins = candidate.fetchedAt > bucket.winner.fetchedAt
        || (candidate.fetchedAt === bucket.winner.fetchedAt && candidate.sourceId < bucket.winner.sourceId)
      const [keep, lose] = newerWins ? [candidate, bucket.winner] : [bucket.winner, candidate]
      bucket.winner = keep
      bucket.also.push({ sourceId: lose.sourceId, sourceLabel: lose.sourceLabel, commitSha: lose.commitSha })
    }
  }

  const entries = [...byName.values()]
    .map(bucket => ({
      ...bucket.winner,
      multiSource: bucket.also.length + 1,
      alsoFrom: bucket.also,
    }))
    .sort((a, b) => keyOf(a.name).localeCompare(keyOf(b.name)))

  return { entries, deduped }
}

/** Every localized bucket's copy, so a Chinese query finds the bundled zh description. */
function i18nHaystack(entry) {
  const i18n = entry?.i18n
  if (i18n === null || typeof i18n !== 'object' || Array.isArray(i18n)) return ''
  let out = ''
  for (const bucket of Object.values(i18n)) {
    if (bucket === null || typeof bucket !== 'object' || Array.isArray(bucket)) continue
    for (const field of ['displayName', 'name', 'description']) {
      if (typeof bucket[field] === 'string') out += ' ' + bucket[field]
    }
    if (Array.isArray(bucket.tags)) {
      for (const tag of bucket.tags) if (typeof tag === 'string') out += ' ' + tag
    }
  }
  return out
}

/** 子串过滤（名称 / 展示名 / 描述，含各语言 i18n 文案），大小写不敏感；空串不过滤。 */
export function filterEntries(entries, q) {
  const needle = String(q ?? '').trim().toLowerCase()
  if (needle === '') return entries
  return entries.filter(entry =>
    keyOf(entry.name).includes(needle)
    || String(entry.displayName ?? '').toLowerCase().includes(needle)
    || String(entry.description ?? '').toLowerCase().includes(needle)
    || i18nHaystack(entry).toLowerCase().includes(needle),
  )
}

/** 按源过滤（`?source=<sourceId>`）。 */
export function filterBySource(entries, sourceId) {
  const id = String(sourceId ?? '').trim()
  if (id === '') return entries
  return entries.filter(entry => entry.sourceId === id
    || (Array.isArray(entry.alsoFrom) && entry.alsoFrom.some(x => x.sourceId === id)))
}