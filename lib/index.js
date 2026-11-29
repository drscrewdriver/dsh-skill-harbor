/**
 * dsh-skill-harbor — host half.
 *
 * Phase 1：证据层（扫描 / 三态 / 遮蔽 / provider）
 * Phase 2：本地管理（受闸 HTTP 路由 + 导入）
 * Phase 3：审计与预算
 *
 * Phase 0 实测结论（findings.md）：
 * - `ctx.skills.registerProvider` 全线返回 `() => void`，可直接当 disposer
 * - `ctx.fiber.uid` 为 `number | null`，dispose 后置 `null`
 * - `SkillSummary.path` 自 0.1.7-alpha.1 起存在（engines 下界依据）
 */
import { installProvider } from './provider/lifecycle.js'
import { registerRoutes } from './routes/index.js'
import { normalizeConfig } from './config.js'

export const name = 'dsh-skill-harbor'

export const inject = ['skills']

export function apply(ctx, rawConfig = {}) {
  const config = normalizeConfig(rawConfig)

  // managementOnly：不注册 provider、不注册工具、不碰 ctx.skills。
  // 只保留只读路由（面板仍能列出它自己扫到的东西）。
  if (!config.managementOnly) {
    installProvider(ctx, config)
  }

  const disposeRoutes = registerRoutes(ctx, config)
  ctx.effect(() => disposeRoutes, 'dsh-skill-harbor.routes')

  return { name, managementOnly: config.managementOnly }
}
