/**
 * 路由注册总装 —— 所有 HTTP 入口在这里一次性挂上。
 *
 * 设计要点：
 * - 前缀统一 `/dsh-skill-harbor/api`，写操作全部要求 CSRF 头
 * - 写路由只接受 `snapshot.allowlist` 里的路径（不是请求里带来的任意路径）
 * - 面板席位在 Phase 2 是独立 api + 客户端渲染，不注册 settings tab
 */
import { writeFileSync, renameSync, unlinkSync, existsSync } from 'node:fs'
import { basename, dirname, join, sep } from 'node:path'

import { ROUTE_PREFIX, guarded, sendJson } from './guard.js'
import { buildSnapshot, readSkillBody } from './store.js'
import { watchRoots } from '../collect/watcher.js'
import { collectRoots } from '../collect/roots.js'
import { isAllowedPath, safePath, isSkillMarkdown } from './safe-path.js'
import { FILE_STATE, isWritable } from '../collect/observe.js'
import { extractSkillMeta } from '../collect/frontmatter.js'
import { auditSkillText } from '../audit/rules.js'
import { budgetReport } from '../budget/announcement.js'
import { parseSkillsFromArchive, installSkill } from '../market/install.js'
import { evaluateSkillForInstall } from '../market/preview-skill-install.js'
import { makeSource, isCommitSha, checkUpdate, applySync } from '../market/source.js'
import { readSources, saveSource } from '../market/store.js'
import { seedDefaultSources } from '../market/defaults.js'
import { readSettings, writeSettings } from '../settings.js'
import { exportRulePack, importRulePack } from '../audit/ruleset.js'
import { disableEntry, enableEntry, clearDisabledEntry, sweepRebuiltLinks, readDisabled, isLinkPath, removeLink, stateFile } from '../collect/disable-link.js'
import { migrateLegacyDisabled, collectDisabledAcrossRoots, isBlockedByDisabled, reconcile } from '../collect/quarantine.js'
import { createLink, validateLinkTarget } from '../collect/link-create.js'
import { isValidSkillName } from '../provider/candidates.js'
import { createDropHandlers } from './drop.js'
import { createMarketHandlers } from './market.js'
import { createVaultHandlers } from './vault.js'
import { appendDiag, diagFile } from './diag.js'

function listSources(config) {
  return readSources(config).sources
}

/** 关闭/开启模型的 frontmatter 键。 */
const DISABLE_KEY = 'disable-model-invocation'

/** 在正文里切换 `disable-model-invocation`，保留其余内容原样。 */
export function setModelInvocation(text, enabled) {
  const line = enabled ? 'false' : 'true'
  const prefixed = /^(---\r?\n)([\s\S]*?)(\r?\n---)/.exec(text)

  if (prefixed === null) {
    // 没有 frontmatter：新建一个
    return `---\n${DISABLE_KEY}: ${line}\n---\n${text}`
  }

  const head = prefixed[2]
  const entry = `${DISABLE_KEY}: ${line}`
  const existing = new RegExp(`^${DISABLE_KEY}\\s*:.*$`, 'm')

  const nextHead = existing.test(head)
    ? head.replace(existing, entry)
    : `${head}${head.trim() === '' ? '' : '\n'}${entry}`

  return `${prefixed[1]}${nextHead}${prefixed[3]}${text.slice(prefixed[0].length)}`
}

/** 原子写：先写临时文件再 rename，避免半截文件。 */
function atomicWrite(path, content) {
  const temp = `${path}.harbor-tmp-${process.pid}`
  writeFileSync(temp, content, 'utf8')
  try {
    renameSync(temp, path)
  } catch (error) {
    try {
      if (existsSync(temp)) unlinkSync(temp)
    } catch {
      /* ignore */
    }
    throw error
  }
}

/**
 * 注册全部路由。
 * @param {object} ctx
 * @param {object} config
 * @param {object} [deps] 注入点（便于单测不依赖真实 webServer）
 */
export function registerRoutes(ctx, config = {}, deps = {}) {
  const webServer = deps.webServer ?? ctx.webServer
  if (webServer === undefined || webServer === null || typeof webServer.register !== 'function') {
    // 兜底：正常路径由 apply() 的动态注入保证 webServer 就绪（纯 CLI 根本不会进来）。
    // 单测可传 deps.webServer 绕过；形状不符时安静跳过，provider 仍然工作。
    return () => {}
  }

  const logger = ctx?.logger ?? console
  const disposers = []

  /**
   * 内置源：路由挂载时试种一次（`market/defaults.js` 口径：只在 `sources.json` 不存在时写）。
   *
   * 放在这里而不是 `apply()`：`apply` 被契约测试直接拿假 ctx 调用（`provider-contract`、
   * `phase5b-inject`），在那里种源会把**开发者真实 ~/.dsh** 写脏。路由挂载意味着一个真宿主
   * 真的在跑，才配得到「首启内容」。失败绝不影响路由（没网/只读盘时静默跳过）。
   */
  try {
    const seeded = seedDefaultSources(config)
    if (seeded.seeded) logger.info?.(`[dsh-skill-harbor] 内置源已写入 ${seeded.added.length} 条: ${seeded.added.join(', ')}`)
  } catch (error) {
    logger.warn?.('[dsh-skill-harbor] default sources seed skipped', error)
  }

  /**
   * 快照缓存：watcher 代数 + TTL 双判据。
   *
   * - 有 watcher 时：代数变了立刻失效（增量感知），代数不变则可长期复用。
   * - watcher 降级（目录不存在 / 平台不支持 recursive）时：回落到 TTL。
   * - 写操作后显式 invalidate（本地写不经过文件事件，等不到 watcher）。
   */
  let cached = null
  let cacheAt = 0
  let cachedGeneration = -1
  const CACHE_MS = 1500

  const snapshot = async () => {
    const now = Date.now()
    const generation = watcherState === null ? -1 : watcherState.generation()

    if (cached !== null) {
      if (watcherState === null) {
        if (now - cacheAt < CACHE_MS) return cached
      } else if (generation === cachedGeneration) {
        return cached
      }
    }

    const registrySummaries = typeof ctx?.skills?.list === 'function' ? await ctx.skills.list() : []
    cached = buildSnapshot(config, registrySummaries)
    cacheAt = now
    cachedGeneration = generation
    return cached
  }
  const invalidate = () => {
    cached = null
    cacheAt = 0
    cachedGeneration = -1
  }

  // watcher：任何目录变动 → 代数 +1 → 下次请求重扫
  // 顺带跑「重建即清理」：外部若把我们禁用过的链接重新建回来，这里立刻摘掉新建那条
  // （只删链接本身，不碰目标；`.disabled` 版本保持不动）。
  let watcherState = null
  let initialRoots = []
  try {
    initialRoots = collectRoots({
      cwd: config.cwd ?? process.cwd(),
      dshHome: config.dshHome,
      agentsHome: config.agentsHome,
      customSkillDirs: config.customSkillDirs ?? [],
      bundledSkillDir: config.bundledSkillDir,
    })
    // 启动一次性迁移（rc.0）：旧 `<name>.disabled` 改名尾巴 + 旧 disabled.json tombstone
    // → 搬进 `<root>/.disabled/`；旧 disabled.json 封存为 .bak 不再写。随后各根 reconcile
    // 以磁盘对齐 INDEX。幂等：二次启动源已不在 → 无写入。
    try {
      const legacyTable = readDisabled(config)
      migrateLegacyDisabled(config, initialRoots, {
        tableFor: rootPath => Object.fromEntries(
          Object.entries(legacyTable).filter(([, e]) => e && e.rootPath === rootPath),
        ),
        legacyStatePath: stateFile,
      })
      for (const root of initialRoots) reconcile(root.path)
    } catch (error) {
      logger.warn?.('[dsh-skill-harbor] legacy disable migration skipped', error)
    }
    const onRootsChanged = () => {
      invalidate()
      for (const root of initialRoots) {
        try {
          const swept = sweepRebuiltLinks(config, root.path)
          if (swept.cleaned.length > 0) {
            logger.warn?.('[dsh-skill-harbor] re-disabled rebuilt link(s)', swept.cleaned.join(', '))
            invalidate()
          }
        } catch {
          /* 巡检失败不影响 watcher */
        }
      }
    }
    watcherState = watchRoots(initialRoots, onRootsChanged)
    // 启动即巡检一次：覆盖「上次退出后、这次启动前」被重建的情况
    try {
      for (const root of initialRoots) sweepRebuiltLinks(config, root.path)
    } catch {
      /* ignore */
    }
  } catch (error) {
    logger.warn?.('[dsh-skill-harbor] watcher unavailable, falling back to TTL', error)
  }

  const register = (path, methods, handler) => {
    const dispose = webServer.register({
      kind: 'handler',
      path: `${ROUTE_PREFIX}${path}`,
      auth: 'required',
      handler: guarded(ctx, { methods }, handler),
    })
    disposers.push(dispose)
  }

  // ---- 读：列表 ----
  register('/list', ['GET'], async (req, res) => {
    const snap = await snapshot()
    sendJson(res, 200, {
      takenAt: snap.takenAt,
      skills: snap.observations.map(observation => ({
        name: observation.name,
        description: observation.description,
        source: observation.source,
        rank: observation.rank,
        fileState: observation.fileState,
        modelInvocable: observation.modelInvocable,
        announcementChars: observation.announcementChars,
        shadowedBy: observation.shadowedBy ?? null,
        // 只有 editable 才暴露 path，且可写
        path: observation.fileState === FILE_STATE.EDITABLE ? observation.path : null,
        writable: isWritable(observation),
        // 链接态：暴露链接自身路径与目标，供 UI 展示「它指向哪」并给禁用按钮。
        // writable 恒 false（绝不跟随写入目标）；canDisable 表示可改名禁用。
        ...observation.fileState === FILE_STATE.LINKED
          ? {
            linkPath: observation.linkPath ?? null,
            linkTarget: observation.linkTarget ?? null,
            linkBroken: observation.linkBroken === true,
            canDisable: typeof observation.linkPath === 'string',
          }
          : {},
      })),
      duplicates: snap.duplicates.map(group => ({
        name: group.name,
        count: group.count,
        winner: group.winner === null ? null : { source: group.winner.source, rank: group.winner.rank },
      })),
      totals: {
        all: snap.observations.length,
        editable: snap.observations.filter(o => o.fileState === FILE_STATE.EDITABLE).length,
        providerFile: snap.observations.filter(o => o.fileState === FILE_STATE.PROVIDER_FILE).length,
        virtual: snap.observations.filter(o => o.fileState === FILE_STATE.VIRTUAL).length,
        linked: snap.observations.filter(o => o.fileState === FILE_STATE.LINKED).length,
        shadowed: snap.observations.filter(o => o.shadowedBy !== undefined).length,
      },
    })
  })

  // ---- 禁用/恢复/清理（rc.0：入口 move 进 `<root>/.disabled/`，非改名）----
  /** 从一个 linked/editable 观测反推磁盘入口（root 必须已被 collectRoots 枚举）。 */
  const resolveEntry = (snap, observation) => {
    if (observation.fileState === FILE_STATE.LINKED && typeof observation.linkPath === 'string') {
      const entryPath = observation.linkPath
      const rootPath = dirname(entryPath)
      return { entryPath, rootPath, dirName: basename(entryPath), isLink: true }
    }
    if (observation.fileState === FILE_STATE.EDITABLE && typeof observation.path === 'string') {
      const isPkg = basename(observation.path).toLowerCase() === 'skill.md'
      const entryPath = isPkg ? dirname(observation.path) : observation.path
      const rootPath = dirname(entryPath)
      if (!snap.roots.some(r => r.path === rootPath)) return null
      return { entryPath, rootPath, dirName: basename(entryPath), isLink: false }
    }
    return null
  }
  const readOnlyRoot = (snap, rootPath) => {
    const r = snap.roots.find(item => item.path === rootPath)
    return r !== undefined && r.source === 'bundled'
  }

  // 禁用：把入口整体 move 进 `.disabled/`；linked 与 copy（editable 目录包）统一走这条。
  register('/link/disable', ['POST'], async (req, res, body) => {
    const snap = await snapshot()
    const name = body?.name
    if (typeof name !== 'string' || name === '') {
      sendJson(res, 400, { error: 'name-required' })
      return
    }
    // 只接受本次扫描真实存在的 linked / editable 条目（防任意路径）
    const observation = snap.observations.find(
      o => o.name === name && (o.fileState === FILE_STATE.LINKED || o.fileState === FILE_STATE.EDITABLE),
    )
    if (observation === undefined) {
      sendJson(res, 404, { error: 'entry-not-found' })
      return
    }
    const loc = resolveEntry(snap, observation)
    if (loc === null) {
      sendJson(res, 409, { error: observation.fileState === FILE_STATE.LINKED ? 'not-a-link' : 'root-not-resolved' })
      return
    }
    if (readOnlyRoot(snap, loc.rootPath)) {
      sendJson(res, 403, { error: 'read-only-root' }) // A9 / F6：只读根绝不造 .disabled
      return
    }
    if (loc.isLink && !isLinkPath(loc.entryPath)) {
      sendJson(res, 409, { error: 'not-a-link' }) // TOCTOU 复检
      return
    }
    const outcome = disableEntry(config, loc.rootPath, loc.dirName, { name })
    if (!outcome.ok) {
      sendJson(res, outcome.reason === 'permission-denied' ? 403 : 409, { error: outcome.reason })
      return
    }
    invalidate()
    appendDiag(config, { action: 'disable', name, dirName: loc.dirName, rootPath: loc.rootPath, mode: outcome.entry?.mode })
    sendJson(res, 200, { ok: true, name, movedTo: outcome.movedTo, fingerprint: outcome.fingerprint ?? null, restored: outcome.restored })
  })

  // 恢复：从 `.disabled/` move 回根第一层。禁用条目按 name/dirName 跨根定位。
  register('/link/enable', ['POST'], async (req, res, body) => {
    const name = body?.name
    if (typeof name !== 'string' || name === '') {
      sendJson(res, 400, { error: 'name-required' })
      return
    }
    const snap = await snapshot()
    const entries = collectDisabledAcrossRoots(snap.roots)
    const lc = name.toLowerCase()
    const found = entries.find(e => String(e.name).toLowerCase() === lc || String(e.dirName).toLowerCase() === lc)
    if (found === undefined || typeof found.rootPath !== 'string') {
      sendJson(res, 404, { error: 'not-disabled' })
      return
    }
    const outcome = enableEntry(config, found.rootPath, found.dirName)
    if (!outcome.ok) {
      sendJson(res, outcome.reason === 'permission-denied' ? 403 : 409, { error: outcome.reason })
      return
    }
    invalidate()
    appendDiag(config, { action: 'enable', name, dirName: found.dirName, rootPath: found.rootPath })
    sendJson(res, 200, { ok: true, name, restored: outcome.restored })
  })

  // ---- 写：删除链接式技能（R1）——与禁用区别：删除是整个摘掉入口，不搬进禁用库 ----
  // 目标目录绝不碰：removeLink 只做 isSymbolicLink ? unlinkSync : 非递归 rmdirSync。
  register('/delete-link', ['POST'], async (req, res, body) => {
    const snap = await snapshot()
    const name = body?.name
    if (typeof name !== 'string' || name === '') {
      sendJson(res, 400, { error: 'name-required' })
      return
    }
    const observation = snap.observations.find(
      o => o.name === name && o.fileState === FILE_STATE.LINKED && typeof o.linkPath === 'string',
    )
    if (observation === undefined) {
      sendJson(res, 404, { error: 'link-not-found' })
      return
    }
    if (!snap.linkedAllowlist.has(observation.linkPath)) {
      sendJson(res, 403, { error: 'not-in-allowlist' })
      return
    }
    if (!isLinkPath(observation.linkPath)) {
      sendJson(res, 409, { error: 'not-a-link' })
      return
    }
    const outcome = removeLink(observation.linkPath)
    if (!outcome.ok) {
      sendJson(res, outcome.reason === 'permission-denied' ? 403 : 409, { error: outcome.reason })
      return
    }
    invalidate()
    appendDiag(config, { action: 'delete-link', name, linkPath: observation.linkPath })
    sendJson(res, 200, { ok: true, name, linkPath: observation.linkPath, targetPreserved: true })
  })

  // ---- 写：创建链接入口（rc.1，delete-link 的对偶）----
  // body: { target, targetSource?, name? } —— 只建一个重解析点，目标零写入；
  // 目标必须含 SKILL.md、不在任何根内、非磁盘根；同名已存 → 409；创建侧同闸。
  register('/link/create', ['POST'], async (req, res, body) => {
    const snap = await snapshot()
    const target = body?.target
    const targetSource = body?.targetSource ?? 'user-dsh'
    if (typeof target !== 'string' || target === '') {
      sendJson(res, 400, { error: 'target-required' })
      return
    }
    const root = snap.roots.find(r => r.source === targetSource)
    if (root === undefined) {
      sendJson(res, 400, { error: 'unknown-target-source', available: snap.roots.map(r => r.source) })
      return
    }
    if (root.source === 'bundled') {
      sendJson(res, 403, { error: 'read-only-root' })
      return
    }
    const v = validateLinkTarget({ target, roots: snap.roots })
    if (!v.ok) {
      sendJson(res, 400, { error: v.reason })
      return
    }
    const linkName = typeof body?.name === 'string' && body.name !== '' ? body.name : basename(v.targetReal)
    if (!isValidSkillName(linkName)) {
      sendJson(res, 400, { error: 'invalid-name', message: '技能名必须 kebab-case（与宿主候选契约同口径）' })
      return
    }
    const blocked = isBlockedByDisabled(root.path, { dirName: linkName, targetRealpath: v.targetReal })
    if (blocked !== null) {
      sendJson(res, 409, { error: 'name-disabled' })
      return
    }
    const linkPath = join(root.path, linkName)
    const outcome = createLink({ target, linkPath, roots: snap.roots })
    if (!outcome.ok) {
      const status = outcome.reason === 'name-conflict' ? 409
        : outcome.reason === 'symlink-permission' ? 403
        : 409
      sendJson(res, status, { error: outcome.reason })
      return
    }
    invalidate()
    appendDiag(config, { action: 'link-create', target: v.targetReal, linkPath, rootPath: root.path })
    sendJson(res, 200, { ok: true, linkPath, target: v.targetReal, name: linkName })
  })

  // ---- 禁用库：GET 跨根聚合清单 / DELETE 永久清掉一条禁用条目 ----
  register('/link/disabled', ['GET', 'DELETE'], async (req, res, body, method) => {
    if (method === 'GET') {
      const snap = await snapshot()
      sendJson(res, 200, { disabled: collectDisabledAcrossRoots(snap.roots) })
      return
    }
    const name = body?.name
    if (typeof name !== 'string' || name === '') {
      sendJson(res, 400, { error: 'name-required' })
      return
    }
    const snap = await snapshot()
    const entries = collectDisabledAcrossRoots(snap.roots)
    const lc = name.toLowerCase()
    const found = entries.find(e => String(e.name).toLowerCase() === lc || String(e.dirName).toLowerCase() === lc)
    if (found === undefined || typeof found.rootPath !== 'string') {
      sendJson(res, 404, { error: 'not-disabled' })
      return
    }
    if (!existsSync(found.rootPath)) {
      sendJson(res, 409, { error: 'root-missing' })
      return
    }
    const outcome = clearDisabledEntry(config, found.rootPath, found.dirName)
    if (!outcome.ok) {
      sendJson(res, outcome.reason === 'permission-denied' ? 403 : 409, { error: outcome.reason })
      return
    }
    invalidate()
    appendDiag(config, { action: 'clear-disabled', name, dirName: found.dirName, rootPath: found.rootPath, mode: found.mode })
    sendJson(res, 200, { ok: true, name })
  })

  // ---- 读：单技能正文 ----
  register('/read', ['GET'], async (req, res) => {
    const snap = await snapshot()
    const url = new URL(req.url ?? '/', 'http://localhost')
    const target = url.searchParams.get('path')

    const allowed = isAllowedPath(target, snap.allowlist)
    if (!allowed.ok) {
      sendJson(res, 403, { error: allowed.reason })
      return
    }
    const body = readSkillBody(target, snap.allowlist)
    if (!body.ok) {
      sendJson(res, 404, { error: body.reason })
      return
    }
    sendJson(res, 200, { path: target, content: body.content, meta: extractSkillMeta(body.content) })
  })

  // ---- 写：启停模型调用 ----
  register('/set-enabled', ['POST'], async (req, res, body) => {
    const snap = await snapshot()
    const target = body?.path
    const enabled = body?.enabled

    if (typeof enabled !== 'boolean') {
      sendJson(res, 400, { error: 'enabled-must-be-boolean' })
      return
    }
    const allowed = isAllowedPath(target, snap.allowlist)
    if (!allowed.ok) {
      sendJson(res, 403, { error: allowed.reason })
      return
    }
    if (!isSkillMarkdown(target)) {
      sendJson(res, 400, { error: 'not-a-skill-markdown' })
      return
    }

    try {
      const current = readSkillBody(target, snap.allowlist)
      if (!current.ok) {
        sendJson(res, 404, { error: current.reason })
        return
      }
      atomicWrite(target, setModelInvocation(current.content, enabled))
      invalidate()
      sendJson(res, 200, { ok: true, path: target, enabled })
    } catch (error) {
      logger.warn?.('[dsh-skill-harbor] set-enabled failed', error)
      sendJson(res, 500, { error: 'write-failed', message: String(error?.message ?? error) })
    }
  })

  // ---- 写：整体更新正文 ----
  register('/update', ['POST'], async (req, res, body) => {
    const snap = await snapshot()
    const target = body?.path
    const content = body?.content

    if (typeof content !== 'string') {
      sendJson(res, 400, { error: 'content-must-be-string' })
      return
    }
    const allowed = isAllowedPath(target, snap.allowlist)
    if (!allowed.ok) {
      sendJson(res, 403, { error: allowed.reason })
      return
    }
    if (!isSkillMarkdown(target)) {
      sendJson(res, 400, { error: 'not-a-skill-markdown' })
      return
    }

    try {
      atomicWrite(target, content)
      invalidate()
      sendJson(res, 200, { ok: true, path: target })
    } catch (error) {
      logger.warn?.('[dsh-skill-harbor] update failed', error)
      sendJson(res, 500, { error: 'write-failed', message: String(error?.message ?? error) })
    }
  })

  // ---- 写：删除 ----
  register('/delete', ['POST'], async (req, res, body) => {
    const snap = await snapshot()
    const target = body?.path

    const allowed = isAllowedPath(target, snap.allowlist)
    if (!allowed.ok) {
      sendJson(res, 403, { error: allowed.reason })
      return
    }
    if (!isSkillMarkdown(target)) {
      sendJson(res, 400, { error: 'not-a-skill-markdown' })
      return
    }

    try {
      unlinkSync(target)
      invalidate()
      sendJson(res, 200, { ok: true, path: target })
    } catch (error) {
      logger.warn?.('[dsh-skill-harbor] delete failed', error)
      sendJson(res, 500, { error: 'delete-failed', message: String(error?.message ?? error) })
    }
  })

  // ---- 读：审计全量 ----
  register('/audit', ['GET'], async (req, res) => {
    const snap = await snapshot()
    const results = []
    for (const observation of snap.observations) {
      if (observation.fileState !== FILE_STATE.EDITABLE) {
        // provider-file / virtual 没有可信路径 → 明确是 skipped，不是 ok
        results.push({
          name: observation.name,
          source: observation.source,
          fileState: observation.fileState,
          verdict: 'skipped',
          reason: observation.fileState === FILE_STATE.PROVIDER_FILE
            ? 'file-exists-but-not-scanned'
            : 'no-instruction-file',
          findings: [],
        })
        continue
      }
      const body = readSkillBody(observation.path, snap.allowlist)
      if (!body.ok) {
        results.push({
          name: observation.name,
          source: observation.source,
          fileState: observation.fileState,
          verdict: 'skipped',
          reason: body.reason,
          findings: [],
        })
        continue
      }
      const audit = auditSkillText(body.content, { name: observation.name })
      results.push({
        name: observation.name,
        source: observation.source,
        fileState: observation.fileState,
        verdict: audit.verdict,
        findings: audit.findings,
        stats: audit.stats,
      })
    }

    sendJson(res, 200, {
      takenAt: snap.takenAt,
      totals: {
        ok: results.filter(r => r.verdict === 'ok').length,
        warn: results.filter(r => r.verdict === 'warn').length,
        fail: results.filter(r => r.verdict === 'fail').length,
        skipped: results.filter(r => r.verdict === 'skipped').length,
      },
      results,
    })
  })

  // ---- 读：字符预算 ----
  register('/budget', ['GET'], async (req, res) => {
    const snap = await snapshot()
    sendJson(res, 200, { takenAt: snap.takenAt, ...budgetReport(snap.observations) })
  })

  // ---- 写：导入归档 ----
  register('/import', ['POST'], async (req, res, body) => {
    const snap = await snapshot()
    const archiveBase64 = body?.archive
    const targetSource = body?.targetSource ?? 'user-dsh'

    if (typeof archiveBase64 !== 'string' || archiveBase64 === '') {
      sendJson(res, 400, { error: 'archive-required' })
      return
    }

    let buffer
    try {
      buffer = Buffer.from(archiveBase64, 'base64')
    } catch {
      sendJson(res, 400, { error: 'invalid-base64' })
      return
    }

    const targetRoot = snap.roots.find(root => root.source === targetSource)
    if (targetRoot === undefined) {
      sendJson(res, 400, {
        error: 'unknown-target-source',
        available: snap.roots.map(root => root.source),
      })
      return
    }

    let parsed
    try {
      parsed = parseSkillsFromArchive(buffer)
    } catch (error) {
      const code = error?.code ?? 'archive-invalid'
      const status = code === 'archive-too-large' || code === 'too-many-entries' || code === 'total-too-large' ? 413
        : code === 'encrypted-entry' ? 422
        : 400
      sendJson(res, status, { error: code, message: String(error?.message ?? error) })
      return
    }

    const results = []
    for (const skill of parsed.skills) {
      // 判定链路与 drop/市场共用同一内核（`0.9.0-rc.1`）：名字闸 → 禁用同闸 → 落点 → 审计
      const decision = evaluateSkillForInstall({
        skill, root: targetRoot, roots: snap.roots, observations: snap.observations, confirm: true, slug: false,
      })
      if (!decision.ready) {
        results.push({
          name: skill.name, installed: false, reason: decision.reason,
          ...(decision.message === undefined ? {} : { message: decision.message }),
          ...(decision.findings === undefined ? {} : { findings: decision.findings }),
        })
        continue
      }
      const outcome = installSkill({ skill, targetDir: decision.targetDir })
      results.push({ name: skill.name, ...outcome })
    }

    const installedCount = results.filter(r => r.installed).length
    if (installedCount > 0) invalidate()

    sendJson(res, installedCount > 0 ? 200 : 422, {
      ok: installedCount > 0,
      skippedSymlinks: parsed.skippedSymlinks,
      totalBytes: parsed.totalBytes,
      results,
    })
  })

  // ---- 市场：列出已登记仓库源 ----
  register('/market/sources', ['GET'], async (req, res) => {
    sendJson(res, 200, { sources: listSources(config) })
  })

  // ---- 市场：登记一个仓库源（钉 commit） ----
  register('/market/add-source', ['POST'], async (req, res, body) => {
    const { owner, repo, ref, commitSha } = body ?? {}
    if (typeof owner !== 'string' || typeof repo !== 'string') {
      sendJson(res, 400, { error: 'owner-and-repo-required' })
      return
    }
    if (!isCommitSha(commitSha)) {
      // 浮动 ref 拒绝入库：必须先解析成 sha
      sendJson(res, 400, { error: 'commit-sha-required', message: '仓库源必须钉死 commitSha，不接受浮动 ref' })
      return
    }
    const source = makeSource({ owner, repo, ref: ref ?? 'HEAD', commitSha })
    const saved = saveSource(config, source)
    sendJson(res, 200, { ok: true, source: saved })
  })

  // ---- 市场：检查更新（只读，不落盘） ----
  register('/market/check', ['POST'], async (req, res, body) => {
    const { id, remoteSha } = body ?? {}
    const source = listSources(config).find(item => item.id === id)
    if (source === undefined) {
      sendJson(res, 404, { error: 'source-not-found' })
      return
    }
    const result = checkUpdate(source.commitSha, remoteSha)
    if (!result.ok) {
      sendJson(res, 400, { error: result.reason })
      return
    }
    sendJson(res, 200, { ok: true, source: source.id, ...result })
  })

  // ---- 市场：同步到钉住的远端 sha ----
  register('/market/sync', ['POST'], async (req, res, body) => {
    const { id, remoteSha } = body ?? {}
    const source = listSources(config).find(item => item.id === id)
    if (source === undefined) {
      sendJson(res, 404, { error: 'source-not-found' })
      return
    }
    const result = applySync(source, remoteSha)
    if (!result.ok) {
      sendJson(res, 400, { error: result.reason })
      return
    }
    saveSource(config, result.source)
    sendJson(res, 200, { ok: true, changed: result.changed, source: result.source })
  })

  // ---- 偏好：GET 读 / POST 部分更新 ----
  // 同一路径只能注册一次（宿主按绝对路径去重），方法在这里分派。
  register('/settings', ['GET', 'POST'], async (req, res, body, method) => {
    if (method === 'GET') {
      const { settings, degraded, reason } = readSettings(config)
      sendJson(res, 200, { settings, degraded, ...(reason === undefined ? {} : { reason }) })
      return
    }
    try {
      const next = writeSettings(config, body ?? {})
      sendJson(res, 200, { ok: true, settings: next })
    } catch (error) {
      logger.warn?.('[dsh-skill-harbor] settings write failed', error)
      sendJson(res, 500, { error: 'write-failed', message: String(error?.message ?? error) })
    }
  })

  // ---- 诊断：client 半上报（排查设置卡不出现）----
  // client 拿不到 slots / 注册成功 / 注册失败都在这里落一行 JSONL。
  // 宿主只在崩溃时抓 renderer console，正常运行时这是唯一可查通道。
  // 同一路径只能注册一次（宿主按绝对路径去重），方法在这里分派。
  register('/diag', ['GET', 'POST'], async (req, res, body, method) => {
    if (method === 'GET') {
      sendJson(res, 200, { file: diagFile(config) })
      return
    }
    const record = body !== null && typeof body === 'object' ? body : {}
    appendDiag(config, record)
    sendJson(res, 200, { ok: true })
  })

  // ---- 规则包：导出 ----
  register('/rules/export', ['GET'], async (req, res) => {
    sendJson(res, 200, exportRulePack({ plugin: 'dsh-skill-harbor' }))
  })

  // ---- 规则包：回灌 ----
  register('/rules/import', ['POST'], async (req, res, body) => {
    const result = importRulePack(body)
    sendJson(res, result.ok ? 200 : 422, result)
  })

  // ---- 拖入地址：预览 / 应用 / 历史（rc.2）----
  const drop = createDropHandlers({ snapshot, config, logger, invalidate, fetchImpl: deps.fetchImpl })
  register('/drop/preview', ['GET', 'POST'], drop.preview)
  register('/drop/apply', ['POST'], drop.apply)
  register('/drop/history', ['GET'], drop.history)

  // ---- 市场：目录浏览（rc.0）+ 预览/安装/台账（rc.1）----
  // 旧四个 `/market/{sources,add-source,check,sync}` 暂留本文件（只读源台账，行为未变），
  // 带写入的 preview/apply/installs 在 `routes/market.js` 工厂里。
  const market = createMarketHandlers({ config, logger, fetchImpl: deps.fetchImpl, snapshot, invalidate, ...(deps.market ?? {}) })
  register('/market/catalog', ['GET'], market.catalog)
  register('/market/item', ['GET'], market.item)
  register('/market/install-preview', ['POST'], market.installPreview)
  register('/market/install-apply', ['POST'], market.installApply)
  register('/market/installs', ['GET'], market.installs)
  // `rc.2`：更新检查（只读）/ 按台账卸载 / 长任务进度与取消
  register('/market/update-check', ['POST'], market.updateCheck)
  register('/market/uninstall', ['POST'], market.uninstall)
  register('/market/jobs', ['GET'], market.jobs)
  register('/market/jobs/cancel', ['POST'], market.jobCancel)

  // ---- 统筹 Vault：只读矩阵（rc.0）+ 收编 preview/apply/rollback（rc.1）----
  const vault = createVaultHandlers({ snapshot, config, logger, invalidate }, deps.vault)
  register('/vault/matrix', ['GET'], vault.matrix)
  register('/vault/adopt/preview', ['POST'], vault.adoptPreview)
  register('/vault/adopt/apply', ['POST'], vault.adoptApply)
  register('/vault/adopt/rollback', ['POST'], vault.adoptRollback)

  return () => {
    if (watcherState !== null) {
      watcherState.close()
      watcherState = null
    }
    for (const dispose of disposers) {
      try {
        dispose()
      } catch {
        /* ignore */
      }
    }
    disposers.length = 0
  }
}

export { ROUTE_PREFIX, safePath }
