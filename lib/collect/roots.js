/**
 * 根目录枚举：把 6 个约定根 + custom 解析成具体的 root 列表。
 *
 * 与宿主 `packages/skill/skill-filesystem/src/index.ts:250-270` 的分派保持一致：
 *   项目级 → `<projectRoot>/.dsh/skills` / `<projectRoot>/.agents/skills`
 *   custom → 配置项 `customSkillDirs`（原样）
 *   用户级 → `<dshHome>/skills` / `<agentsHome>/skills`
 *   bundled → `DSH_BUNDLED_SKILL_DIR`（存在才加）
 *
 * 项目根 = 向上找最近的 `.git`（与宿主 `findProjectRoot()` 同义）。
 */
import { existsSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

import { SOURCE_RANK } from './ranks.js'

/**
 * 向上找最近含 `.git` 的目录。找不到返回 null（不回落 cwd——
 * 回落会把用户家目录当成项目根，造出假的项目级技能）。
 */
export function findProjectRoot(startDir) {
  let current = resolve(startDir)
  for (;;) {
    const dotGit = join(current, '.git')
    if (existsSync(dotGit)) return current
    const parent = dirname(current)
    if (parent === current) return null
    current = parent
  }
}

/** 只保留真实存在的目录。 */
function existingDir(path) {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

/**
 * 枚举全部根。
 * @param {object} options
 * @param {string} options.cwd            起始目录（向上找 .git）
 * @param {string} options.dshHome        `~/.dsh` 一类
 * @param {string} options.agentsHome     `~/.agents` 一类
 * @param {string[]} [options.customSkillDirs]
 * @param {string} [options.bundledSkillDir]
 * @returns {Array<{path:string, source:string, rank:number}>} rank 升序
 */
export function collectRoots(options) {
  const { cwd, dshHome, agentsHome, customSkillDirs = [], bundledSkillDir } = options
  const roots = []

  const projectRoot = findProjectRoot(cwd)
  if (projectRoot !== null) {
    roots.push({
      path: join(projectRoot, '.dsh/skills'),
      source: 'project-dsh',
      rank: SOURCE_RANK['project-dsh'],
      projectRoot,
    })
    roots.push({
      path: join(projectRoot, '.agents/skills'),
      source: 'project-agents',
      rank: SOURCE_RANK['project-agents'],
      projectRoot,
    })
  }

  for (const dir of customSkillDirs) {
    roots.push({ path: dir, source: 'custom', rank: SOURCE_RANK.custom })
  }

  if (dshHome) {
    roots.push({ path: join(dshHome, 'skills'), source: 'user-dsh', rank: SOURCE_RANK['user-dsh'] })
  }
  if (agentsHome) {
    roots.push({ path: join(agentsHome, 'skills'), source: 'user-agents', rank: SOURCE_RANK['user-agents'] })
  }
  if (bundledSkillDir && existingDir(bundledSkillDir)) {
    roots.push({ path: bundledSkillDir, source: 'bundled', rank: SOURCE_RANK.bundled })
  }

  // 恒按 rank 升序，下游不必再排
  return roots.sort((a, b) => a.rank - b.rank)
}

/** 只留磁盘上真实存在的根（扫描前过滤，减少无谓 IO）。 */
export function filterExistingRoots(roots) {
  return roots.filter(root => existingDir(root.path))
}
