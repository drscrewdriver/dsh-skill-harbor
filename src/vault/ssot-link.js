/**
 * SSOT 建链豁免（rc.1，task_11 的硬冲突修复）。
 *
 * 背景：`link-create.js` 的 `validateLinkTarget` 拒绝**任何扫描根内**的目标，
 * 而 vault 影子方案的目标恰是 user-agents 根（SSOT）——原闸必拒。
 *
 * 豁免纪律（checklist Must Pass）：
 * - 只对 `source === 'user-agents'` 的根开这一个口子；目标落在**其它任何根**
 *   （user-dsh / project-* / custom / bundled）内部照旧 `target-inside-root`；
 * - 「linkPath 不得落在 SSOT 内」自指守卫**不松**（防把链接挂回 SSOT 自己）；
 * - 目标零写入、同名拒绝、建后自检失败回滚——全部沿用原实现。
 */
import { existsSync, statSync, realpathSync, mkdirSync, symlinkSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'

import { isLinkPath, removeLink } from '../collect/disable-link.js'
import { isInsideAnyRoot } from '../collect/link-create.js'

function isDir(path) {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

function realOf(path) {
  try {
    return realpathSync.native ? realpathSync.native(path) : realpathSync(path)
  } catch {
    return null
  }
}

const norm = s => (process.platform === 'win32' ? s.toLowerCase() : s)

/**
 * 校验 SSOT 影子目标：真实目录 + 含 SKILL.md + 非磁盘根 + 允许位于 user-agents 根内，
 * 但仍拒绝其它扫描根内部/祖先。
 * @param {{target:string, ssotRootPath:string, roots:Array}} args
 * @returns {{ok:true,targetReal:string} | {ok:false,reason:string}}
 */
export function validateSsotLinkTarget({ target, ssotRootPath, roots }) {
  if (typeof target !== 'string' || target === '') return { ok: false, reason: 'target-required' }
  if (!existsSync(target)) return { ok: false, reason: 'target-missing' }
  if (!isDir(target)) return { ok: false, reason: 'target-not-a-directory' }
  if (!existsSync(join(target, 'SKILL.md'))) return { ok: false, reason: 'target-no-skill-md' }

  const targetReal = realOf(target)
  if (targetReal === null) return { ok: false, reason: 'target-unresolvable' }
  if (resolve(targetReal) === dirname(resolve(targetReal))) return { ok: false, reason: 'target-is-drive-root' }

  // 豁免仅 user-agents 根：把该根从判定集里剔除后其余照跑
  const otherRoots = roots.filter(r => r.path !== ssotRootPath && r.source !== 'user-agents')
  if (isInsideAnyRoot(targetReal, otherRoots)) return { ok: false, reason: 'target-inside-root' }

  // 目标必须真的在 SSOT 内（否则该走普通 createLink，不该用豁免路径）
  const ssotReal = realOf(ssotRootPath) ?? resolve(ssotRootPath)
  const t = norm(targetReal)
  const s = norm(ssotReal)
  if (t !== s && !t.startsWith(s + sep)) return { ok: false, reason: 'target-outside-ssot' }

  return { ok: true, targetReal }
}

/**
 * 建「外部目录 → SSOT 技能」的影子链接。
 * @param {{target:string, linkPath:string, ssotRootPath:string, roots:Array}} args
 * @returns {{ok:true, linkPath:string, target:string, mode:'link'} | {ok:false, reason:string}}
 */
export function createSsotLink({ target, linkPath, ssotRootPath, roots }) {
  if (typeof linkPath !== 'string' || linkPath === '') return { ok: false, reason: 'linkpath-required' }
  if (existsSync(linkPath) || isLinkPath(linkPath)) return { ok: false, reason: 'name-conflict' }

  const v = validateSsotLinkTarget({ target, ssotRootPath, roots })
  if (!v.ok) return v

  // 自指守卫（不松）：linkPath 不得落在 SSOT / 目标之内——影子只放外部目录
  const linkParent = resolve(dirname(linkPath))
  const ssotReal = realOf(ssotRootPath) ?? resolve(ssotRootPath)
  if (norm(linkParent) === norm(v.targetReal) || norm(v.targetReal).startsWith(norm(linkParent + sep))) {
    return { ok: false, reason: 'target-contains-link' }
  }
  if (norm(linkParent) === norm(ssotReal) || norm(linkParent).startsWith(norm(ssotReal + sep))) {
    return { ok: false, reason: 'link-inside-ssot' }
  }

  try {
    mkdirSync(dirname(linkPath), { recursive: true })
  } catch {
    return { ok: false, reason: 'mkdir-failed' }
  }

  const type = process.platform === 'win32' ? 'junction' : 'dir'
  try {
    symlinkSync(v.targetReal, linkPath, type)
  } catch (error) {
    const code = error?.code
    return { ok: false, reason: code === 'EPERM' ? 'symlink-permission' : 'symlink-failed' }
  }

  // 建后自检失败即回滚半成品（与原 createLink 同法）
  if (!isLinkPath(linkPath)) {
    try {
      removeLink(linkPath)
    } catch {
      /* 清理尽力而为 */
    }
    return { ok: false, reason: 'link-self-check-failed' }
  }

  return { ok: true, linkPath, target: v.targetReal, mode: 'link' }
}
