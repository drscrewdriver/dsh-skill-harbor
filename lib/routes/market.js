/**
 * 市场路由。`0.9.0-rc.0` 交只读浏览，`rc.1` 加预览/安装/台账，`rc.2` 加更新/卸载/长任务：
 *
 * - `GET  /market/catalog?q=&source=&refresh=0|1` —— 聚合目录（附台账命中的 `installed` 状态）
 * - `GET  /market/item?sourceId=&name=` —— 单条目详情（SKILL.md 正文 + 审计）
 * - `POST /market/install-preview {sourceId,name,targetSource?}` —— 只解析 + 审计 + 落点判定，**零写盘**，返 `previewToken`
 * - `POST /market/install-apply {previewToken,confirm?,async?}` —— 校 token/sha/名/审计/落点后落盘并写台账（`async` 走 job）
 * - `GET  /market/installs` —— 台账（磁盘反查标 `orphan`/`modified`）
 * - `POST /market/update-check {sourceId?}` —— 只读 `ref→sha` 比对，**不自动改盘**
 * - `POST /market/uninstall {name,sourceId?,force?,dryRun?}` —— 按台账 `files[]` 逐条删（link 只摘入口）
 * - `GET  /market/jobs?id=` / `POST /market/jobs/cancel {id}` —— 长任务进度与取消
 *
 * 纪律：
 * - catalog/item 只读；唯一盘上副作用是刷新时写自己的缓存文件，`refresh=0` 且命中时**零写入零网络**。
 * - 一个源抓失败**不阻断整表**：该源进 `sources[]` 带 `error`，其余照常返。
 * - 源被删/篡改：`sources.json` 逐条校验（id 不符整条丢弃并回报 `rejected`），缓存文件名按 id 索引 → 篡改天然不命中。
 * - **安装不写启停态**（spec 约束 7）：预览与落盘路径上不碰 `.disabled/` 与 frontmatter 开关。
 * - **更新只提示**（spec 需求 5）：`update-check` 全程零写入；真要改盘得走一遍 preview→apply。
 * - 两段式防 TOCTOU：token 绑内容 sha256；apply 重抓并比对，不一致 → 409 `preview-stale`。
 * - 取消只在抓取阶段之间生效（此刻零字节落盘）；写完之后不谈回滚。
 */
import { randomUUID, createHash } from 'node:crypto'

import { sendJson } from './guard.js'
import { appendDiag } from './diag.js'
import { readSources } from '../market/store.js'
import { isCommitSha, sameCommitSha } from '../market/source.js'
import { sourceRank, DEFAULT_SOURCES } from '../market/defaults.js'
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
import { adapterForSource, rawUrl } from '../market/adapter.js'
import { fetchText, fetchJson, checkUpdate, parseCommitResponse } from '../market/fetch.js'
import { previewSkillInstall, evaluateSkillForInstall } from '../market/preview-skill-install.js'
import { installSkill } from '../market/install.js'
import {
  readInstalls, reconcileInstalls, upsertInstall, findInstall, removeInstall, uninstallRecord,
} from '../market/installs.js'
import {
  createJob, getJob, listJobs, stageJob, finishJob, requestCancel, throwIfCanceled, JobCanceled,
} from '../market/jobs.js'
import { CATALOG_WARM_WAIT_MS, createCatalogBuildPool, waitForCatalogBuilds } from '../market/catalog-warming.js'
import { withBundledZhCopy } from '../market/copy-zh.js'

/** 预览 token 有效期：过期就让用户重新预览，不给「隔很久再点」放行。 */
const PREVIEW_TTL_MS = 5 * 60 * 1000
/**
 * 首屏联网预算：没指定 `source` 也没 `refresh=1` 时，最多为几个**未命中缓存**的源联网。
 * 内置源一上就是 5 个，每个几十次抓取；全扫一遍在真机要分钟级，而客户端等不到那么久
 * （`api.js` 首屏 catalog 套 30s 超时）。已命中缓存的源不受限（零网络，白拿）。
 */
const FIRST_SCREEN_SOURCES = 2
/** 附属资源抓取上限（只抓目录树已知的同目录文件）。 */
const BUNDLE_LIMITS = Object.freeze({ files: 16, bytes: 1024 * 1024 })

/** 模块级 in-flight 去重（同 entry+mode+target 并发只跑一次）。 */
const inFlight = new Map()

/** 已发预览 token：不落盘，重启即清（重新预览的成本只是一次抓取）。 */
const previews = new Map()

function issuePreviewToken(payload) {
  const token = randomUUID()
  previews.set(token, { ...payload, issuedAt: Date.now() })
  // 顺手扫掉过期项（表很小，不值得一个定时器常驻）
  for (const [key, value] of previews) {
    if (Date.now() - value.issuedAt > PREVIEW_TTL_MS) previews.delete(key)
  }
  return token
}

function takePreviewToken(token) {
  const record = previews.get(String(token ?? ''))
  if (record === undefined) return { ok: false, reason: 'preview-stale' }
  if (Date.now() - record.issuedAt > PREVIEW_TTL_MS) {
    previews.delete(String(token))
    return { ok: false, reason: 'preview-stale' }
  }
  return { ok: true, record }
}

/** 状态码映射：把抓取失败与闸门拒话说清楚，而不是笼统 500/409。 */
function statusFor(reason) {
  if (reason === 'preview-stale' || reason === 'name-disabled' || reason === 'shadowed'
    || reason === 'already-exists' || reason === 'name-conflict' || reason === 'canceled'
    || reason === 'ledger-incomplete' || reason === 'nothing-removed') return 409
  if (reason === 'audit-fail' || reason === 'needs-confirm' || reason === 'invalid-name'
    || reason === 'mode-unsupported' || reason === 'no-installs' || reason === 'ref-pinned') return 422
  if (reason === 'too-many-jobs') return 429
  if (reason === 'read-only-root' || reason === 'url-not-allowed'
    || reason === 'redirect-host-not-allowed' || reason === 'fetch-unavailable') return 403
  if (reason === 'not-found' || reason === 'source-not-found' || reason === 'entry-not-found'
    || reason === 'install-not-found' || reason === 'job-not-found' || reason === 'invalid-source-id') return 404
  if (reason === 'payload-too-large') return 413
  if (reason === 'delete-failed' || reason === 'write-failed') return 500
  if (reason === 'timeout' || reason === 'fetch-failed' || reason === 'http-500' || reason === 'http-502') return 502
  return 502
}

/** 取某个 ref 的最新 sha（只读：一次 commits API，不碰盘）。 */
async function headShaOf(source, fetchImpl) {
  if (typeof source.owner !== 'string' || typeof source.repo !== 'string') {
    return { ok: false, reason: 'invalid-source' }
  }
  const ref = String(source.ref ?? '').trim()
  // ref 本身就是 sha：钉死的不是分支，没有“更新”可查
  if (isCommitSha(ref) && ref.length === 40) return { ok: true, sha: ref.toLowerCase(), pinned: true }
  const url = `https://api.github.com/repos/${source.owner}/${source.repo}/commits/${encodeURIComponent(ref === '' ? 'HEAD' : ref)}`
  const got = await fetchJson(url, fetchImpl)
  if (!got.ok) return { ok: false, reason: got.reason }
  const parsed = parseCommitResponse(got.value)
  return parsed.ok ? { ok: true, sha: parsed.sha, pinned: false } : { ok: false, reason: parsed.reason }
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
  const firstScreenWaitMs = Number.isFinite(deps.firstScreenWaitMs) ? deps.firstScreenWaitMs : CATALOG_WARM_WAIT_MS
  /** 缓存里仍有 pending 条目时，后台重扫的最小间隔（防失败循环打满 GitHub）。 */
  const revalidateAfterMs = Number.isFinite(deps.revalidateAfterMs) ? deps.revalidateAfterMs : 10 * 60 * 1000
  const revalidations = new Map()

  /** 有 fetchImpl 才允许真联网（测试注入桩，或宿主环境有 fetch）。 */
  const canFetch = typeof fetchImpl === 'function'

  /** 同一源的并发请求共用一趟构建：成功后写缓存，失败结果由调用方记入 sources[]。 */
  const catalogBuilds = createCatalogBuildPool({
    build: source => buildSourceCatalog(source, { fetchImpl, limits: deps.limits, now }),
    onSuccess(source, built) {
      writeCatalogCache(config, source, built, { now: now() })
      diag(config, { action: 'market-catalog', source: source.id, label: sourceLabelOf(source), ok: true, via: built.via, entries: built.entries.length, fetches: built.fetches })
    },
    onFailure(source, built) {
      logger?.warn?.('[dsh-skill-harbor] market catalog fetch failed', sourceLabelOf(source), built.reason)
      diag(config, { action: 'market-catalog', source: source.id, label: sourceLabelOf(source), ok: false, reason: built.reason })
    },
  })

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
    const targets0 = sourceFilter === '' ? sources : sources.filter(source => source.id === sourceFilter)

    // 首屏预算（见 FIRST_SCREEN_SOURCES 注释）：只在「全表 + 不强制刷新」时生效。
    // 排序按内置表优先级，但用户自配的源永远排前（sourceRank = -1）—— 刚加的源必须立刻被扫。
    const ordered = sourceFilter === ''
      ? [...targets0].sort((a, b) => sourceRank(a) - sourceRank(b))
      : targets0
    const deferred = new Set()
    const preRead = new Map()
    if (sourceFilter === '' && refresh !== true) {
      let budget = FIRST_SCREEN_SOURCES
      for (const source of ordered) {
        const cached = readCatalogCache(config, source, { ttlMs, now: now() })
        preRead.set(source.id, cached)
        if (cached.hit) continue
        if (budget > 0) {
          budget -= 1
          continue
        }
        deferred.add(source.id)
      }
    }
    const targets = ordered

    const groups = []
    const listed = []
    const pendingBuilds = []
    let warming = false

    for (const source of targets) {
      const label = sourceLabelOf(source)
      if (deferred.has(source.id)) {
        // 不联网也不报错：面板下拉里标「待扫」，用户点到该源时单独扫它
        listed.push({ id: source.id, label, hit: false, deferred: true, builtin: source.builtin === true, entries: 0 })
        continue
      }
      if (!refresh) {
        const cached = preRead.get(source.id) ?? readCatalogCache(config, source, { ttlMs, now: now() })
        if (cached.hit) {
          // 已进缓存的目录仍可能有 pending 条目（抓正文时瞬时 timeout/reset）。
          // 先照常回缓存，再在后台补扫一次；客户端按 warming 接着轮询。
          const incomplete = cached.entries.some(entry => entry?.pending === true)
          if (incomplete && canFetch) {
            const prior = revalidations.get(source.id)
            if (prior !== undefined && prior.run.settled !== true) {
              warming = true
            } else if (prior === undefined || now() - prior.at >= revalidateAfterMs) {
              const run = catalogBuilds.start(source)
              revalidations.set(source.id, { at: now(), run })
              if (run.settled !== true) warming = true
            }
          }
          groups.push({ source, entries: cached.entries, fetchedAt: cached.fetchedAt })
          listed.push({
            id: source.id, label, hit: true, via: cached.via ?? null, builtin: source.builtin === true,
            cacheAgeMs: cached.cacheAgeMs, fetchedAt: cached.fetchedAt,
            entries: cached.entries.length, rejected: cached.rejected.length,
          })
          continue
        }
      }

      if (!canFetch) {
        listed.push({ id: source.id, label, hit: false, builtin: source.builtin === true, error: 'fetch-unavailable' })
        continue
      }
      // 冷源不再让整趟请求逐源等到抓完：全部先开跑，最多等 firstScreenWaitMs，
      // 没跑完的标 warming 由客户端下一趟接上（抓取本身继续，完成后照常写缓存）。
      const slot = listed.length
      listed.push(null)
      pendingBuilds.push({ source, label, run: catalogBuilds.start(source), slot })
    }

    if (pendingBuilds.length > 0) {
      await waitForCatalogBuilds(pendingBuilds.map(item => item.run), firstScreenWaitMs)
      for (const { source, label, run, slot } of pendingBuilds) {
        if (!run.settled) {
          warming = true
          deferred.add(source.id)
          listed[slot] = { id: source.id, label, hit: false, builtin: source.builtin === true, deferred: true, warming: true, entries: 0 }
          continue
        }
        const built = run.result
        if (!built.ok) {
          listed[slot] = { id: source.id, label, hit: false, builtin: source.builtin === true, error: built.reason }
          continue
        }
        groups.push({ source, entries: built.entries, fetchedAt: built.fetchedAt })
        listed[slot] = {
          id: source.id, label, hit: false, builtin: source.builtin === true,
          via: built.via, cacheAgeMs: 0, fetchedAt: built.fetchedAt,
          entries: built.entries.length, fetches: built.fetches,
          truncated: built.truncated, dropped: built.dropped,
        }
      }
    }

    // 孤儿缓存只在显式刷新时清理（默认 GET 不删盘）
    const pruned = refresh && sourceFilter === '' ? pruneCatalogCaches(config, sources.map(s => s.id)).removed : []

    const aggregated = aggregateCatalog(groups)
    // Old caches predate the bundled table: localize at serve time so they pick up
    // Chinese copy without a rebuild; entries whose English text changed stay English.
    const localizedEntries = withBundledZhCopy(aggregated.entries)
    const listed2 = filterBySource(filterEntries(localizedEntries, q), sourceFilter)
    // 台账合并（rc.1）：装过的条目带 `installed`，面板据此显示「已装/可更新」徽章
    const { installs } = readInstalls(config)
    const entries = listed2.map(entry => {
      const record = installs.find(item => String(item.name).toLowerCase() === String(entry.name).toLowerCase())
      if (record === undefined) return { ...entry, installed: null }
      return {
        ...entry,
        installed: {
          mode: record.mode,
          targetRoot: record.targetRoot,
          at: record.at,
          // 同 sha = 装的就是这个版本（短 sha 与 40 位完整值算同一个）；不同即上游推了新 commit
          stale: !sameCommitSha(record.commitSha, entry.commitSha),
          installedSha: record.commitSha,
        },
      }
    })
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
      // 首屏被押后的源：面板据此提示「还有 N 个源待扫」，用户点下拉即单扫那个源
      deferred: [...deferred],
      warming,
      firstScreenSources: FIRST_SCREEN_SOURCES,
      builtinCount: DEFAULT_SOURCES.length,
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
      entry: { ...withBundledZhCopy([known], sourceLabelOf(source))[0], sha256: got.sha256, bytes: got.bytes, auditVerdict: audit.verdict, findings: audit.findings, pending: false },
      content: got.content,
      audit,
    })
  }

  /**
   * 取条目的可安装形状（skill）：SKILL.md + 同目录附属资源（仅在目录树已知时抓，有界）。
   * - manifest 路确实没有文件清单 → 只装 SKILL.md 并明说（`skippedSiblings`），不假装装全。
   * - **列目录失败不降级**：限流/断网时把残缺包当完整包卖比拒装糟多了，直接报错让用户重试。
   * - 单个附属资源抓取失败同样中止（预览未写盘，中止零代价）。
   */
  async function loadSkillBundle(source, entry, adapter, opts = {}) {
    const jobId = opts.jobId ?? null
    const main = await adapter.resolve(source, entry, { fetchImpl })
    if (!main.ok) return { ok: false, reason: main.reason, message: main.message }
    throwIfCanceled(jobId)

    const skill = { name: entry.name, content: main.content, siblings: [] }
    let skippedSiblings = false
    let truncatedSiblings = false

    const listed = await adapter.list(source, { fetchImpl })
    if (!listed.ok) {
      return { ok: false, reason: listed.reason, message: '目录清单抓取失败，无法确定附属资源范围（未落盘，可稍后重试）' }
    }
    if (!Array.isArray(listed.blobs)) {
      // manifest 源：清单里只有条目本身，确实拿不到文件列表
      skippedSiblings = true
    } else {
      const dir = String(entry.pathInRepo).replace(/\/+$/, '')
      const prefix = `${dir}/`
      const all = listed.blobs.filter(path => path.startsWith(prefix) && !/\/skill\.md$/i.test(path))
      const candidates = all.slice(0, BUNDLE_LIMITS.files)
      if (candidates.length < all.length) truncatedSiblings = true
      let spent = main.bytes ?? 0
      let done = 0
      if (jobId !== null) stageJob(jobId, { stage: 'fetch', total: candidates.length })
      for (const path of candidates) {
        throwIfCanceled(jobId)
        if (spent >= BUNDLE_LIMITS.bytes) {
          truncatedSiblings = true
          break
        }
        const got = await fetchText(rawUrl({ owner: source.owner, repo: source.repo, sha: source.commitSha, path }), fetchImpl)
        if (!got.ok) {
          return { ok: false, reason: 'bundle-incomplete', message: `附属资源 ${path} 抓取失败（未落盘，可重试）` }
        }
        spent += got.bytes ?? 0
        done += 1
        skill.siblings.push({ path: path.slice(prefix.length), content: got.value })
        if (jobId !== null) stageJob(jobId, { stage: 'fetch', done, message: path })
      }
    }
    return { ok: true, skill, sha256: main.sha256, bytes: main.bytes, skippedSiblings, truncatedSiblings }
  }

  /** 定位条目（缓存优先，没命中再列一次目录）。 */
  async function locateEntry(source, adapter, name) {
    const cached = readCatalogCache(config, source, { ttlMs: deps.ttlMs, now: now() })
    const hit = cached.entries.find(e => String(e.name).toLowerCase() === String(name).toLowerCase())
    if (hit !== undefined) return { ok: true, entry: hit }
    if (!canFetch) return { ok: false, reason: 'entry-not-found' }
    const listed = await adapter.list(source, { fetchImpl })
    if (!listed.ok) return { ok: false, reason: listed.reason }
    const found = listed.entries.find(e => String(e.name).toLowerCase() === String(name).toLowerCase())
    return found === undefined ? { ok: false, reason: 'entry-not-found' } : { ok: true, entry: found }
  }

  // ---- POST /market/install-preview —— 零写盘，只给判定 + token ----
  async function installPreview(req, res, body) {
    const sourceId = String(body?.sourceId ?? '').trim()
    const name = String(body?.name ?? '').trim()
    const targetSource = String(body?.targetSource ?? 'user-dsh').trim()
    const mode = body?.mode === 'link' ? 'link' : 'copy'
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
    // 远程条目没有本机路径可链：链到上游工作目录等于把「钉死版本」换成浮动 ref（spec 默认 copy）
    if (mode === 'link') {
      sendJson(res, 422, { error: 'mode-unsupported', message: 'GitHub 条目是 commit 快照，无本机路径可链；只能复制安装' })
      return
    }
    if (!canFetch || typeof deps.snapshot !== 'function') {
      sendJson(res, 403, { error: 'fetch-unavailable' })
      return
    }

    const located = await locateEntry(source, adapter, name)
    if (!located.ok) {
      sendJson(res, statusFor(located.reason), { error: located.reason, sourceId, name })
      return
    }
    const bundle = await loadSkillBundle(source, located.entry, adapter)
    if (!bundle.ok) {
      sendJson(res, statusFor(bundle.reason), { error: bundle.reason, sourceId, name, ...(bundle.message ? { message: bundle.message } : {}) })
      return
    }

    const snap = await deps.snapshot()
    const root = snap.roots.find(r => r.source === targetSource)
    if (root === undefined) {
      sendJson(res, 400, { error: 'unknown-target-source', available: snap.roots.map(r => r.source) })
      return
    }
    const preview = previewSkillInstall({
      skills: [bundle.skill], roots: snap.roots, observations: snap.observations, targetSource,
    })
    if (preview.blocked === 'read-only-root') {
      sendJson(res, 403, { error: 'read-only-root' })
      return
    }
    if (preview.blocked !== undefined && preview.blocked !== null) {
      sendJson(res, 409, { error: preview.blocked, message: preview.blockedMessage, placement: preview.placement })
      return
    }
    const row = preview.skills[0]
    if (row.audit.verdict === 'fail') {
      // fail 不发 token：接口与 UI 两道都不给安装按钮
      sendJson(res, 422, { error: 'audit-fail', findings: row.audit.findings, skills: preview.skills })
      return
    }

    const finalName = row.nameValid ? row.name : row.slug
    const previewToken = issuePreviewToken({
      sourceId, name: row.name, pathInRepo: located.entry.pathInRepo, displayName: located.entry.displayName ?? row.name,
      description: located.entry.description ?? '', commitSha: source.commitSha, ref: source.ref,
      sourceLabel: sourceLabelOf(source), sha256: bundle.sha256, bytes: bundle.bytes, targetSource, mode: 'copy', finalName,
      files: ['SKILL.md', ...bundle.skill.siblings.map(f => f.path)],
    })
    diag(config, { action: 'market-install-preview', source: sourceId, name: row.name, targetSource, verdict: row.audit.verdict, bytes: bundle.bytes })
    sendJson(res, 200, {
      ok: true,
      previewToken,
      expiresInMs: PREVIEW_TTL_MS,
      modes: ['copy'],
      mode: 'copy',
      entry: { ...row, finalName, renamed: finalName !== row.name },
      targetRoot: { source: root.source, path: root.path },
      willWrite: ['SKILL.md', ...bundle.skill.siblings.map(f => f.path)],
      skills: preview.skills,
      placement: preview.placement,
      warnings: [
        ...preview.warnings,
        ...(bundle.skippedSiblings ? ['目录清单不可得（manifest 源）：附属资源未抓，只安 SKILL.md'] : []),
        ...(bundle.truncatedSiblings ? ["附属资源超过上限（件数/体积），未全部抓取"] : []),
      ],
      needsConfirm: row.audit.verdict === 'warn',
      sha256: bundle.sha256,
    })
  }

  // ---- POST /market/install-apply —— 复验后落盘 + 写台账 ----
  async function installApply(req, res, body) {
    const token = String(body?.previewToken ?? '')
    const taken = takePreviewToken(token)
    if (!taken.ok) {
      sendJson(res, 409, { error: taken.reason, message: '预览已过期或无效，请重新预览' })
      return
    }
    const p = taken.record
    const { sources } = readSources(config)
    const source = sources.find(s => s.id === p.sourceId)
    if (source === undefined) {
      sendJson(res, 404, { error: 'source-not-found', sourceId: p.sourceId })
      return
    }
    const adapter = adapterForSource(source)
    if (adapter === null || !canFetch || typeof deps.snapshot !== 'function') {
      sendJson(res, 403, { error: 'fetch-unavailable' })
      return
    }

    const key = `${p.sourceId}\u0000${p.name}\u0000${p.targetSource}`
    if (inFlight.has(key)) {
      if (body?.async === true) {
        // 异步模式不去重到别人的 promise 上（那样连 jobId 都给不出来）
        sendJson(res, 409, { error: 'already-running', sourceId: p.sourceId, name: p.name })
        return
      }
      const out = await inFlight.get(key)
      sendJson(res, out.status, { ...out.payload, deduped: true })
      return
    }

    // 异步：远程 copy 安装要打好几次抓取，建 job 后立即返 202，进由面板轮询
    if (body?.async === true) {
      const job = createJob({ kind: 'install', label: `${p.sourceLabel}/${p.name}`, sourceId: p.sourceId, name: p.name })
      if (job === null) {
        sendJson(res, 429, { error: 'too-many-jobs', message: '同时在跑的安装太多了，等一个结束再试' })
        return
      }
      previews.delete(token)
      const run = (async () => {
        try {
          const out = await runApply({ p, source, adapter, confirm: body?.confirm === true, jobId: job.id })
          if (out.payload?.ok === true && typeof deps.invalidate === 'function') deps.invalidate()
          finishJob(job.id, out.payload?.ok === true
            ? { state: 'done', result: out.payload }
            : { state: 'failed', reason: out.payload?.error, message: out.payload?.message, result: out.payload })
          return out
        } catch (error) {
          if (error instanceof JobCanceled) {
            finishJob(job.id, { state: 'canceled', reason: 'canceled', message: '已在写入前取消，盘上零改动' })
            diag(config, { action: 'market-install-apply', source: source.id, name: p.name, ok: false, reason: 'canceled' })
            return { status: 409, payload: { error: 'canceled' } }
          }
          finishJob(job.id, { state: 'failed', reason: 'write-failed', message: String(error?.message ?? error) })
          return { status: 500, payload: { error: 'write-failed', message: String(error?.message ?? error) } }
        } finally {
          inFlight.delete(key)
        }
      })()
      inFlight.set(key, run)
      sendJson(res, 202, { ok: true, jobId: job.id, job: getJob(job.id) })
      return
    }

    const run = runApply({ p, source, adapter, confirm: body?.confirm === true })
    inFlight.set(key, run)
    try {
      const out = await run
      if (out.payload?.ok === true && typeof deps.invalidate === 'function') deps.invalidate()
      sendJson(res, out.status, out.payload)
    } finally {
      inFlight.delete(key)
      previews.delete(token)
    }
  }

  async function runApply({ p, source, adapter, confirm, jobId = null }) {
    const started = Date.now()
    const bundle = await loadSkillBundle(source, { name: p.name, pathInRepo: p.pathInRepo, displayName: p.displayName }, adapter, { jobId })
    if (!bundle.ok) return { status: statusFor(bundle.reason), payload: { error: bundle.reason, ...(bundle.message ? { message: bundle.message } : {}) } }
    stageJob(jobId, { stage: 'audit' })
    // 预览与落盘之间内容变了（上游推送 / 缓存错位）：拒装而不静默采用新内容
    if (bundle.sha256 !== p.sha256) {
      diag(config, { action: 'market-install-apply', source: source.id, name: p.name, ok: false, reason: 'preview-stale' })
      return { status: 409, payload: { error: 'preview-stale', message: '条目内容与预览时不一致（上游已变），请重新预览', expected: p.sha256, actual: bundle.sha256 } }
    }

    const snap = await deps.snapshot()
    const root = snap.roots.find(r => r.source === p.targetSource)
    if (root === undefined) return { status: 400, payload: { error: 'unknown-target-source' } }

    const decision = evaluateSkillForInstall({
      skill: bundle.skill, root, roots: snap.roots, observations: snap.observations, confirm,
    })
    if (!decision.ready) {
      return {
        status: statusFor(decision.reason),
        payload: { error: decision.reason, message: decision.message, ...(decision.findings === undefined ? {} : { findings: decision.findings }) },
      }
    }

    const outcome = installSkill({
      skill: { ...bundle.skill, name: decision.finalName },
      targetDir: decision.targetDir,
    })
    stageJob(jobId, { stage: 'ledger' })
    if (outcome.installed !== true) {
      diag(config, { action: 'market-install-apply', source: source.id, name: p.name, ok: false, reason: outcome.reason })
      return { status: outcome.reason === 'audit-failed' ? 422 : 500, payload: { error: outcome.reason ?? 'install-failed', message: outcome.message, findings: outcome.findings } }
    }

    const files = [
      { path: 'SKILL.md', sha256: bundle.sha256, bytes: bundle.bytes },
      ...bundle.skill.siblings.map(f => ({ path: f.path, sha256: sha256Of(f.content), bytes: Buffer.byteLength(f.content, 'utf8') })),
    ]
    // 只记台账与目标目录：绝不写 enabled/disabled（spec 约束 7）
    const ledger = upsertInstall(config, {
      sourceId: source.id,
      sourceLabel: p.sourceLabel,
      name: decision.finalName,
      displayName: decision.renamed ? p.name : p.displayName,
      commitSha: source.commitSha,
      ref: source.ref,
      mode: 'copy',
      targetRoot: root.source,
      path: decision.targetDir,
      sha256: bundle.sha256,
      skillFingerprint: sha256Of(bundle.skill.content),
      files,
      at: now(),
    })
    diag(config, { action: 'market-install-apply', source: source.id, name: decision.finalName, ok: true, mode: 'copy', targetRoot: root.source, files: files.length, ms: Date.now() - started })
    return {
      status: 200,
      payload: {
        ok: true,
        name: decision.finalName,
        renamed: decision.renamed,
        mode: 'copy',
        targetRoot: root.source,
        targetDir: decision.targetDir,
        written: outcome.files,
        verdict: outcome.verdict,
        sha256: bundle.sha256,
        ledger: ledger.record,
      },
    }
  }

  // ---- GET /market/installs ----
  async function installs(req, res) {
    const { installs: records, rejected } = readInstalls(config)
    const snap = typeof deps.snapshot === 'function' ? await deps.snapshot() : {}
    sendJson(res, 200, { ok: true, takenAt: now(), installs: reconcileInstalls(records, snap), rejected })
  }

  // ---- POST /market/update-check —— 只读 ref→sha，绝不碰盘 ----
  async function updateCheck(req, res, body) {
    const wantSource = String(body?.sourceId ?? '').trim()
    const { sources } = readSources(config)
    const { installs: records, rejected } = readInstalls(config)
    const scoped = wantSource === '' ? records : records.filter(item => item.sourceId === wantSource)
    if (wantSource !== '' && !sources.some(s => s.id === wantSource)) {
      sendJson(res, 404, { error: 'source-not-found', sourceId: wantSource })
      return
    }
    if (scoped.length === 0) {
      sendJson(res, 200, { ok: true, checkedAt: now(), items: [], errors: [], rejected, wrote: false, reason: 'no-installs' })
      return
    }
    if (!canFetch) {
      sendJson(res, 403, { error: 'fetch-unavailable' })
      return
    }

    const errors = []
    const headBySource = new Map()
    for (const record of scoped) {
      if (headBySource.has(record.sourceId)) continue
      const source = sources.find(s => s.id === record.sourceId)
      if (source === undefined) {
        headBySource.set(record.sourceId, { ok: false, reason: 'source-not-found' })
        continue
      }
      headBySource.set(record.sourceId, await headShaOf(source, fetchImpl))
    }

    const items = scoped.map(record => {
      const head = headBySource.get(record.sourceId)
      if (!head.ok) {
        errors.push({ sourceId: record.sourceId, name: record.name, reason: head.reason })
        return {
          name: record.name,
          sourceId: record.sourceId,
          sourceLabel: record.sourceLabel ?? '',
          installedSha: record.commitSha,
          latestSha: null,
          stale: null,
          error: head.reason,
        }
      }
      const cmp = checkUpdate(record.commitSha, head.sha)
      return {
        name: record.name,
        sourceId: record.sourceId,
        sourceLabel: record.sourceLabel ?? '',
        mode: record.mode,
        targetRoot: record.targetRoot,
        installedSha: record.commitSha,
        latestSha: head.sha,
        stale: cmp.ok === true ? cmp.updateAvailable === true : null,
        ...(head.pinned ? { pinned: true } : {}),
      }
    })

    diag(config, { action: 'market-update-check', ok: true, items: items.length, errors: errors.length })
    sendJson(res, 200, {
      ok: true,
      checkedAt: now(),
      total: items.length,
      staleCount: items.filter(item => item.stale === true).length,
      items,
      errors,
      rejected,
      wrote: false,
    })
  }

  // ---- POST /market/uninstall —— 按台账逐文件删 ----
  async function uninstall(req, res, body) {
    const name = String(body?.name ?? '').trim()
    const sourceId = String(body?.sourceId ?? '').trim()
    if (name === '') {
      sendJson(res, 400, { error: 'name-required' })
      return
    }
    const record = sourceId === ''
      ? readInstalls(config).installs.find(item => String(item.name).toLowerCase() === name.toLowerCase()) ?? null
      : findInstall(config, { sourceId, name })
    if (record === null) {
      sendJson(res, 404, { error: 'install-not-found', name, sourceId: sourceId || null })
      return
    }

    const out = uninstallRecord(config, record, { force: body?.force === true, dryRun: body?.dryRun === true })
    if (!out.ok) {
      // 入口已不在盘上（用户手工删了）：台账本来就是孤儿，清掉它才是收口
      if (out.reason === 'target-missing' && body?.dryRun !== true) {
        removeInstall(config, { sourceId: record.sourceId, name: record.name })
        if (typeof deps.invalidate === 'function') deps.invalidate()
        diag(config, { action: 'market-uninstall', name: record.name, ok: true, reason: 'ledger-only' })
        sendJson(res, 200, { ok: true, ledgerOnly: true, name: record.name, message: '目录已不在盘上，只清了台账' })
        return
      }
      diag(config, { action: 'market-uninstall', name: record.name, ok: false, reason: out.reason })
      sendJson(res, statusFor(out.reason), { error: out.reason, message: out.message, kept: out.kept, removed: out.removed })
      return
    }

    if (body?.dryRun === true) {
      sendJson(res, 200, { ok: true, dryRun: true, name: record.name, ...out })
      return
    }

    // 有残留（被人改过的文件没删）时**保留台账**：那条记录是用户事后收尾的唯一线索
    const cleared = out.kept.length === 0
      ? removeInstall(config, { sourceId: record.sourceId, name: record.name })
      : { ok: false, reason: 'kept-files' }
    if (typeof deps.invalidate === 'function') deps.invalidate()
    diag(config, { action: 'market-uninstall', name: record.name, mode: record.mode, ok: true, removed: out.removed.length, kept: out.kept.length, dirRemoved: out.dirRemoved })
    sendJson(res, 200, {
      ok: true,
      name: record.name,
      mode: record.mode,
      removed: out.removed,
      kept: out.kept,
      dirRemoved: out.dirRemoved,
      linkRemoved: out.linkRemoved,
      ledgerRemoved: cleared.ok === true,
      ...(out.kept.length > 0 ? { message: `有 ${out.kept.length} 个文件没删（被人改过或已不在）` } : {}),
    })
  }

  // ---- GET /market/jobs?id= / POST /market/jobs/cancel ----
  async function jobs(req, res) {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const id = (url.searchParams.get('id') ?? '').trim()
    if (id !== '') {
      const job = getJob(id)
      if (job === null) {
        sendJson(res, 404, { error: 'job-not-found', id })
        return
      }
      sendJson(res, 200, { ok: true, job })
      return
    }
    sendJson(res, 200, { ok: true, takenAt: now(), jobs: listJobs() })
  }

  async function jobCancel(req, res, body) {
    const id = String(body?.id ?? '').trim()
    if (id === '') {
      sendJson(res, 400, { error: 'id-required' })
      return
    }
    if (getJob(id) === null) {
      sendJson(res, 404, { error: 'job-not-found', id })
      return
    }
    if (!requestCancel(id)) {
      sendJson(res, 409, { error: 'job-not-running', id, job: getJob(id) })
      return
    }
    sendJson(res, 200, { ok: true, job: getJob(id) })
  }

  return { catalog, item, installPreview, installApply, installs, updateCheck, uninstall, jobs, jobCancel }
}

/** 逐文件 sha256（台账卸载依此逐条删）。 */
function sha256Of(text) {
  return createHash('sha256').update(String(text ?? ''), 'utf8').digest('hex')
}
