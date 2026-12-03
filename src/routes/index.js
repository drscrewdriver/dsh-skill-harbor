/**
 * 路由注册总装 —— 所有 HTTP 入口在这里一次性挂上。
 *
 * 设计要点：
 * - 前缀统一 `/dsh-skill-harbor/api`，写操作全部要求 CSRF 头
 * - 写路由只接受 `snapshot.allowlist` 里的路径（不是请求里带来的任意路径）
 * - 面板席位在 Phase 2 是独立 api + 客户端渲染，不注册 settings tab
 */
import { writeFileSync, renameSync, unlinkSync, existsSync } from 'node:fs'
import { basename } from 'node:path'

import { ROUTE_PREFIX, guarded, sendJson } from './guard.js'
import { buildSnapshot, readSkillBody } from './store.js'
import { watchRoots } from '../collect/watcher.js'
import { collectRoots } from '../collect/roots.js'
import { isAllowedPath, safePath, isSkillMarkdown } from './safe-path.js'
import { FILE_STATE, isWritable } from '../collect/observe.js'
import { extractSkillMeta } from '../collect/frontmatter.js'
import { auditSkillText } from '../audit/rules.js'
import { budgetReport } from '../budget/announcement.js'
import { parseSkillsFromArchive, decidePlacement, installSkill } from '../market/install.js'
import { makeSource, isCommitSha, checkUpdate, applySync } from '../market/source.js'
import { readSources, saveSource } from '../market/store.js'
import { readSettings, writeSettings } from '../settings.js'
import { exportRulePack, importRulePack } from '../audit/ruleset.js'
import { disableLink, enableLink, sweepRebuiltLinks, readDisabled, isLinkPath, removeLink, clearDisabled } from '../collect/disable-link.js'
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

  // ---- 写：禁用/启用链接式技能 ----
  // 禁用 = 把链接改名为 `<name>.disabled`（保留链接、不碰目标），并记 tombstone；
  // 之后外部若重建同名链接，watcher 会自动摘掉新建的那条（见 sweepRebuiltLinks）。
  register('/link/disable', ['POST'], async (req, res, body) => {
    const snap = await snapshot()
    const name = body?.name
    if (typeof name !== 'string' || name === '') {
      sendJson(res, 400, { error: 'name-required' })
      return
    }

    // 只接受本次扫描里真实存在的 linked 条目 —— 防任意路径改名
    const observation = snap.observations.find(
      o => o.name === name && o.fileState === FILE_STATE.LINKED && typeof o.linkPath === 'string',
    )
    if (observation === undefined) {
      sendJson(res, 404, { error: 'link-not-found' })
      return
    }

    const linkPath = observation.linkPath
    const rootPath = linkPath.slice(0, Math.max(0, linkPath.length - name.length - 1))
    if (!isLinkPath(linkPath)) {
      sendJson(res, 409, { error: 'not-a-link' })
      return
    }

    const outcome = disableLink(config, rootPath, name)
    if (!outcome.ok) {
      sendJson(res, outcome.reason === 'permission-denied' ? 403 : 409, { error: outcome.reason })
      return
    }
    invalidate()
    sendJson(res, 200, { ok: true, name, renamedTo: outcome.renamedTo, restored: outcome.restored })
  })

  register('/link/enable', ['POST'], async (req, res, body) => {
    const name = body?.name
    if (typeof name !== 'string' || name === '') {
      sendJson(res, 400, { error: 'name-required' })
      return
    }
    const table = readDisabled(config)
    const entry = table[name]
    if (entry === undefined || typeof entry.rootPath !== 'string') {
      sendJson(res, 404, { error: 'not-disabled' })
      return
    }
    const outcome = enableLink(config, entry.rootPath, name)
    if (!outcome.ok) {
      sendJson(res, 409, { error: outcome.reason })
      return
    }
    invalidate()
    sendJson(res, 200, { ok: true, name, restored: outcome.restored })
  })

  // ---- 写：删除链接式技能（R1，用户 2026-12-04）----
  // 与 /link/disable 的语义区别：禁用 = 改名保留、可恢复；
  // 删除 = 把链接入口整个摘掉。**目标目录绝不碰** —— removeLink 只做
  // isSymbolicLink ? unlinkSync : 非递归 rmdirSync（F7 实测：删 junction
  // 不穿透，目标 SKILL.md 完好）。
  register('/delete-link', ['POST'], async (req, res, body) => {
    const snap = await snapshot()
    const name = body?.name
    if (typeof name !== 'string' || name === '') {
      sendJson(res, 400, { error: 'name-required' })
      return
    }

    // 第一道闸：只接受本次扫描里真实存在的 linked 条目
    const observation = snap.observations.find(
      o => o.name === name && o.fileState === FILE_STATE.LINKED && typeof o.linkPath === 'string',
    )
    if (observation === undefined) {
      sendJson(res, 404, { error: 'link-not-found' })
      return
    }
    // 第二道闸：路径必须在 linkedAllowlist（快照是唯一可信来源）
    if (!snap.linkedAllowlist.has(observation.linkPath)) {
      sendJson(res, 403, { error: 'not-in-allowlist' })
      return
    }
    // 删前现场复检（TOCTOU：扫描后可能被换成真目录）
    if (!isLinkPath(observation.linkPath)) {
      sendJson(res, 409, { error: 'not-a-link' })
      return
    }

    const outcome = removeLink(observation.linkPath)
    if (!outcome.ok) {
      sendJson(res, outcome.reason === 'permission-denied' ? 403 : 409, { error: outcome.reason })
      return
    }
    // 链接已摘 → tombstone 失去载体，清掉防巡检误判（风险4）。
    // 键可能是 frontmatter 名或目录名（禁用改名后两者不同），两个都清。
    clearDisabled(config, name)
    const dirName = basename(observation.linkPath)
    if (dirName !== name) clearDisabled(config, dirName)
    invalidate()
    sendJson(res, 200, { ok: true, name, linkPath: observation.linkPath, targetPreserved: true })
  })

  // ---- 读：当前禁用态清单 ----
  register('/link/disabled', ['GET'], async (req, res) => {
    sendJson(res, 200, { disabled: readDisabled(config) })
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
      const placement = decidePlacement({
        skillName: skill.name,
        targetRoot,
        allRoots: snap.roots,
        observations: snap.observations,
      })
      if (!placement.ok) {
        results.push({ name: skill.name, installed: false, reason: placement.reason, message: placement.message })
        continue
      }
      const outcome = installSkill({ skill, targetDir: placement.targetDir })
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
