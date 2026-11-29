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
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'

import { extractSkillMeta } from './frontmatter.js'
import { filterExistingRoots } from './roots.js'

/** 三态常量，避免散落字符串。 */
export const FILE_STATE = Object.freeze({
  EDITABLE: 'editable',
  PROVIDER_FILE: 'provider-file',
  VIRTUAL: 'virtual',
})

/**
 * 在单个根下枚举技能：两种形态
 * - 目录包 `<root>/<name>/SKILL.md`
 * - 平铺   `<root>/<name>.md`
 * 符号链接**跳过**（不跟随，findings A5）。
 */
export function scanRoot(root) {
  const found = []
  let entries
  try {
    entries = readdirSync(root.path, { withFileTypes: true })
  } catch {
    return found
  }

  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue

    if (entry.isDirectory()) {
      const skillFile = join(root.path, entry.name, 'SKILL.md')
      if (safeIsFile(skillFile)) {
        found.push({ name: entry.name, path: skillFile, dir: join(root.path, entry.name) })
      }
      continue
    }

    if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      // 平铺形态；SKILL.md 本身不算平铺技能（它属于目录包）
      const name = basename(entry.name, entry.name.slice(-3))
      found.push({ name, path: join(root.path, entry.name), dir: null })
    }
  }
  return found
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
        fileState: FILE_STATE.EDITABLE,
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
    observations.push({
      name: summary.name,
      description: summary.description ?? '',
      ...summary.whenToUse === undefined ? {} : { whenToUse: summary.whenToUse },
      source: typeof summary.source === 'string' ? summary.source : 'runtime',
      rank: typeof summary.rank === 'number' ? summary.rank : Number.MAX_SAFE_INTEGER,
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
 * 该条目是否允许写操作。
 * `provider-file` / `virtual` **一律不可写**（UI 层断言也依赖此谓词）。
 */
export function isWritable(observation) {
  return observation.fileState === FILE_STATE.EDITABLE && typeof observation.path === 'string'
}

/** 路径是否存在（用于确认扫描结果未过期）。 */
export function stillExists(observation) {
  return typeof observation.path === 'string' && existsSync(observation.path)
}
