/**
 * 插件配置 schema（0.1.7+ 形态）。
 *
 * 按 Phase 0 实测：`installSection` 在 0.1.7 已移除，设置卡由 Config 字段
 * 标 `.volatile()` 自动生成。这里只声明字段语义；具体 schema 对象由宿主
 * 的 config schema 机制消费。
 */

/** 单技能公告字符上限的默认值。 */
export const DEFAULT_BUDGET_LIMIT = 4000

/** systemPrompt 公告的硬上限（checklist：开启时 ≤200 字）。 */
export const ANNOUNCEMENT_HARD_LIMIT = 200

/**
 * 配置的默认值与归一化。
 * `managementOnly` 为 true 时**不注册 provider、不注册工具、不碰技能目录**。
 */
export function normalizeConfig(input = {}) {
  return {
    cwd: typeof input.cwd === 'string' ? input.cwd : process.cwd(),
    dshHome: typeof input.dshHome === 'string' ? input.dshHome : undefined,
    agentsHome: typeof input.agentsHome === 'string' ? input.agentsHome : undefined,
    customSkillDirs: Array.isArray(input.customSkillDirs) ? input.customSkillDirs : [],
    bundledSkillDir: typeof input.bundledSkillDir === 'string' ? input.bundledSkillDir : undefined,

    budgetLimit: Number.isFinite(input.budgetLimit) && input.budgetLimit > 0
      ? input.budgetLimit
      : DEFAULT_BUDGET_LIMIT,

    // 默认**不**往 systemPrompt 写公告
    announceToSystemPrompt: input.announceToSystemPrompt === true,

    managementOnly: input.managementOnly === true,
  }
}

/** 公告文本裁剪到硬上限（按码点，不切坏 emoji）。 */
export function clampAnnouncement(text) {
  const chars = [...String(text ?? '')]
  return chars.length <= ANNOUNCEMENT_HARD_LIMIT ? chars.join('') : chars.slice(0, ANNOUNCEMENT_HARD_LIMIT).join('')
}
