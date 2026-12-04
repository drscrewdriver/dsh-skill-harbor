/**
 * 链接创建 —— delete-link 的对偶（rc.1）。
 *
 * 与 `disable-link.js` 的 `isLinkPath` / `removeLink` 成对：这里是「建一个入口」，
 * 那里是「摘一个入口」，共同铁律是 **目标目录零写入**（B 系列）。
 *
 * Windows 目录用 `junction`（不需管理员/开发者模式；`'dir'` 在非提权 Windows 上会
 * EPERM）；POSIX 用 `'dir'`。建完必 `isLinkPath` 自检，失败即回滚删半成品（不留残链）。
 */
import { existsSync, statSync, realpathSync, mkdirSync, symlinkSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'

import { isLinkPath, removeLink } from './disable-link.js'

function isDir(path) {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

/** 解析真实路径（跟随链接）；失败返回 null。 */
function realOf(path) {
  try {
    return realpathSync.native ? realpathSync.native(path) : realpathSync(path)
  } catch {
    return null
  }
}

/**
 * 目标是否位于任一根内部、是根本身、或是根的祖先 —— 命中任一即禁止。
 * 防「链接进扫描根 → 自指递归 / 把根套进自己」。realpath 双向比较（大小写不敏感交由平台）。
 */
export function isInsideAnyRoot(targetReal, roots) {
  const norm = (s) => (process.platform === 'win32' ? s.toLowerCase() : s)
  const t = norm(targetReal)
  for (const root of roots) {
    const rootReal = realOf(root.path)
    const r = norm(rootReal ?? resolve(root.path))
    if (t === r) return true
    if (t.startsWith(r + sep) || r.startsWith(t + sep)) return true
  }
  return false
}

/**
 * 校验一个 link 目标：必须是真实存在的目录、直接含 `SKILL.md`、不是磁盘根、
 * 且不落在任何扫描根的内部/祖先。
 * @returns {{ok:true,targetReal:string} | {ok:false,reason:string}}
 */
export function validateLinkTarget({ target, roots }) {
  if (typeof target !== 'string' || target === '') return { ok: false, reason: 'target-required' }
  if (!existsSync(target)) return { ok: false, reason: 'target-missing' }
  if (!isDir(target)) return { ok: false, reason: 'target-not-a-directory' }
  if (!existsSync(join(target, 'SKILL.md'))) return { ok: false, reason: 'target-no-skill-md' }

  const targetReal = realOf(target)
  if (targetReal === null) return { ok: false, reason: 'target-unresolvable' }

  // 磁盘根（POSIX '/'、Windows 'C:\\'）不允许作为目标
  if (resolve(targetReal) === dirname(resolve(targetReal))) return { ok: false, reason: 'target-is-drive-root' }

  if (isInsideAnyRoot(targetReal, roots)) return { ok: false, reason: 'target-inside-root' }

  return { ok: true, targetReal }
}

/**
 * 建一条链接入口。同名已存在（真目录或链接）一律拒绝；建后自检失败即清理半成品。
 *
 * @param {{target:string, linkPath:string, roots:Array}} args
 * @returns {{ok:true, linkPath:string, target:string, mode:'link'} | {ok:false, reason:string}}
 */
export function createLink({ target, linkPath, roots }) {
  if (typeof linkPath !== 'string' || linkPath === '') return { ok: false, reason: 'linkpath-required' }

  // B5：同名已存在（真目录或链接）→ 拒绝，不覆盖、不改名
  if (existsSync(linkPath) || isLinkPath(linkPath)) return { ok: false, reason: 'name-conflict' }

  const v = validateLinkTarget({ target, roots })
  if (!v.ok) return v

  // 防 linkPath 落在 target 之内（把根挂进自己要它的子目录里）
  const linkParent = resolve(dirname(linkPath))
  const norm = (s) => (process.platform === 'win32' ? s.toLowerCase() : s)
  if (norm(linkParent) === norm(v.targetReal) || norm(v.targetReal).startsWith(norm(linkParent + sep))) {
    return { ok: false, reason: 'target-contains-link' }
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

  // B6：自检 isLinkPath 必须为真，否则回滚删除刚建的半成品入口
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

/**
 * 创建侧同闸（复用 rc.0 冻结的四键判定）：目标根的 `.disabled/` 命中同名 → 拒绝。
 * 命中返回 `{ ok:false, reason:'name-disabled', entry }`，否则 `{ok:true}`。
 */
export function assertLinkNotDisabled({ rootPath, dirName, targetReal }, isBlocked) {
  const blocked = isBlocked(rootPath, { dirName, targetRealpath: targetReal })
  if (blocked) return { ok: false, reason: 'name-disabled', entry: blocked }
  return { ok: true }
}
