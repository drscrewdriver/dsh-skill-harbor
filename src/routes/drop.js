/**
 * 拖入地址 → 预览 / 落盘（rc.2，Phase 2 后半）。
 *
 * 两段式（D5）：`/drop/preview` 只解析 + 审计 + 落点判定，**不落盘**；`/drop/apply` 才写。
 * 覆盖 A（本地目录）/ B（远程 https URL）两形态；C（浏览器 File 树）/ D（zip 拖入）在 rc.4 并入 copy。
 *
 * 五闸（缺一不可，spec §3.5）：
 *  1. 来源：只允许 https + `ALLOWED_HOSTS`；`http:` / `file:` 直接拒；302 跨主机在 apply 下载时再校验
 *  2. 路径：本地目录过 `safePath` + realpath，不得是磁盘根（link 目标另由 validateLinkTarget 管）
 *  3. 内容：`auditSkillText` 先行，`fail` 硬拒（不写盘）、`warn` 需 `confirm:true`
 *  4. 名称：kebab-case（`isValidSkillName`，与宿主候选契约同口径）
 *  5. 落点：`decidePlacement`（rank 遮蔽）+ rc.0 禁用库四键同闸
 *  另有：in-flight 去重（同 src+mode+targetSource 并发只跑一次）、每次写 `appendDiag`。
 *
 * 远程 URL 的预览**不做网络抓取**（避免预览期被打穿 / 测试依赖网络）；下载与审计在 apply 完成。
 */
import { existsSync, statSync, realpathSync, readFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'

import { safePath } from './safe-path.js'
import { sendJson } from './guard.js'
import { appendDiag, diagFile } from './diag.js'
import { collectDirectory } from '../collect/local-dir.js'
import { createLink, validateLinkTarget } from '../collect/link-create.js'
import { isBlockedByDisabled } from '../collect/quarantine.js'
import { isValidSkillName } from '../provider/candidates.js'
import { auditSkillText } from '../audit/rules.js'
import { decidePlacement, installSkill, parseSkillsFromArchive, skillsFromFiles } from '../market/install.js'
import { isAllowedUrl, fetchArchive } from '../market/fetch.js'

/** 模块级 in-flight 去重：同 key 的并发 apply 共享同一 Promise。 */
const inFlight = new Map()

function classify(src) {
  if (typeof src !== 'string' || src.trim() === '') return { error: 'src-required' }
  const s = src.trim()
  if (/^http:\/\//i.test(s)) return { error: 'insecure-scheme' }
  if (/^file:\/\//i.test(s)) return { error: 'scheme-not-allowed' }
  if (/^https:\/\//i.test(s)) return { kind: 'remote-url', url: s }
  return { kind: 'local-path', path: s }
}

/** 从查询串取 src（`?src=` 已在 handler 里解码好）。 */
function statusFor(reason) {
  if (reason === 'too-many-entries' || reason === 'total-too-large' || reason === 'archive-too-large' || reason === 'skill-too-large') return 413
  if (reason === 'shadowed' || reason === 'name-conflict' || reason === 'name-disabled' || reason === 'already-exists') return 409
  if (reason === 'read-only-root') return 403
  return 400
}

/** 一个技能的预览条目。 */
function auditEntry(skill) {
  const audit = auditSkillText(skill.content, { name: skill.name })
  return { name: skill.name, files: (skill.siblings?.length ?? 0), audit: { verdict: audit.verdict, findings: audit.findings } }
}

/** 跨全部根算落点判定，返回 [{targetSource, ok, reason?}]。 */
function placementsFor(skillName, snap) {
  return snap.roots.map(root => {
    const p = decidePlacement({
      skillName, targetRoot: root, allRoots: snap.roots, observations: snap.observations,
    })
    return { targetSource: root.source, ok: p.ok, ...(p.ok ? {} : { reason: p.reason }) }
  })
}

/**
 * 造 preview / apply / history 三个 handler。deps 由 `routes/index.js` 注入，
 * 复用同一份快照缓存与失效钩子。
 *
 * @param {{snapshot:()=>Promise<object>, config:object, logger:object, fetchImpl?:Function}} deps
 */
export function createDropHandlers(deps) {
  const { snapshot, config, logger, invalidate } = deps
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch

  // ---- GET /drop/preview —— 只读，不落盘 ----
  async function preview(req, res) {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const cls = classify(url.searchParams.get('src'))
    if (cls.error) {
      sendError(res, 400, cls.error)
      return
    }
    const snap = await snapshot()

    if (cls.kind === 'remote-url') {
      if (!isAllowedUrl(cls.url)) {
        sendError(res, 400, 'host-not-allowed')
        return
      }
      sendJson(res, 200, {
        kind: 'remote-url',
        resolved: { url: cls.url },
        modes: ['copy'],
        skills: [],
        placement: [],
        warnings: ['远程源在「应用」时才下载并审计；预览不抓取网络'],
      })
      return
    }

    // 本地路径
    const pathCheck = safePath(cls.path)
    if (!pathCheck.ok) {
      sendError(res, 400, pathCheck.reason)
      return
    }
    const abs = resolve(cls.path)
    if (!existsSync(abs)) {
      sendError(res, 400, 'path-not-found')
      return
    }
    let isDir = false
    try {
      isDir = statSync(abs).isDirectory()
    } catch {
      isDir = false
    }

    // 单个 zip 文件 → archive 形态（copy）；本地目录 → 收集
    if (!isDir) {
      sendJson(res, 200, {
        kind: 'archive', resolved: { path: abs }, modes: ['copy'],
        skills: [], placement: [], warnings: ['归档内容在「应用」时解包审计'],
      })
      return
    }

    let collected
    try {
      const raw = collectDirectory(abs)
      const skills = skillsFromFiles(raw.files, { strip: false })
      collected = { skills, skippedSymlinks: raw.skippedSymlinks, totalBytes: raw.totalBytes }
    } catch (error) {
      const code = error?.code ?? 'collect-failed'
      sendError(res, statusFor(code), code)
      return
    }

    const skillEntries = collected.skills.map(auditEntry)
    const primary = collected.skills[0]
    const targetReal = realpathSafe(abs)
    const linkOk = primary && isValidSkillName(basename(targetReal ?? abs)) && validateLinkTarget({ target: abs, roots: snap.roots }).ok

    const warnings = []
    if (collected.skippedSymlinks > 0) warnings.push(`跳过了 ${collected.skippedSymlinks} 个符号链接`)
    const placement = primary ? placementsFor(primary.name, snap) : []
    if (placement.length > 0 && placement.every(p => !p.ok)) warnings.push('所有可写根都会被更强来源遮蔽或冲突')

    sendJson(res, 200, {
      kind: 'local-dir',
      resolved: { name: primary?.name ?? basename(abs), target: targetReal },
      modes: linkOk ? ['link', 'copy'] : ['copy'],
      skills: skillEntries,
      placement,
      warnings,
    })
  }

  // ---- POST /drop/apply —— 落盘 ----
  async function apply(req, res, body) {
    const src = body?.src
    const mode = body?.mode === 'link' ? 'link' : 'copy'
    const targetSource = body?.targetSource ?? 'user-agents'
    const confirm = body?.confirm === true
    const cls = classify(src)
    if (cls.error) {
      sendError(res, 400, cls.error)
      return
    }
    const snap = await snapshot()
    const root = snap.roots.find(r => r.source === targetSource)
    if (root === undefined) {
      sendError(res, 400, 'unknown-target-source')
      return
    }
    if (root.source === 'bundled') {
      sendError(res, 403, 'read-only-root')
      return
    }

    const key = `${cls.kind}\u0000${cls.url ?? cls.path}\u0000${mode}\u0000${targetSource}`
    if (inFlight.has(key)) {
      const out = await inFlight.get(key)
      sendJson(res, out.status, { ...out.payload, deduped: true })
      return
    }
    const run = runApply({ cls, mode, root, snap, confirm, fetchImpl, config, logger })
    inFlight.set(key, run)
    try {
      const out = await run
      if (out.payload?.ok === true && typeof invalidate === 'function') invalidate()
      sendJson(res, out.status, out.payload)
    } finally {
      inFlight.delete(key)
    }
  }

  async function runApply({ cls, mode, root, snap, confirm, fetchImpl, config, logger }) {
    const started = Date.now()
    let skills
    let skippedSymlinks = 0

    if (cls.kind === 'local-path') {
      const pathCheck = safePath(cls.path)
      if (!pathCheck.ok) return { status: 400, payload: { error: pathCheck.reason } }
      const abs = resolve(cls.path)
      if (!existsSync(abs) || !isDirSafe(abs)) return { status: 400, payload: { error: 'path-not-found' } }

      // link 模式：建入口，不碰目标
      if (mode === 'link') {
        const targetReal = realpathSafe(abs)
        const v = validateLinkTarget({ target: abs, roots: snap.roots })
        if (!v.ok) return { status: 400, payload: { error: v.reason } }
        const linkName = basename(targetReal ?? abs)
        if (!isValidSkillName(linkName)) return { status: 400, payload: { error: 'invalid-name' } }
        if (isBlockedByDisabled(root.path, { dirName: linkName, targetRealpath: v.targetReal })) {
          return { status: 409, payload: { error: 'name-disabled' } }
        }
        const outcome = createLink({ target: abs, linkPath: resolve(root.path, linkName), roots: snap.roots })
        if (!outcome.ok) return { status: statusFor(outcome.reason), payload: { error: outcome.reason } }
        appendDiagLocal(config, { action: 'drop-apply', kind: 'local-dir', mode: 'link', name: linkName, verdict: 'ok', ms: Date.now() - started })
        return { status: 200, payload: { ok: true, results: [{ name: linkName, installed: true, mode: 'link', linkPath: outcome.linkPath }] } }
      }

      // copy 模式：本地目录收集（路径保留顶层夹名 → skillsFromFiles 取正确技能名）
      try {
        const raw = collectDirectory(abs)
        skills = skillsFromFiles(raw.files, { strip: false })
        skippedSymlinks = raw.skippedSymlinks
      } catch (error) {
        const code = error?.code ?? 'collect-failed'
        return { status: statusFor(code), payload: { error: code, message: String(error?.message ?? error) } }
      }
    } else {
      // remote-url copy：下载 → 解包（审计仍在写前）
      if (!isAllowedUrl(cls.url)) return { status: 400, payload: { error: 'host-not-allowed' } }
      const fetched = await fetchArchive(cls.url, fetchImpl)
      if (!fetched.ok) return { status: statusFor(fetched.reason), payload: { error: fetched.reason, message: fetched.message } }
      try {
        const parsed = parseSkillsFromArchive(fetched.buffer)
        skills = parsed.skills
        skippedSymlinks = parsed.skippedSymlinks
      } catch (error) {
        const code = error?.code ?? 'archive-invalid'
        return { status: statusFor(code) === 400 ? 400 : statusFor(code), payload: { error: code, message: String(error?.message ?? error) } }
      }
    }

    // 逐技能：名称闸 → 禁用同闸 → 落点 → 审计 → 写
    const results = []
    for (const skill of skills) {
      if (!isValidSkillName(skill.name)) {
        results.push({ name: skill.name, installed: false, reason: 'invalid-name' })
        continue
      }
      if (isBlockedByDisabled(root.path, { name: skill.name, dirName: skill.name })) {
        results.push({ name: skill.name, installed: false, reason: 'name-disabled' })
        continue
      }
      const placement = decidePlacement({ skillName: skill.name, targetRoot: root, allRoots: snap.roots, observations: snap.observations })
      if (!placement.ok) {
        results.push({ name: skill.name, installed: false, reason: placement.reason, message: placement.message })
        continue
      }
      const audit = auditSkillText(skill.content, { name: skill.name })
      if (audit.verdict === 'fail') {
        results.push({ name: skill.name, installed: false, reason: 'audit-fail', findings: audit.findings })
        continue
      }
      if (audit.verdict === 'warn' && !confirm) {
        results.push({ name: skill.name, installed: false, reason: 'needs-confirm', findings: audit.findings })
        continue
      }
      const outcome = installSkill({ skill, targetDir: placement.targetDir })
      results.push({ name: skill.name, ...outcome, mode: 'copy' })
    }

    const installed = results.filter(r => r.installed).length
    appendDiagLocal(config, { action: 'drop-apply', kind: cls.kind, mode, installed, total: results.length, ms: Date.now() - started })
    void logger
    return {
      status: installed > 0 ? 200 : (results.some(r => r.reason === 'audit-fail' || r.reason === 'needs-confirm') ? 422 : 409),
      payload: { ok: installed > 0, skippedSymlinks, results },
    }
  }

  // history 与 apply 共享 runApply 的 in-flight 结果即可；history 只读 diag tail。
  async function history(req, res) {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const limit = Math.min(Number(url.searchParams.get('limit') ?? '20') || 20, 100)
    const items = readDropHistory(config, limit)
    sendJson(res, 200, { items })
  }

  return { preview, apply, history }
}

// ── 小工具 ────────────────────────────────────────────────────────────
function sendError(res, status, error) {
  sendJson(res, status, { error })
}
function isDirSafe(p) {
  try {
    return statSync(p).isDirectory()
  } catch {
    return false
  }
}
function realpathSafe(p) {
  try {
    return realpathSync.native ? realpathSync.native(p) : realpathSync(p)
  } catch {
    return null
  }
}
/** 安全写进 diag（观测失败不影响主流程）。 */
function appendDiagLocal(config, record) {
  try {
    appendDiag(config, { ...record, ts: Date.now() })
  } catch {
    /* 观测失败不影响主流程 */
  }
}

/** 从 diag.jsonl 读最近的 drop-* 记录（行多时只取尾部）。 */
function readDropHistory(config, limit) {
  try {
    const file = diagFile(config)
    if (!existsSync(file)) return []
    const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean)
    const items = []
    for (let i = lines.length - 1; i >= 0 && items.length < limit; i -= 1) {
      try {
        const rec = JSON.parse(lines[i])
        if (typeof rec?.action === 'string' && rec.action.startsWith('drop')) items.push(rec)
      } catch {
        /* 跳过坏行 */
      }
    }
    return items
  } catch {
    return []
  }
}
