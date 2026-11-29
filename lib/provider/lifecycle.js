/**
 * provider 注册与生命周期。
 *
 * 两条硬约束（checklist Must Pass）：
 * 1. `registerProvider` 全部包在 `ctx.effect` 内 —— fiber 销毁时自动注销
 * 2. `mounted()` 守卫覆盖全部异步续体 —— 防止 fiber 已销毁后仍有异步回调注册
 *    （这正是 #24 的形态：`already registered in this scope`）
 *
 * Phase 0 实测（findings）：`registerProvider` 全线返回 `() => void`，可直接当 disposer；
 * `ctx.fiber.uid` 在 dispose 时置 `null`，故用 `uid !== null` 判存活。
 */
import { collectRoots } from '../collect/roots.js'
import { observeSkills } from '../collect/observe.js'
import { applyShadowing } from '../collect/shadow.js'

/**
 * 判断当前 fiber 是否仍挂载。
 * Phase 0 实测：uid 类型是 `number | null`，**不是 optional**，
 * 所以判 `!== null`；用 `=== undefined` 会永远 false（假死守卫）。
 */
export function isMounted(ctx) {
  const fiber = ctx?.fiber
  if (fiber === undefined || fiber === null) return true // 无 fiber 概念的环境放行
  return fiber.uid !== null && fiber.uid !== undefined
}

/**
 * 注册 skill provider。
 * @param {object} ctx   cordis context
 * @param {object} config 插件配置（customSkillDirs / bundledSkillDir / dshHome / agentsHome）
 * @param {object} [deps] 注入点，便于单测
 */
export function installProvider(ctx, config = {}, deps = {}) {
  const { collect = observeSkills, rootsFactory = collectRoots } = deps
  const logger = ctx?.logger ?? console

  const buildProvider = () => ({
    name: 'dsh-skill-harbor',
    async list() {
      // 异步续体守卫：await 之后 fiber 可能已销毁
      if (!isMounted(ctx)) return []
      try {
        const roots = rootsFactory({
          cwd: config.cwd ?? process.cwd(),
          dshHome: config.dshHome,
          agentsHome: config.agentsHome,
          customSkillDirs: config.customSkillDirs ?? [],
          bundledSkillDir: config.bundledSkillDir,
        })
        const registrySummaries = typeof ctx?.skills?.list === 'function' ? await ctx.skills.list() : []
        if (!isMounted(ctx)) return []
        const observations = collect({ roots, registrySummaries })
        return applyShadowing(observations).filter(o => o.shadowedBy === undefined)
      } catch (error) {
        logger.warn?.('[dsh-skill-harbor] provider.list failed', error)
        return []
      }
    },
  })

  // 全部注册包在 effect 内：fiber 销毁 → 自动 dispose
  const dispose = ctx.effect(() => {
    const providerDisposer = ctx.skills.registerProvider(buildProvider)
    return () => {
      try {
        providerDisposer()
      } catch (error) {
        logger.warn?.('[dsh-skill-harbor] provider dispose failed', error)
      }
    }
  }, 'dsh-skill-harbor.registerProvider')

  return dispose
}
