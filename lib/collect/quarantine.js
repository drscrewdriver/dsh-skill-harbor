/**
 * 禁用库（quarantine）—— 就地隔离到 `<root>/.disabled/`，磁盘是唯一真源。
 *
 * ## 为什么是 `.disabled/` 子目录而不是改名（2026-12-04 裁定，本 rc.0 落地）
 * 宿主 `skill-filesystem` 的 `discoverRoot()`（index.ts:738-766）**只扫根的第一层**：
 * 目录取 `<child>/SKILL.md`、文件取 `<child>.md`，身份取 frontmatter `name`，
 * 且**没有任何 `.disabled` 过滤**。所以把技能目录改名成 `foo.disabled` 仍在第一层，
 * 宿主顺着（junction 未破坏）读到 `SKILL.md` → **照旧加载**（假禁用）。
 * 把入口整个 move 进 `<root>/.disabled/foo/` 是**第二层**，`discoverRoot` 走不到；
 * `isRelevantWatchEvent`（:677-694）只认 `segments.length ≤ 2`，也不会为深层条目重载。
 *
 * ## 磁盘为真源，INDEX.json 只是派生缓存
 * move 与「写 INDEX」不是原子的。条目只要物理存在于 `.disabled/`，`reconcile()`
 * 就以磁盘重建（mode 由 `isLinkPath` 判、target 由 realpath 取、指纹由内容算），
 * INDEX 仅缓存 `disabledAt` / `reason` / `name` 这类无法从磁盘推的元数据。
 * 「move 成功但 INDEX 没写」不会把技能变成孤儿。
 *
 * ## 四键重建即清理
 * 每条候选算 `name` / `dirName` / `targetRealpath` / `skillFingerprint`，任一命中
 * 禁用库条目 → `blocked-by-disabled`。见 `isBlockedByDisabled`。
 */
import {
  existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync,
  renameSync, realpathSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { basename, dirname, join } from 'node:path'

import { extractSkillMeta } from './frontmatter.js'
import { isLinkPath } from './disable-link.js'

/** 禁用库目录名（第一层，宿主 `discoverRoot` 会试读它的 SKILL.md，读不到即跳过）。 */
export const DISABLED_DIR = '.disabled'
/** INDEX 缓存文件名。 */
export const INDEX_FILE = 'INDEX.json'

/** `<root>/.disabled` 绝对路径。 */
export function disabledDir(rootPath) {
  return join(rootPath, DISABLED_DIR)
}

/** `<root>/.disabled/INDEX.json` 绝对路径。 */
export function indexPath(rootPath) {
  return join(disabledDir(rootPath), INDEX_FILE)
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')

/** 解析链接得到真实绝对路径；非链接或解析失败原样返回。 */
function realOf(path) {
  try {
    return realpathSync.native ? realpathSync.native(path) : realpathSync(path)
  } catch {
    return path
  }
}

/**
 * 技能指纹 = `sha256(<dir>/SKILL.md) + ':' + byteLength`。
 * link 先 realpath 再读目标内的 SKILL.md；copy 读自身目录。
 * 读不到 SKILL.md → null（不构成技能，四键里 fingerprint 记 null 不参与匹配）。
 */
export function fingerprintOf(entryPath) {
  const skillMd = join(realOf(entryPath), 'SKILL.md')
  try {
    const buf = readFileSync(skillMd)
    return `${sha256(buf)}:${buf.length}`
  } catch {
    return null
  }
}

/** 读禁用库条目的 frontmatter 名（读不到回落目录名）。 */
function nameOfEntry(entryPath, dirName) {
  const skillMd = join(realOf(entryPath), 'SKILL.md')
  try {
    const meta = extractSkillMeta(readFileSync(skillMd, 'utf8'))
    return meta.name !== '' ? meta.name : dirName
  } catch {
    return dirName
  }
}

/** 读 INDEX 缓存（损坏/缺失返回空对象，绝不因缓存坏而挡住建链）。 */
export function readIndex(rootPath) {
  const file = indexPath(rootPath)
  if (!existsSync(file)) return {}
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    if (parsed !== null && typeof parsed === 'object' && parsed.entries && typeof parsed.entries === 'object') {
      return parsed.entries
    }
    return {}
  } catch {
    return {}
  }
}

function writeIndex(rootPath, entries) {
  const file = indexPath(rootPath)
  mkdirSync(dirname(file), { recursive: true })
  const payload = { version: 1, updatedAt: Date.now(), entries }
  const temp = `${file}.tmp-${process.pid}`
  writeFileSync(temp, JSON.stringify(payload, null, 2), 'utf8')
  renameSync(temp, file)
}

/** 供上层（disable/enable）在 move 后补写 disabledAt/reason 等派生元数据。 */
export { writeIndex }

/**
 * 以磁盘为准重建禁用库并回写 INDEX：扫描 `.disabled/` 下每个物理条目，
 * 判 mode（link/copy）、取 target、算 fingerprint，元数据（disabledAt/reason/name）
 * 尽量沿用缓存，缺失则补默认。返回 `{ dirName: entry }` 表。
 *
 * 幂等：连续调用不改变磁盘物理结构，只刷新 INDEX 的 updatedAt。
 */
export function reconcile(rootPath) {
  const qDir = disabledDir(rootPath)
  const cached = readIndex(rootPath)
  const entries = {}

  let names = []
  try {
    if (existsSync(qDir)) names = readdirSync(qDir)
  } catch {
    names = []
  }

  for (const dirName of names) {
    if (dirName === INDEX_FILE || dirName.startsWith('.tmp-')) continue
    const entryPath = join(qDir, dirName)
    let statOk = true
    try {
      // 目录或链接才当条目；INDEX.json 上面已跳过；散落文件忽略
      statOk = existsSync(entryPath)
    } catch {
      statOk = false
    }
    if (!statOk) continue

    const isLink = isLinkPath(entryPath)
    const prev = cached[dirName] ?? {}
    entries[dirName] = {
      dirName,
      name: prev.name ?? nameOfEntry(entryPath, dirName),
      mode: isLink ? 'link' : 'copy',
      targetRealpath: isLink ? realOf(entryPath) : null,
      fingerprint: fingerprintOf(entryPath),
      disabledAt: typeof prev.disabledAt === 'number' ? prev.disabledAt : null,
      reason: typeof prev.reason === 'string' ? prev.reason : 'user',
      ...(prev.legacy === true ? { legacy: true } : {}),
      ...(prev.unknown === true ? { unknown: true } : {}),
    }
  }

  // 无磁盘条目且库目录本不存在 → 不凭空创建空的 `.disabled/`（否则会给每个根污染出一个空库，
  // 并让宿主第一层多扫一个目录、面板与「根是否干净」判定失真）。
  if (Object.keys(entries).length === 0 && !existsSync(qDir)) return entries

  writeIndex(rootPath, entries)
  return entries
}

/**
 * 列出某根的禁用条目数组。优先读 INDEX；INDEX 缺失/损坏时先 `reconcile` 再返回。
 * （“手删 INDEX 后仍返回条目” —— checklist A5）
 */
export function listQuarantine(rootPath) {
  const file = indexPath(rootPath)
  const hasIndex = existsSync(file) && Object.keys(readIndex(rootPath)).length > 0
  // INDEX 存在但可能落后磁盘（外部直接往 .disabled 里塞）→ 始终以磁盘对齐一次
  const table = hasIndex && diskMatchesIndex(rootPath) ? readIndex(rootPath) : reconcile(rootPath)
  return Object.values(table)
}

/** INDEX 是否与磁盘物理条目一一对应（缺项/多项都算不匹配，触发 reconcile）。 */
function diskMatchesIndex(rootPath) {
  const qDir = disabledDir(rootPath)
  const cached = readIndex(rootPath)
  let names = []
  try {
    if (existsSync(qDir)) names = readdirSync(qDir).filter(n => n !== INDEX_FILE && !n.startsWith('.tmp-'))
  } catch {
    return Object.keys(cached).length === 0
  }
  const cachedKeys = Object.keys(cached)
  if (names.length !== cachedKeys.length) return false
  return names.every(n => cachedKeys.includes(n))
}

/**
 * 四键判定：候选 `{ name, dirName, targetRealpath, fingerprint }` 是否命中禁用库。
 * `name` 统一 `toLowerCase()`（Windows/macOS 大小写不敏感）。命中返回条目，否则 null。
 * 任一非空键相等即命中（targetRealpath / fingerprint 用于识别「换名重建的同一目标」）。
 */
export function isBlockedByDisabled(rootPath, candidate) {
  const entries = listQuarantine(rootPath)
  const lc = (v) => (typeof v === 'string' ? v.toLowerCase() : null)
  const cName = lc(candidate?.name)
  const cDir = lc(candidate?.dirName)
  const cTarget = candidate?.targetRealpath
  const cFp = candidate?.fingerprint

  for (const entry of entries) {
    if (cName && lc(entry.name) === cName) return entry
    if (cDir && lc(entry.dirName) === cDir) return entry
    if (cTarget && entry.targetRealpath && entry.targetRealpath === cTarget) return entry
    if (cFp && entry.fingerprint && entry.fingerprint === cFp) return entry
  }
  return null
}

/** 跨根聚合禁用清单，供 `GET /link/disabled`（每条附 rootPath）。 */
export function collectDisabledAcrossRoots(roots) {
  const out = []
  for (const root of roots) {
    try {
      for (const entry of listQuarantine(root.path)) out.push({ ...entry, rootPath: root.path })
    } catch {
      /* 单根读失败不影响其它根 */
    }
  }
  return out
}

/**
 * 迁移旧禁用语义（一次性，启动时调）：
 * 1. 根内 `<name>.disabled` 遗留改名条目 → move 进 `<root>/.disabled/<name>`；
 *    有旧 tombstone 的带 disabledAt/reason 入 INDEX，无 tombstone 的标 `unknown-disabled`。
 * 2. 旧 `~/.dsh/skill-harbor/disabled.json` 读完改名 `.bak`，此后不再作为主存。
 *
 * 幂等：迁移过的条目已在 `.disabled/`，二次运行不再 move（源已不在）。
 * @param {object} config 提供 dshHome 等
 * @param {Array<{path:string}>} roots 现存的根
 * @param {() => object} readLegacyTable 读旧 disabled.json 的注入点（便于单测）
 * @param {(config:object)=>string} legacyStatePath 旧文件路径解析（便于单测）
 * @returns {{moved:string[], unknown:string[], backedUp:boolean}}
 */
export function migrateLegacyDisabled(config, roots, deps = {}) {
  const legacyStatePath = deps.legacyStatePath ?? null
  const moved = []
  const unknown = []
  let backedUp = false

  for (const root of roots) {
    const rootPath = root.path
    if (!existsSync(rootPath)) continue
    const legacyTable = deps.tableFor ? deps.tableFor(rootPath) : {}

    let layer1 = []
    try {
      layer1 = readdirSync(rootPath)
    } catch {
      continue
    }

    for (const entryName of layer1) {
      if (!entryName.endsWith('.disabled')) continue
      const legacyPath = join(rootPath, entryName)
      const dirName = basename(entryName, '.disabled')
      if (dirName === '') continue
      const dest = join(disabledDir(rootPath), dirName)
      if (existsSync(dest)) continue // 已迁移过

      mkdirSync(disabledDir(rootPath), { recursive: true })
      try {
        renameSync(legacyPath, dest)
      } catch {
        continue // 正被占用等，留给下次；不中断整体迁移
      }
      const tomb = legacyTable[dirName]
      const isLink = isLinkPath(dest)
      const entries = readIndex(rootPath)
      entries[dirName] = {
        dirName,
        name: nameOfEntry(dest, dirName),
        mode: isLink ? 'link' : 'copy',
        targetRealpath: isLink ? realOf(dest) : null,
        fingerprint: fingerprintOf(dest),
        disabledAt: typeof tomb?.disabledAt === 'number' ? tomb.disabledAt : null,
        reason: tomb ? 'migrated' : 'unknown-disabled',
        legacy: true,
        ...(tomb ? {} : { unknown: true }),
      }
      writeIndex(rootPath, entries)
      if (tomb) moved.push(dirName)
      else unknown.push(dirName)
    }
  }

  // 旧 disabled.json → .bak（只作只读迁移源，迁完封存，不再写）
  if (legacyStatePath) {
    const file = legacyStatePath(config)
    if (existsSync(file)) {
      try {
        renameSync(file, `${file}.bak`)
        backedUp = true
      } catch {
        /* 改名失败不影响新库 */
      }
    }
  }

  return { moved, unknown, backedUp }
}
