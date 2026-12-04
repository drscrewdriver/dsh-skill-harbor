/**
 * SkillObservation 组装 —— 证据层的核心。
 *
 * 三态 fileState（findings A4，采自 @linxin666，点名 issue #1842）：
 * - `editable`      本面板扫盘解析到了 SKILL.md，携带写路由可信的 path
 * - `provider-file` 官方 registry 报了真实指令文件（SkillSummary.path），但本面板扫描没解析到
 *                   —— 文件存在，说「不存在」正是 #1842；但它不是写路由信任的路径，
 *                   因此**不得提供任何写控件**
 * - `virtual`        registry 压根没报指令文件，「无本地文件」才是准确说法
 */
import { existsSync, readFileSync, readdirSync, statSync, realpathSync } from 'node:fs'
import { basename, join } from 'node:path'

import { extractSkillMeta } from './frontmatter.js'
import { filterExistingRoots } from './roots.js'
import { rankOf } from './ranks.js'

/** 三态常量，避免散落字符串。 */
export const FILE_STATE = Object.freeze({
  EDITABLE: 'editable',
  PROVIDER_FILE: 'provider-file',
  VIRTUAL: 'virtual',
  /**
   * 链接（symlink / junction / reparse point）。
   *
   * 2026-12-04 实机：`~/.agents/skills/ego-browser` 是指向
   * `C:\Program Files\Citro Labs\...\ego-skills\ego-browser` 的 junction。
   * Node 的 `dirent.isSymbolicLink()` 对 junction 返回 **true**，而 `statSync`
   * 仍能读穿它 —— 于是旧代码 `if (entry.isSymbolicLink()) continue` 把它
   * **静默跳过**：插件面板不显示、不认为可激活，但宿主 DSH 照样跟随链接读取，
   * 模型能看见并调用它。表现为「面板没有 / DSH 却在用」。
   *
   * 这里把它显式识别成第四态：可见、可判定、**目标只读**（绝不跟随写入），
   * 并提供「禁用」= 只摘链接本身（反篡改：不碰目标文件）。
   */
  LINKED: 'linked',
})

/** 该 entry 是否是指向别处的链接（junction / symlink / reparse point）。 */
function isLinkEntry(entry) {
  // Node 对 Windows junction 也返回 true（实测），所以这一条已覆盖 junction。
  if (typeof entry.isSymbolicLink === 'function' && entry.isSymbolicLink()) return true
  return false
}

/**
 * 解析链接指向的真实目标（绝对路径）。无法解析时返回 null。
 * 只读操作：不修改文件系统。
 */
function resolveLinkTarget(path) {
  try {
    return realpathSync.native ? realpathSync.native(path) : realpathSync(path)
  } catch {
    return null
  }
}

/**
 * 在单个根下枚举技能：两种形态
 * - 目录包 `<root>/<name>/SKILL.md`
 * - 平铺   `<root>/<name>.md`
 *
 * 链接（symlink / junction）**不再静默跳过**：识别为 `linked` 并记录目标
 * （`linkTarget`）与链接自身路径。可选 `includeLinked:false` 恢复旧的跳过行为。
 */
export function scanRoot(root, options = {}) {
  const { includeLinked = true } = options
  const found = []
  let entries
  try {
    entries = readdirSync(root.path, { withFileTypes: true })
  } catch {
    return found
  }

  for (const entry of entries) {
    // 隐藏目录/文件不算技能：`.disabled`（rc.0 隔离库）、`.system`（宿主跳过）、其它点前缀。
    // 宿主 discoverRoot 读不到第二层，这里连第一层的隔离目录也显式排除，面板与 host 口径一致。
    if (entry.name.startsWith('.')) continue
    const entryPath = join(root.path, entry.name)
    const linked = isLinkEntry(entry)

    if (linked) {
      if (!includeLinked) continue
      // 读穿链接看是不是技能目录包；读不穿（目标不存在）也照样登记，
      // 让用户看到「断链」而不是人间蒸发。
      const skillFile = join(entryPath, 'SKILL.md')
      const readable = safeIsFile(skillFile)
      found.push({
        name: entry.name,
        path: readable ? skillFile : entryPath,
        dir: entryPath,
        linked: true,
        linkTarget: resolveLinkTarget(entryPath),
        broken: !readable && !safeIsDir(entryPath),
      })
      continue
    }

    if (entry.isDirectory()) {
      const skillFile = join(entryPath, 'SKILL.md')
      if (safeIsFile(skillFile)) {
        found.push({ name: entry.name, path: skillFile, dir: entryPath })
      }
      continue
    }

    if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      // 平铺形态；SKILL.md 本身不算平铺技能（它属于目录包）
      const name = basename(entry.name, entry.name.slice(-3))
      found.push({ name, path: entryPath, dir: null })
    }
  }
  return found
}

function safeIsDir(path) {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

function safeIsFile(path) {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

/** 渐进披露第一层的字符数：name + description + whenToUse，不含正文。 */
export function announcementChars(meta) {
  const parts = [meta.name ?? '', meta.description ?? '', meta.whenToUse ?? '']
  return parts.reduce((sum, part) => sum + [...part].length, 0)
}

/**
 * 扫描全部根，产出 SkillObservation[]（尚未做遮蔽判定）。
 * registrySummaries 是官方 `ctx.skills.list()` 的结果，用于补齐 provider-file / virtual。
 */
export function observeSkills({ roots, registrySummaries = [] }) {
  const observations = []
  const scanned = new Map() // name -> observation

  for (const root of filterExistingRoots(roots)) {
    for (const hit of scanRoot(root)) {
      let text
      try {
        text = readFileSync(hit.path, 'utf8')
      } catch {
        continue
      }
      const meta = extractSkillMeta(text)
      const name = meta.name !== '' ? meta.name : hit.name

      const observation = {
        name,
        description: meta.description,
        ...meta.whenToUse === undefined ? {} : { whenToUse: meta.whenToUse },
        source: root.source,
        rank: root.rank,
        path: hit.path,
        fileState: hit.linked ? FILE_STATE.LINKED : FILE_STATE.EDITABLE,
        ...hit.linked ? { linkTarget: hit.linkTarget ?? null, linkPath: hit.dir, linkBroken: hit.broken === true } : {},
        modelInvocable: !meta.disableModelInvocation,
        announcementChars: announcementChars(meta),
      }
      observations.push(observation)
      if (!scanned.has(name)) scanned.set(name, observation)
    }
  }

  // 官方 registry 报了、我们没扫到的：区分 provider-file / virtual
  for (const summary of registrySummaries) {
    if (scanned.has(summary.name)) continue
    const hasPath = typeof summary.path === 'string' && summary.path !== ''
    const source = typeof summary.source === 'string' ? summary.source : 'runtime'
    observations.push({
      name: summary.name,
      description: summary.description ?? '',
      ...summary.whenToUse === undefined ? {} : { whenToUse: summary.whenToUse },
      source,
      // summary.rank 常缺省；此时按官方 source→rank 表兜底，而不是
      // MAX_SAFE_INTEGER（否则面板「优先级」列全显示 9007199254740991，
      // 且遮蔽判定永远判 bundled 被压住）。见 2026-12-04 实机事故。
      rank: typeof summary.rank === 'number' ? summary.rank : rankOf(source),
      ...hasPath ? { path: summary.path } : {},
      fileState: hasPath ? FILE_STATE.PROVIDER_FILE : FILE_STATE.VIRTUAL,
      modelInvocable: summary.invocation?.model === true,
      announcementChars: announcementChars({
        name: summary.name,
        description: summary.description,
        whenToUse: summary.whenToUse,
      }),
    })
  }

  return observations
}

/**
 * 该条目是否允许**内容写**操作。
 * `provider-file` / `virtual` / `linked` **一律不可写**：
 * linked 的目标在别处（可能是 Program Files 等只读/系统位置），
 * 跟随写入等于篡改第三方安装产物 —— 明确禁止。
 */
export function isWritable(observation) {
  return observation.fileState === FILE_STATE.EDITABLE && typeof observation.path === 'string'
}

/**
 * 该条目是否允许**摘除链接**（反篡改「禁用」）。
 *
 * 语义：只删链接本身（symlink/junction），**绝不触碰链接目标**。
 * 删除后宿主 DSH 就无法再通过这个路径读到底层技能，而目标文件毫发无损。
 *
 * 判定：必须是 linked 态、必须能解析出目标、且链接路径本身是一个真实存在的
 * 目录项（否则没东西可删）。
 */
export function canUnlink(observation) {
  return observation.fileState === FILE_STATE.LINKED
    && typeof observation.linkPath === 'string'
    && typeof observation.linkTarget === 'string'
    && observation.linkTarget !== ''
}

/** 路径是否存在（用于确认扫描结果未过期）。 */
export function stillExists(observation) {
  return typeof observation.path === 'string' && existsSync(observation.path)
}
