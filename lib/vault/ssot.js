/**
 * SSOT 主库定位与收编决策（纯逻辑，不碰盘）。
 *
 * SSOT = `~/.agents/skills`（DSH user-agents 根，rank 500）。收编动作把外部
 * agent 私有目录里的技能**移入** SSOT；同名冲突三策略：
 * - `rank`   先位者胜（按 AGENT_DIRS 出现序 + tier 优先级），败者进 conflicts
 * - `rename` 败者加 `-2,-3` 后缀（不静默删，spec §3 决策）
 * - `skip`   败者跳过并记录
 */
import { join } from 'node:path'

import { AGENT_DIRS, resolveHome } from '../collect/agents.js'

/** tier 越小收编优先级越高（T1 的私有目录本就不该有货，冲突多发生在 T3/T4）。 */
const TIER_ORDER = { T1: 0, T2: 1, T3: 2, T4: 3 }

/**
 * 定位 SSOT 目录。config.agentsHome（`~/.agents`）优先，回落环境变量推导。
 * @returns {{path:string|null, source:string}} source: 'config' | 'env' | 'none'
 */
export function resolveSsot(config = {}) {
  if (typeof config.agentsHome === 'string' && config.agentsHome !== '') {
    return { path: join(config.agentsHome, 'skills'), source: 'config' }
  }
  const home = resolveHome()
  if (home !== null) return { path: join(home, '.agents', 'skills'), source: 'env' }
  return { path: null, source: 'none' }
}

/**
 * 名字规范化为 kebab-case slug（宿主候选契约同口径的字符集）。
 * - 英文/数字/连字符保留；空格与下划线转 `-`；连续 `-` 压平、首尾裁净
 * - 中文等非 ASCII 一律剥离；剥空时给确定性回落 `skill-<b36>`（非随机，重跑稳定）
 */
export function slugifyName(name) {
  const raw = String(name ?? '').trim().toLowerCase()
  const slug = raw
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]+/g, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
  if (slug !== '') return slug
  // 确定性回落：按码点求和转 base36，同名重算结果一致
  let sum = 0
  for (const ch of raw) sum = (sum * 31 + ch.codePointAt(0)) % 0xFFFFFF
  return sum === 0 ? 'skill' : `skill-${sum.toString(36)}`
}

/** slug 撞车时加后缀 `-2,-3,…`（不覆盖已存在名）。 */
export function dedupeSlug(slug, taken) {
  if (!taken.has(slug)) return slug
  for (let n = 2; ; n += 1) {
    const candidate = `${slug}-${n}`
    if (!taken.has(candidate)) return candidate
  }
}

/** 收编优先级：tier 小者先；同级按 AGENT_DIRS 登记序。 */
function adoptPriority(agentId) {
  const index = AGENT_DIRS.findIndex(a => a.id === agentId)
  const agent = index === -1 ? null : AGENT_DIRS[index]
  const tierRank = agent === null ? 9 : (TIER_ORDER[agent.tier] ?? 9)
  return [tierRank, index === -1 ? 999 : index]
}

/**
 * 同名多源收编决策。
 * @param {string} name 原始技能名（大小写不敏感比较交由调用方 key）
 * @param {Array<{agent:string, path?:string, dirReal?:string}>} sources 各外部源的占用条目
 * @param {'rank'|'rename'|'skip'} [policy='rank']
 * @param {Set<string>} [taken] SSOT 已存在的目标名集合（判重名）
 * @returns {{winner:object|null, target:string, reason:string, losers:Array, skipped:Array}}
 */
export function decideAdopt(name, sources, policy = 'rank', taken = new Set()) {
  if (!Array.isArray(sources) || sources.length === 0) {
    return { winner: null, target: '', reason: 'no-source', losers: [], skipped: [] }
  }
  const sorted = [...sources].sort((a, b) => {
    const [atier, aidx] = adoptPriority(a.agent)
    const [btier, bidx] = adoptPriority(b.agent)
    return atier !== btier ? atier - btier : aidx - bidx
  })
  const winner = sorted[0]
  const losers = sorted.slice(1)
  const baseSlug = slugifyName(name)

  if (policy === 'skip') {
    return {
      winner,
      target: dedupeSlug(baseSlug, taken),
      reason: 'rank-priority-skip-losers',
      losers,
      skipped: losers,
    }
  }

  if (policy === 'rename' && losers.length > 0) {
    // 败者各自拿 `-2,-3,…` 后缀名都进库；撞 SSOT 既有名再走 dedupe 递增
    const renamed = losers.map((loser, i) => ({
      ...loser,
      target: dedupeSlug(`${baseSlug}-${i + 2}`, taken),
    }))
    return {
      winner,
      target: dedupeSlug(baseSlug, taken),
      reason: 'rank-priority-rename-losers',
      losers: renamed,
      skipped: [],
    }
  }

  // 默认 rank：败者进 conflicts 待人工裁决，不动
  return {
    winner,
    target: dedupeSlug(baseSlug, taken),
    reason: losers.length > 0 ? 'rank-priority-conflict' : 'single-source',
    losers,
    skipped: [],
  }
}
