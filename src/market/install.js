/**
 * 导入安装器 —— 把归档里的技能落到正确的根，或在更弱的根上明确拒绝。
 *
 * 顺序（不可调换）：
 *   解包 → 审计四步 → 落点判定（rank 遮蔽） → 写
 *
 * 「审计先行」是关键：先落盘再审计等于把恶意文件写进用户磁盘，
 * 哪怕随后删掉也留下过时间窗。
 */
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { basename, dirname, join, posix } from 'node:path'

import { extractTextFiles, stripCommonPrefix, IMPORT_LIMITS, ZipError } from './zip.js'
import { collectDirectory } from '../collect/local-dir.js'
import { auditSkillText } from '../audit/rules.js'
import { safePath, MAX_SEGMENTS } from '../routes/safe-path.js'
import { rankOf } from '../collect/ranks.js'

/**
 * 从一组 `{ name(相对路径), content }` 造出技能数组（每个含 SKILL.md 的目录一个技能）。
 * 归档与本地目录两条通路共用这里，保证拒收/分组口径一致。
 * @param {Array<{name:string,content:string}>} files
 * @param {{strip?:boolean}} [opts] strip=true 时先削公共前缀（ZIP 顶层夹）
 */
export function skillsFromFiles(files, opts = {}) {
  const { strip = true } = opts
  const stripped = strip ? stripCommonPrefix(files.map(f => f.name)) : files.map(f => f.name)
  const byDir = new Map()

  for (let i = 0; i < files.length; i += 1) {
    const path = stripped[i]
    const content = files[i].content
    if (!path.toLowerCase().endsWith('skill.md')) continue

    const dir = posix.dirname(path)
    const name = dir === '.' ? basename(dirname(path)) : posix.basename(dir)
    const siblings = files
      .map((f, index) => ({ path: stripped[index], content: f.content }))
      .filter(item => posix.dirname(item.path) === dir)

    byDir.set(dir === '.' ? '' : dir, { name, dir, content, siblings })
  }

  if (byDir.size === 0) {
    throw new ZipError('no-skills', '没有找到含 SKILL.md 的技能')
  }

  return [...byDir.values()]
}

/** 从一个 zip 里抽出所有技能（每个含 SKILL.md 的目录是一个技能）。 */
export function parseSkillsFromArchive(buffer) {
  const { files, skippedSymlinks, totalBytes } = extractTextFiles(buffer, IMPORT_LIMITS)
  return { skills: skillsFromFiles(files), skippedSymlinks, totalBytes }
}

/**
 * 从本地目录抽出技能（A 形态，不经 zip）：collectDirectory 收集 → 同一套分组。
 * 供后续 `/drop/apply` copy 模式与本地目录导入复用审计/落点/写盘链路。
 */
export function skillsFromDirectory(dir, limits = IMPORT_LIMITS) {
  const { files, skippedSymlinks, totalBytes } = collectDirectory(dir, limits)
  return { skills: skillsFromFiles(files, { strip: false }), skippedSymlinks, totalBytes }
}

/**
 * 判定落点：目标根必须存在，且不能让新技能被更强的根遮蔽。
 *
 * @param {object} options
 * @param {string} options.skillName
 * @param {{path:string, source:string, rank:number}} options.targetRoot 想写入的根
 * @param {Array<{path:string, source:string, rank:number}>} options.allRoots 全部根
 * @param {Array<object>} options.observations 当前扫描结果
 */
export function decidePlacement({ skillName, targetRoot, allRoots, observations }) {
  const targetRank = rankOf(targetRoot.source)

  // 已存在同名条目：只有 target 比所有现存的都**更强或相等**才允许覆盖，
  // 否则写进去也是死的（会被遮蔽），报 shadowed 且不写。
  const existing = observations.filter(
    o => o.name.toLowerCase() === String(skillName).toLowerCase() && o.shadowedBy === undefined,
  )

  if (existing.length > 0) {
    const winner = existing[0]
    const winnerRank = rankOf(winner.source)
    if (winnerRank < targetRank) {
      return {
        ok: false,
        reason: 'shadowed',
        message: `同名技能 "${winner.name}" 已存在于更强的根（${winner.source}, rank ${winnerRank}），写入 ${targetRoot.source}（rank ${targetRank}）会被遮蔽，未写入`,
      }
    }
    if (winnerRank === targetRank && winner.path !== undefined) {
      return {
        ok: false,
        reason: 'already-exists',
        message: `同名技能已存在于同一 rank 的根：${winner.path}`,
      }
    }
  }

  // 目标目录的每一段都要过 safePath
  const probe = join(targetRoot.path, skillName, 'SKILL.md')
  const safe = safePath(probe)
  if (!safe.ok) {
    return { ok: false, reason: safe.reason, message: `目标路径不安全：${safe.reason}` }
  }

  return { ok: true, targetDir: join(targetRoot.path, skillName) }
}

/**
 * 安装一个技能到磁盘。审计未过则**不写任何文件**。
 *
 * @returns {{ installed: boolean, reason?: string, message?: string, files?: string[], verdict?: string }}
 */
export function installSkill({ skill, targetDir, dependencies = true }) {
  // 1) 审计主体
  const audit = auditSkillText(skill.content, { name: skill.name })
  if (audit.verdict === 'fail') {
    return {
      installed: false,
      reason: 'audit-failed',
      verdict: audit.verdict,
      message: `审计阻断：${audit.findings.map(f => `${f.rule} ${f.message}`).join('; ')}`,
      findings: audit.findings,
    }
  }

  // 2) 目录安全
  const dirSafe = safePath(targetDir)
  if (!dirSafe.ok) {
    return { installed: false, reason: dirSafe.reason, message: `目标目录不安全：${dirSafe.reason}` }
  }

  // 3) 同目录其它文件也过审计（技能可以带脚本）
  const sidecars = (skill.siblings ?? []).filter(item => !item.path.toLowerCase().endsWith('skill.md'))
  for (const file of sidecars) {
    const fileAudit = auditSkillText(file.content, { name: file.path })
    if (fileAudit.verdict === 'fail') {
      return {
        installed: false,
        reason: 'audit-failed',
        verdict: fileAudit.verdict,
        message: `附属文件 ${file.path} 审计阻断：${fileAudit.findings.map(f => `${f.rule} ${f.message}`).join('; ')}`,
        findings: fileAudit.findings,
      }
    }
    const relSafe = safePath(posix.normalize(file.path))
    if (!relSafe.ok || posix.normalize(file.path).split('/').length > MAX_SEGMENTS) {
      return { installed: false, reason: 'unsafe-sidecar-path', message: `附属文件路径不安全：${file.path}` }
    }
  }

  // 4) 落盘（只有到这里才开始写磁盘）
  const written = []
  try {
    mkdirSync(targetDir, { recursive: true })
    writeFileSync(join(targetDir, 'SKILL.md'), skill.content, 'utf8')
    written.push(join(targetDir, 'SKILL.md'))

    for (const file of sidecars) {
      const relative = posix.normalize(file.path)
      const dest = join(targetDir, relative)
      // 再确认一次没跑出 targetDir（`..` 已被 safePath 挡，这是纵深防御）
      if (!dest.startsWith(targetDir)) {
        return { installed: false, reason: 'escaped-target', message: `附属文件越出目标目录：${file.path}` }
      }
      mkdirSync(dirname(dest), { recursive: true })
      writeFileSync(dest, file.content, 'utf8')
      written.push(dest)
    }
  } catch (error) {
    return {
      installed: false,
      reason: 'write-failed',
      message: `写入失败：${error?.message ?? error}`,
      files: written,
    }
  }

  return {
    installed: true,
    verdict: audit.verdict,
    findings: audit.findings,
    files: written,
  }
}
