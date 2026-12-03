/**
 * 插件配置 schema（0.1.7+ 形态）。
 *
 * 按 Phase 0 实测：`installSection` 在 0.1.7 已移除，设置卡由 Config 字段
 * 标 `.volatile()` 自动生成。这里只声明字段语义；具体 schema 对象由宿主
 * 的 config schema 机制消费。
 */
import { join } from 'node:path'

/** 单技能公告字符上限的默认值。 */
export const DEFAULT_BUDGET_LIMIT = 4000

/** systemPrompt 公告的硬上限（checklist：开启时 ≤200 字）。 */
export const ANNOUNCEMENT_HARD_LIMIT = 200

/**
 * 解包 schemastery 的 `.volatile()` 访问器。
 *
 * 真机取证（raw cordis 组合，0.6.1）：标了 volatile 的字段经 schema 解析后
 * **不是标量**，而是 `{ get(), [Symbol(cosmokit.volatile.write)] }` 访问器对象 ——
 * 直接读 `input.managementOnly === true` 恒为 false，于是 `managementOnly: true`
 * 形同虚设（provider 照旧注册）。这里统一按「访问器就取值、标量直接用」收敛。
 */
function readConfigValue(value) {
  if (value === null || typeof value !== 'object') return value
  if (typeof value.get === 'function') {
    try {
      return value.get()
    } catch {
      return undefined
    }
  }
  return value
}

/**
 * 配置的默认值与归一化。
 * `managementOnly` 为 true 时**不注册 provider、不注册工具、不碰技能目录**。
 *
 * 根路径默认值（2026-12-04 实机事故）：`dshHome` / `agentsHome` / `bundledSkillDir`
 * 原本**没有默认值**，cordis.patch 里也没配 → 三个根全是 undefined → 只剩 registry
 * 兜底；表现为面板「只有内置 9 条、用户 ~/.agents/skills 的 19 个技能一个都不列」。
 * 这里按环境变量推导，保证零配置也能扫到用户级技能。
 */
export function normalizeConfig(rawInput = {}) {
  const input = rawInput ?? {}
  const budgetLimit = Number(readConfigValue(input.budgetLimit))
  const customSkillDirs = readConfigValue(input.customSkillDirs)

  // DSH_HOME 优先；否则从 USERPROFILE/HOME 推 ~/.dsh（与宿主 resolveProfileDir 同义）。
  const envHome = process.env.USERPROFILE ?? process.env.HOME ?? ''
  const envDshHome = process.env.DSH_HOME
  const dshHome = typeof input.dshHome === 'string' && input.dshHome !== ''
    ? input.dshHome
    : (typeof envDshHome === 'string' && envDshHome !== '' ? envDshHome : (envHome === '' ? undefined : join(envHome, '.dsh')))
  // agentsHome 与 dshHome 同级：~/.agents（宿主 skill 的 user-agents 根）。
  const agentsHome = typeof input.agentsHome === 'string' && input.agentsHome !== ''
    ? input.agentsHome
    : (envHome === '' ? undefined : join(envHome, '.agents'))

  return {
    cwd: typeof input.cwd === 'string' ? input.cwd : process.cwd(),
    dshHome,
    agentsHome,
    customSkillDirs: Array.isArray(customSkillDirs) ? customSkillDirs : [],
    bundledSkillDir: typeof input.bundledSkillDir === 'string' ? input.bundledSkillDir : undefined,

    budgetLimit: Number.isFinite(budgetLimit) && budgetLimit > 0
      ? budgetLimit
      : DEFAULT_BUDGET_LIMIT,

    // 默认**不**往 systemPrompt 写公告
    announceToSystemPrompt: readConfigValue(input.announceToSystemPrompt) === true,

    managementOnly: readConfigValue(input.managementOnly) === true,
  }
}

/** 公告文本裁剪到硬上限（按码点，不切坏 emoji）。 */
export function clampAnnouncement(text) {
  const chars = [...String(text ?? '')]
  return chars.length <= ANNOUNCEMENT_HARD_LIMIT ? chars.join('') : chars.slice(0, ANNOUNCEMENT_HARD_LIMIT).join('')
}
