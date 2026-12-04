/**
 * 技能「禁用/恢复/清理」原语（rc.0 起：就地 move 进 `<root>/.disabled/`）。
 *
 * ## 语义（取代 rc.8/rc.9 的改名禁用）
 * - **禁用** = 把入口（链接或 copy 装进来的真目录）整体 move 进 `<root>/.disabled/<dirName>`，
 *   **绝不碰目标内容**。链接态搬走的是重解析点本身，目标毫发无损。
 * - **恢复** = 从 `.disabled/` move 回根第一层。
 * - **清理**（DELETE /link/disabled）= 永久删掉禁用库里的条目：链接用 `removeLink`
 *   （非递归摘挂载点），真目录才 `rm -rf`，且断言确在 `.disabled/` 内。
 *
 * ## 为什么不再用「改名 `<name>.disabled`」（假禁用事故）
 * 宿主 `discoverRoot` 只扫第一层、身份取 frontmatter、无 `.disabled` 过滤；
 * 把 junction 目录改名仍在第一层 → 宿主顺链接读到 `SKILL.md` → 照旧加载。
 * 只有 move 进第二层 `.disabled/<name>/` 才真正对宿主隐身。见 `quarantine.js` 头注。
 *
 * ## 破坏性动作仅两个（反篡改底线）
 * 1. `rename`（同卷 move 入口，链接目标 / copy 目录内容都不动）
 * 2. `unlink` / 非递归 `rmdir` / 断言在 `.disabled` 内的 `rm -rf`
 *
 * 旧 `~/.dsh/skill-harbor/disabled.json` 降级为**只读迁移源**（`readDisabled`），
 * 迁移后改名 `.bak`，不再作为禁用主存；磁盘 + `.disabled/INDEX.json` 才是真源。
 */
import {
  existsSync, lstatSync, renameSync, unlinkSync, rmdirSync, rmSync, mkdirSync,
  readFileSync, writeFileSync, readdirSync,
} from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'

import {
  DISABLED_DIR, disabledDir, readIndex, writeIndex, reconcile, isBlockedByDisabled,
} from './quarantine.js'

/** 旧改名尾巴后缀（仅用于识别待迁移的 `<name>.disabled`，新库不再产生）。 */
export const DISABLED_SUFFIX = '.disabled'

/** 旧 tombstone 文件名（只读迁移源）。 */
const STATE_FILE = 'disabled.json'

/** 旧 tombstone 存储路径（迁移读取用；新库不再写此文件）。 */
export function stateFile(config) {
  const base = config.dshHome ?? join(process.env.USERPROFILE ?? process.env.HOME ?? '.', '.dsh')
  return join(base, 'skill-harbor', STATE_FILE)
}

/**
 * 读取旧 tombstone 表：`{ "<原始名>": { disabledAt, renamedTo, rootPath } }`。
 * 文件损坏时返回空表。仅作迁移输入，非禁用真源。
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
 * 摘除一条链接（只删链接本身，非递归）。目标毫发无损。
 * 用于「重建即清理」与删除链接。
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

function moveError(error) {
  const code = error?.code
  if (code === 'EPERM' || code === 'EACCES') return 'permission-denied'
  if (code === 'EBUSY') return 'locked'
  return 'move-failed'
}

/**
 * 禁用：把根第一层的 `<root>/<dirName>` 整体 move 进 `<root>/.disabled/<dirName>`。
 * 链接与 copy 真目录统一走这条。目标目录零写入（搬的是入口本身）。
 *
 * @param {object} meta 可选 `{ name, reason }`，落进 INDEX 供展示
 * @returns {{ok:true, entry:object, movedTo:string, fingerprint:string|null, restored:boolean}
 *          | {ok:false, reason:string}}
 */
export function disableEntry(config, rootPath, dirName, meta = {}) {
  const sourcePath = join(rootPath, dirName)
  const qDir = disabledDir(rootPath)
  const dest = join(qDir, dirName)

  // `.disabled` 已被一个真技能占用（含 SKILL.md）→ 拒绝，不静默换库（不变量 4）
  if (existsSync(join(qDir, 'SKILL.md'))) return { ok: false, reason: 'quarantine-conflict' }

  // 幂等：已经禁用过
  if (!existsSync(sourcePath) && existsSync(dest)) {
    const entries = reconcile(rootPath)
    return { ok: true, entry: entries[dirName] ?? { dirName }, movedTo: dest, fingerprint: entries[dirName]?.fingerprint ?? null, restored: true }
  }
  if (!existsSync(sourcePath)) return { ok: false, reason: 'missing' }
  if (existsSync(dest)) return { ok: false, reason: 'disabled-name-taken' }

  try {
    mkdirSync(qDir, { recursive: true })
    renameSync(sourcePath, dest)
  } catch (error) {
    return { ok: false, reason: moveError(error) }
  }

  const entries = reconcile(rootPath)
  const table = readIndex(rootPath)
  if (table[dirName]) {
    table[dirName].disabledAt = Date.now()
    if (typeof meta.reason === 'string') table[dirName].reason = meta.reason
    if (typeof meta.name === 'string' && meta.name !== '') table[dirName].name = meta.name
    writeIndex(rootPath, table)
  }
  return { ok: true, entry: entries[dirName] ?? table[dirName] ?? { dirName }, movedTo: dest, fingerprint: table[dirName]?.fingerprint ?? null, restored: false }
}

/**
 * 恢复：把 `<root>/.disabled/<dirName>` move 回 `<root>/<dirName>`。
 * 外部已重建同名 → `name-taken`（绝不自动覆盖，交用户判定）。
 */
export function enableEntry(config, rootPath, dirName) {
  const sourcePath = join(rootPath, dirName)
  const qDir = disabledDir(rootPath)
  const dest = join(qDir, dirName)

  if (!existsSync(dest)) return { ok: false, reason: 'disabled-missing' }
  if (existsSync(sourcePath)) return { ok: false, reason: 'name-taken' }

  try {
    renameSync(dest, sourcePath)
  } catch (error) {
    return { ok: false, reason: moveError(error) }
  }
  const table = readIndex(rootPath)
  delete table[dirName]
  writeIndex(rootPath, table)
  reconcile(rootPath)
  return { ok: true, restored: true }
}

/**
 * 永久清掉一个禁用库条目（DELETE /link/disabled）。
 * 链接 → `removeLink`（非递归）；真目录 → `rm -rf`，但**先断言确在 `.disabled` 内**。
 */
export function clearDisabledEntry(config, rootPath, dirName) {
  const qDir = disabledDir(rootPath)
  const entryPath = join(qDir, dirName)

  // 越界防护：解析后必须仍是 qDir 的直接子项
  const resolvedEntry = resolve(entryPath)
  const resolvedQ = resolve(qDir)
  if (dirname(resolvedEntry) !== resolvedQ || basename(resolvedEntry) !== dirName) {
    return { ok: false, reason: 'out-of-quarantine' }
  }
  if (!existsSync(entryPath)) return { ok: false, reason: 'disabled-missing' }

  if (isLinkPath(entryPath)) {
    const removed = removeLink(entryPath)
    if (!removed.ok) return removed
  } else {
    try {
      rmSync(entryPath, { recursive: true, force: true })
    } catch (error) {
      return { ok: false, reason: moveError(error) }
    }
  }
  const table = readIndex(rootPath)
  delete table[dirName]
  writeIndex(rootPath, table)
  return { ok: true }
}

/**
 * 「重建即清理」巡检（watcher / 启动调用）。
 * 若某根的第一层出现一个**链接**，且它命中禁用库四键（同 dirName / target / 指纹），
 * 说明是外部把已禁用的入口重新接了回来 → 只摘这条新链接（不碰目标），保持禁用。
 * 真目录不参与自动摘除（交用户判断，避免误删用户技能）。
 *
 * @returns {{cleaned:string[], errors:{name:string,reason:string}[]}}
 */
export function sweepRebuiltLinks(config, rootPath) {
  const cleaned = []
  const errors = []
  const qDir = disabledDir(rootPath)
  if (!existsSync(qDir)) return { cleaned, errors }

  let layer1 = []
  try {
    layer1 = readdirSync(rootPath)
  } catch {
    return { cleaned, errors }
  }

  for (const name of layer1) {
    if (name === DISABLED_DIR || name === '.system') continue
    const p = join(rootPath, name)
    if (!isLinkPath(p)) continue // 只处理重建的链接入口
    const blocked = isBlockedByDisabled(rootPath, { dirName: name })
    if (blocked === null) continue
    const outcome = removeLink(p)
    if (outcome.ok) cleaned.push(name)
    else errors.push({ name, reason: outcome.reason })
  }
  return { cleaned, errors }
}
