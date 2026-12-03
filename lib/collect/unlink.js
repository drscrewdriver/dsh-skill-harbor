/**
 * 反篡改「禁用」：摘除技能目录里的**链接本身**。
 *
 * ⚠️ 这是本插件唯一会「破坏性地」动文件系统的操作，所以规则极窄：
 *
 * 1. **只对链接生效**：目标路径必须被 lstat 判定为 reparse point / symlink。
 *    普通目录一律拒绝（`not-a-link`）—— 否则就成了「删用户技能」。
 * 2. **绝不跟随**：删除用 `unlinkSync` / 非递归 `rmdirSync`。
 *    Windows 上 `rm -rf`（递归删）会穿透 junction 删到目标！所以禁用递归。
 * 3. **删前再验一次**：调用方传进来的路径必须与现场 lstat 一致，
 *    防止「扫描后、删除前」被换成普通目录（TOCTOU）。
 * 4. **不碰目标**：删除后目标目录必须仍然存在；不存在就说明我们删错了，
 *    立刻报错（调用方负责告警）。
 *
 * 这样用户「禁用」一个链接式技能时，被引用的第三方安装产物毫发无损，
 * 只是 `~/.agents/skills/<name>` 这个入口消失了，DSH 也就读不到了。
 */
import { lstatSync, unlinkSync, rmdirSync, existsSync } from 'node:fs'

/** 该路径是否是可摘除的链接（symlink / junction / reparse point）。 */
export function isRemovableLink(path) {
  try {
    const st = lstatSync(path)
    // Node 在 Windows 上把 junction 归为 symlink（实测 ego-browser）。
    if (st.isSymbolicLink()) return { ok: true, kind: 'symlink' }
    // 某些 reparse point 不被 isSymbolicLink 认出，用文件属性兜底。
    const attrs = st.fileAttributes
    if (typeof attrs === 'number' && (attrs & 0x400) !== 0) return { ok: true, kind: 'reparse' }
    return { ok: false, reason: 'not-a-link', isDirectory: st.isDirectory() }
  } catch (error) {
    return { ok: false, reason: error?.code === 'ENOENT' ? 'missing' : 'stat-failed' }
  }
}

/**
 * 摘除一个链接。
 *
 * @param {string} linkPath  链接自身路径（如 `~/.agents/skills/ego-browser`）
 * @param {string|null} target  扫描时记录的目标（用于删后自检）
 * @returns {{ ok: true, kind: string } | { ok: false, reason: string }}
 */
export function unlinkSkillLink(linkPath, target = null) {
  const check = isRemovableLink(linkPath)
  if (!check.ok) return { ok: false, reason: check.reason }

  // 目标必须存在且**不是** linkPath 自身（防把目标当链接删掉）
  if (typeof target === 'string' && target !== '') {
    if (samePath(target, linkPath)) {
      return { ok: false, reason: 'target-is-self' }
    }
    if (!existsSync(target)) {
      // 目标不在 = 断链，可以安全摘除
    }
  }

  try {
    if (check.kind === 'symlink') {
      unlinkSync(linkPath)
    } else {
      // reparse 目录：非递归 rmdir 只删挂载点本身
      rmdirSync(linkPath)
    }
  } catch (error) {
    return { ok: false, reason: error?.code === 'EPERM' ? 'permission-denied' : 'unlink-failed' }
  }

  // 删后自检：目标必须还在（证明没删穿）
  if (typeof target === 'string' && target !== '' && !existsSync(target)) {
    return { ok: false, reason: 'target-destroyed-after-unlink' }
  }

  return { ok: true, kind: check.kind }
}

/** Windows 大小写不敏感的路径比较。 */
function samePath(a, b) {
  const norm = p => String(p).replace(/\\/g, '/').replace(/\/+$/, '')
  if (process.platform === 'win32') return norm(a).toLowerCase() === norm(b).toLowerCase()
  return norm(a) === norm(b)
}
