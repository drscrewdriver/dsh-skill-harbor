/**
 * 官方 skill source rank 表 —— **必须与宿主完全一致，不得自创第 8 个 source**。
 *
 * 取证（dsh 0.2.3-alpha.2）：
 * - `packages/skill/skill-filesystem/src/index.ts:36-40`
 *     PROJECT_DSH_RANK = 100 / PROJECT_AGENTS_RANK = 200 /
 *     CUSTOM_RANK = 300 / USER_DSH_RANK = 400 / USER_AGENTS_RANK = 500
 * - `packages/skill/skill/src/index.ts:28,31`
 *     RUNTIME_RANK = 250 / BUNDLED_SKILL_RANK = 600
 *
 * 注意 `runtime` 刻意排在 250，夹在 project-agents 与 custom 之间，**不是最后**。
 * 数字小者胜（用于遮蔽判定）。
 */

/** 七个官方 source，顺序即 rank 升序。 */
export const SOURCES = [
  'project-dsh',
  'project-agents',
  'runtime',
  'custom',
  'user-dsh',
  'user-agents',
  'bundled',
]

/** source → rank。集中一处，单测钉死。 */
export const SOURCE_RANK = Object.freeze({
  'project-dsh': 100,
  'project-agents': 200,
  runtime: 250,
  custom: 300,
  'user-dsh': 400,
  'user-agents': 500,
  bundled: 600,
})

/**
 * 约定根的相对形态。项目根相关项相对 `<projectRoot>`，
 * 用户级项相对 `<home>`；`custom` 由配置注入，无固定路径。
 */
export const ROOT_LAYOUT = Object.freeze({
  'project-dsh': '.dsh/skills',
  'project-agents': '.agents/skills',
  'user-dsh': '.dsh/skills',
  'user-agents': '.agents/skills',
})

/** 取 rank；未知 source 给一个极大值（永不胜出）。 */
export function rankOf(source) {
  return SOURCE_RANK[source] ?? Number.MAX_SAFE_INTEGER
}

/** a 是否比 b 更强（rank 更小）。rank 相同则视为不更强。 */
export function outranks(a, b) {
  return rankOf(a) < rankOf(b)
}
