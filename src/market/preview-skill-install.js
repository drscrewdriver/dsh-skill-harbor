/**
 * 安装预览内核（唯一入口）。
 *
 * 为什么要有这个文件：drop（拖入）、import（zip）、market（市场）三个入口以前各自
 * 写了一遍「名字闸 → 禁用同闸 → 落点判定 → 审计」的顺序，任何一处漏一步就是
 * 不同的安全语义（遮蔽 rank 分叉是 P1 类 bug 的温床）。现在三条路共用这里，
 * 返回**同形**结果：`{ skills, placement, warnings }`。
 *
 * **铁律：本模块零写盘**。它只做判定；落盘是 `install.js:installSkill()` 的事，
 * 由调用方在用户确认后显式触发。任何「顺手写一下」都算破坏 preview 契约。
 * 唯一已知例外：`isBlockedByDisabled` 依赖 `quarantine.reconcile()`，它在「`.disabled/` 目录已存在
 * 且与 INDEX 不一致」时会重写那个 INDEX —— 只写隔离区自己的账，不碰技能目录。
 */
import { auditSkillText } from '../audit/rules.js'
import { isValidSkillName } from '../provider/candidates.js'
import { slugifyName } from '../vault/ssot.js'
import { isBlockedByDisabled } from '../collect/quarantine.js'
import { decidePlacement } from './install.js'

/** 一个条目的预览行（名称 / 附属文件数 / 体积 / 合规 / 审计）。 */
export function previewSkill(skill) {
  const audit = auditSkillText(skill.content, { name: skill.name })
  const nameValid = isValidSkillName(skill.name)
  const bytes = Buffer.byteLength(skill.content ?? '', 'utf8')
  return {
    name: skill.name,
    files: (skill.siblings?.length ?? 0),
    bytes,
    nameValid,
    ...nameValid ? {} : { slug: slugifyName(skill.name) },
    audit: { verdict: audit.verdict, findings: audit.findings },
  }
}

/** 跨全部根算落点判定（面板据此显示「哪些根会被遮蔽」）。 */
export function placementsFor(skillName, roots, observations) {
  return roots.map(root => {
    const p = decidePlacement({ skillName, targetRoot: root, allRoots: roots, observations })
    return { targetSource: root.source, ok: p.ok, ...(p.ok ? {} : { reason: p.reason }) }
  })
}

/**
 * 三段判定的单一入口。
 *
 * @param {{skills:Array<object>, roots:Array<object>, observations:Array<object>, targetSource?:string}} input
 * @returns {{ok:boolean, skills:Array<object>, placement:Array<object>, warnings:string[], targetRoot:object|null, blocked:string|null, blockedMessage?:string}}
 */
export function previewSkillInstall({ skills = [], roots = [], observations = [], targetSource } = {}) {
  const rows = skills.map(previewSkill)
  const warnings = []
  const primary = rows[0]

  if (primary === undefined) {
    return { ok: false, skills: rows, placement: [], warnings: ['没有可预览的技能条目'], targetRoot: null, blocked: 'no-skills' }
  }

  const placement = placementsFor(primary.name, roots, observations)
  const targetRoot = targetSource === undefined ? null : roots.find(r => r.source === targetSource) ?? null

  if (placement.length > 0 && placement.every(p => !p.ok)) {
    warnings.push('所有可写根都会被更强来源遮蔽或冲突')
  }
  for (const row of rows) {
    if (row.nameValid === false) {
      warnings.push(`"${row.name}" 不符合宿主命名规则（kebab-case），建议 slug："${row.slug}"`)
    }
    if (row.audit.verdict === 'fail') {
      warnings.push(`"${row.name}" 审计阻断：${row.audit.findings.map(f => `${f.rule} ${f.message}`).join('; ')}`)
    }
  }

  let blocked = null
  let blockedMessage
  if (targetRoot !== null) {
    if (targetRoot.source === 'bundled') {
      blocked = 'read-only-root'
      blockedMessage = '内置根只读，不可写入'
    } else if (isBlockedByDisabled(targetRoot.path, { name: primary.name, dirName: primary.name })) {
      // 禁用同闸也要在预览期就拦：面板不该先让用户确认、再在 apply 上吃 409
      blocked = 'name-disabled'
      blockedMessage = '同名条目在禁用库（.disabled/）里，先恢复或改名'
    } else {
      const targetPlacement = decidePlacement({
        skillName: primary.name, targetRoot, allRoots: roots, observations,
      })
      if (!targetPlacement.ok) {
        blocked = targetPlacement.reason
        blockedMessage = targetPlacement.message
      }
    }
  }

  return {
    ok: blocked === null,
    skills: rows,
    placement,
    warnings,
    targetRoot,
    ...(blocked === null ? {} : { blocked, blockedMessage }),
  }
}

/**
 * 单个技能落盘前的逐条判定（drop/market 的 apply 共用）。
 * 顺序固定：名字闸 → 禁用同闸 → 落点 → 审计档位 → （warn 需 confirm）。
 *
 * @returns {{ready:true, targetDir:string, audit:object, finalName:string, renamed:boolean} | {ready:false, reason:string, message?:string, findings?:Array}}
 */
export function evaluateSkillForInstall({ skill, root, roots, observations, confirm = false, slug = true }) {
  let finalName = skill.name
  let renamed = false

  if (!isValidSkillName(skill.name)) {
    // 名称不合规：默认按确定性 slug 改名（保留 displayName 由调用方记账）；
    // slug=false 时直接拒（用户想保留原文名的场景）。
    if (slug !== true) return { ready: false, reason: 'invalid-name' }
    const candidate = slugifyName(skill.name)
    if (!isValidSkillName(candidate)) return { ready: false, reason: 'invalid-name' }
    finalName = candidate
    renamed = true
  }

  if (isBlockedByDisabled(root.path, { name: skill.name, dirName: skill.name })
    || (renamed && isBlockedByDisabled(root.path, { name: finalName, dirName: finalName }))) {
    return { ready: false, reason: 'name-disabled' }
  }

  const placement = decidePlacement({
    skillName: finalName, targetRoot: root, allRoots: roots, observations,
  })
  if (!placement.ok) return { ready: false, reason: placement.reason, message: placement.message }

  const audit = auditSkillText(skill.content, { name: skill.name })
  if (audit.verdict === 'fail') {
    return { ready: false, reason: 'audit-fail', findings: audit.findings }
  }
  if (audit.verdict === 'warn' && confirm !== true) {
    return { ready: false, reason: 'needs-confirm', findings: audit.findings }
  }
  return { ready: true, targetDir: placement.targetDir, audit, finalName, renamed }
}
