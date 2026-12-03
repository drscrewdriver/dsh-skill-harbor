/**
 * 证据层缓存与读取入口。
 *
 * 每次读取都可能被写路由变更，所以缓存带「代数」：写操作后 bump，
 * 读接口总是先确认代数未变，避免把过期扫描结果当真相。
 */
import { readFileSync } from 'node:fs'

import { collectRoots } from '../collect/roots.js'
import { observeSkills, FILE_STATE } from '../collect/observe.js'
import { applyShadowing } from '../collect/shadow.js'

/** 建立一次扫描结果集，并冻结当次的 allowlist（写路由唯一合法来源）。 */
export function buildSnapshot(config, registrySummaries = []) {
  const roots = collectRoots({
    cwd: config.cwd ?? process.cwd(),
    dshHome: config.dshHome,
    agentsHome: config.agentsHome,
    customSkillDirs: config.customSkillDirs ?? [],
    bundledSkillDir: config.bundledSkillDir,
  })

  const observations = applyShadowing(observeSkills({ roots, registrySummaries }))

  // allowlist：只有 editable 条目才算可写
  // linkedAllowlist：linked 条目的链接路径 —— **仅供「摘链接」动作**，
  // 绝不进内容写路由（目标在别处，跟随写入 = 篡改第三方安装产物，R1 约束）。
  const allowlist = new Set()
  const linkedAllowlist = new Set()
  for (const observation of observations) {
    if (observation.fileState === FILE_STATE.EDITABLE && typeof observation.path === 'string') {
      allowlist.add(observation.path)
    } else if (observation.fileState === FILE_STATE.LINKED && typeof observation.linkPath === 'string') {
      linkedAllowlist.add(observation.linkPath)
    }
  }

  return {
    takenAt: Date.now(),
    roots,
    observations,
    allowlist,
    linkedAllowlist,
    // 面板要看的派生视图
    duplicates: findDuplicates(observations),
  }
}

/** 同名多源（遮蔽关系）分组，供面板展示「谁遮了谁」。 */
export function findDuplicates(observations) {
  const groups = new Map()
  for (const observation of observations) {
    const key = observation.name.toLowerCase()
    const list = groups.get(key) ?? []
    list.push(observation)
    groups.set(key, list)
  }
  return [...groups.values()]
    .filter(list => list.length > 1)
    .map(list => ({
      name: list[0].name,
      count: list.length,
      winner: list.find(o => o.shadowedBy === undefined) ?? null,
      entries: list,
    }))
}

/** 读单个技能正文（只读路径也不接受任意路径）。 */
export function readSkillBody(path, allowlist) {
  if (!allowlist.has(path)) {
    return { ok: false, reason: 'not-in-allowlist' }
  }
  try {
    return { ok: true, content: readFileSync(path, 'utf8') }
  } catch (error) {
    return { ok: false, reason: 'read-failed', message: String(error?.message ?? error) }
  }
}
