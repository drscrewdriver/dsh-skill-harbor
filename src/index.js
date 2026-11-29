/**
 * dsh-skill-harbor — host half.
 *
 * Phase 1（证据层）：扫描 6 个约定根、解析 frontmatter、三态判定、遮蔽判定，
 * 通过 provider 把结果交给官方 skill registry。
 * Phase 2（本地管理）：受闸保护的 HTTP 路由（列表/读/启停/更新/删除）。
 *
 * Phase 0 实测结论（findings.md）：
 * - `ctx.skills.registerProvider` 全线返回 `() => void`，可直接当 disposer
 * - `ctx.fiber.uid` 为 `number | null`，dispose 后置 `null`
 * - `SkillSummary.path` 自 0.1.7-alpha.1 起存在（engines 下界依据）
 */
import { installProvider } from './provider/lifecycle.js'
import { registerRoutes } from './routes/index.js'

export const name = 'dsh-skill-harbor'

export const inject = ['skills']

export function apply(ctx, config = {}) {
  installProvider(ctx, config)

  // webServer 可能不存在（纯 CLI 场景）→ registerRoutes 内部自行降级
  const disposeRoutes = registerRoutes(ctx, config)
  ctx.effect(() => disposeRoutes, 'dsh-skill-harbor.routes')
}
