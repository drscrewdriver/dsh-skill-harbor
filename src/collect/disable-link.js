/**
 * 链接式技能的「禁用到改名 + 重建即清理」。
 *
 * ## 语义（用户 2026-12-04 明确要求）
 * - **禁用** = 把链接本身改名成 `<name>.disabled`，**保留链接**（不删、不碰目标）。
 * - **保持禁用** = 在 `~/.dsh/skill-harbor/disabled.json` 里留下 tombstone。
 * - **重建即清理** = 若外部程序又把 `<name>` 建回来（重新装 ego-browser 等），
 *   watcher 发现后**只摘掉新建的那一条链接**，目标目录依旧毫发无损；
 *   改名的 `.disabled` 版本继续保留。
 *
 * ## 为什么必须只改名/只删链接
 * 目标是第三方安装产物（如 `C:\Program Files\Citro Labs\...`）。
 * 递归删除会穿透 junction 删到目标 → 严禁。本模块只有两个破坏性动作：
 * 1. `rename`（原地改名，链接与目标都不动）
 * 2. `unlink` / 非递归 `rmdir`（只摘挂载点）
 *
 * ## 命名约定
 * - 禁用后缀：`.disabled`
 * - 判断「是不是我们自己禁用的」：看 `disabled.json` 里的 tombstone，
 *   而不是只看后缀（外部也可能恰好有同名目录）。
 */
import {
  existsSync, lstatSync, renameSync, unlinkSync, rmdirSync, mkdirSync,
  readFileSync, writeFileSync, renameSync as renameFile,
} from 'node:fs'
import { dirname, join, basename } from 'node:path'

/** 禁用态后缀。 */
export const DISABLED_SUFFIX = '.disabled'

/** tombstone 文件名（放在 skill-harbor 自己的目录里，不污染技能目录）。 */
const STATE_FILE = 'disabled.json'

/** tombstone 存储路径。 */
export function stateFile(config) {
  const base = config.dshHome ?? join(process.env.USERPROFILE ?? process.env.HOME ?? '.', '.dsh')
  return join(base, 'skill-harbor', STATE_FILE)
}

/**
 * 读取 tombstone 表：`{ "<原始名>": { disabledAt, target, renamedTo, rootPath } }`
 * 文件损坏时返回空表（禁用态丢失可接受，绝不让它挡住建链）。
 */
export function readDisabled(config) {
  const file = stateFile(config)
  if (!existsSync(file)) return {}
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function writeDisabled(config, table) {
  const file = stateFile(config)
  mkdirSync(dirname(file), { recursive: true })
  const temp = `${file}.tmp-${process.pid}`
  writeFileSync(temp, JSON.stringify(table, null, 2), 'utf8')
  renameFile(temp, file)
}

/** 该路径是不是一个可摘除的链接（symlink / junction / reparse point）。 */
export function isLinkPath(path) {
  try {
    const st = lstatSync(path)
    if (st.isSymbolicLink()) return true
    const attrs = st.fileAttributes
    return typeof attrs === 'number' && (attrs & 0x400) !== 0
  } catch {
    return false
  }
}

/**
 * 禁用：把 `<root>/<name>` 改名为 `<root>/<name>.disabled`。
 *
 * @returns {{ok:true,renamedTo:string,restored:boolean}|{ok:false,reason:string}}
 */
export function disableLink(config, rootPath, name) {
  const linkPath = join(rootPath, name)
  const disabledPath = `${linkPath}${DISABLED_SUFFIX}`

  // 幂等：已经禁用过就直接成功
  if (!existsSync(linkPath) && existsSync(disabledPath)) {
    const table = readDisabled(config)
    if (table[name] === undefined) {
      table[name] = { disabledAt: Date.now(), renamedTo: disabledPath, rootPath }
      writeDisabled(config, table)
    }
    return { ok: true, renamedTo: disabledPath, restored: true }
  }
  if (!existsSync(linkPath)) return { ok: false, reason: 'missing' }
  if (!isLinkPath(linkPath)) return { ok: false, reason: 'not-a-link' }
  if (existsSync(disabledPath)) return { ok: false, reason: 'disabled-name-taken' }

  try {
    renameSync(linkPath, disabledPath)
  } catch (error) {
    return { ok: false, reason: error?.code === 'EPERM' ? 'permission-denied' : 'rename-failed' }
  }

  const table = readDisabled(config)
  table[name] = { disabledAt: Date.now(), renamedTo: disabledPath, rootPath }
  writeDisabled(config, table)
  return { ok: true, renamedTo: disabledPath, restored: false }
}

/**
 * 解除禁用：把 `<name>.disabled` 改回 `<name>`。
 */
export function enableLink(config, rootPath, name) {
  const linkPath = join(rootPath, name)
  const disabledPath = `${linkPath}${DISABLED_SUFFIX}`

  if (existsSync(linkPath) && !existsSync(disabledPath)) {
    const table = readDisabled(config)
    delete table[name]
    writeDisabled(config, table)
    return { ok: true, restored: false }
  }
  if (!existsSync(disabledPath)) return { ok: false, reason: 'disabled-missing' }
  if (existsSync(linkPath)) return { ok: false, reason: 'name-taken' }

  try {
    renameSync(disabledPath, linkPath)
  } catch (error) {
    return { ok: false, reason: 'rename-failed' }
  }
  const table = readDisabled(config)
  delete table[name]
  writeDisabled(config, table)
  return { ok: true, restored: true }
}

/**
 * 摘除一条链接（只删链接本身，非递归）。
 * 用于「重建即清理」：外部重建了 `<name>`，我们把它摘掉，`.disabled` 保持不动。
 */
export function removeLink(path) {
  if (!isLinkPath(path)) return { ok: false, reason: 'not-a-link' }
  try {
    const st = lstatSync(path)
    if (st.isSymbolicLink()) unlinkSync(path)
    else rmdirSync(path) // 非递归：只摘挂载点
    return { ok: true }
  } catch (error) {
    return { ok: false, reason: error?.code === 'EPERM' ? 'permission-denied' : 'remove-failed' }
  }
}

/**
 * 清掉一个 tombstone（删链接专用）。
 *
 * 链接本体被摘掉后，禁用登记失去载体；若留着，巡检/面板会把
 * 「已被用户删除」的条目当禁用态误判。见 findings 风险4。
 *
 * @returns {boolean} 是否真的删掉了记录
 */
export function clearDisabled(config, name) {
  const table = readDisabled(config)
  if (table[name] === undefined) return false
  delete table[name]
  writeDisabled(config, table)
  return true
}

/**
 * 对一个根做「重建即清理」巡检。
 *
 * 规则：tombstone 里登记过 `<name>`，而现场又出现了 `<name>`（外部重建的链接），
 * 且 `<name>.disabled` 仍在 → 摘掉新建的 `<name>`，保留禁用态。
 *
 * @returns {{cleaned:string[], errors:{name:string,reason:string}[]}}
 */
export function sweepRebuiltLinks(config, rootPath) {
  const table = readDisabled(config)
  const cleaned = []
  const errors = []

  for (const name of Object.keys(table)) {
    const entry = table[name]
    if (entry === undefined || entry.rootPath !== rootPath) continue

    const linkPath = join(rootPath, name)
    const disabledPath = `${linkPath}${DISABLED_SUFFIX}`

    // 只处理「禁用版本还在、但原名又被建起来」的情况
    if (!existsSync(disabledPath)) continue
    if (!existsSync(linkPath)) continue
    if (!isLinkPath(linkPath)) continue // 外部放了个真目录 → 不动，交给用户判断

    const outcome = removeLink(linkPath)
    if (outcome.ok) cleaned.push(name)
    else errors.push({ name, reason: outcome.reason })
  }

  return { cleaned, errors }
}

/** 供 UI 展示：该条目当前是否处于「已被我们禁用」的状态。 */
export function isDisabledByName(config, name) {
  return readDisabled(config)[name] !== undefined
}
