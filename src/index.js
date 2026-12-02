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
import z from '@deepseek-ai/schemastery'
import { installProvider } from './provider/lifecycle.js'
import { registerRoutes } from './routes/index.js'
import { DEFAULT_BUDGET_LIMIT, normalizeConfig } from './config.js'

export const name = 'dsh-skill-harbor'

export const inject = ['skills']

/**
 * 宿主 Loader row 的 Config —— 设置面的**唯一**入口。
 *
 * 宿主的设置表单只从插件模块导出的 schemastery schema 派生：
 * `packages/settings/settings/src/index.ts:426-429` 读 `entry.fiber.runtime.Config`，
 * `describe()` 里 schema 为 undefined 直接返回 []，再由 `volatileForm(schema)`
 * 收窄成表单（`schema.ts:37-49`，只收 `.volatile()` 字段）。没有 Config 就没有
 * `section[data-plugin-config]`，客户端半注册的槽也永远不会被派发。
 *
 * 为什么 `customSkillDirs` **不**标 volatile：它要重挂 provider 与路由才生效，
 * 标成热改会得到一个「改了没反应」的假面（比没有开关更糟）。
 */
export const Config = z.object({
  budgetLimit: z.number()
    .default(DEFAULT_BUDGET_LIMIT)
    .min(1)
    .max(1_000_000)
    .description('单技能公告字符上限')
    .volatile(),
  announceToSystemPrompt: z.boolean()
    .default(false)
    .description('把技能公告写进 systemPrompt（开启时 ≤200 字）')
    .volatile(),
  managementOnly: z.boolean()
    .default(false)
    .description('只保留只读路由，不注册 provider / 工具')
    .volatile(),
  customSkillDirs: z.array(z.string())
    .default([])
    .description('自定义技能目录（改动需重新挂载）'),
})

export function apply(ctx, rawConfig = {}) {
  const config = normalizeConfig(rawConfig)

  // managementOnly：不注册 provider、不注册工具、不碰 ctx.skills。
  // 只保留只读路由（面板仍能列出它自己扫到的东西）。
  if (!config.managementOnly) {
    installProvider(ctx, config)
  }

  // webServer **不是**静态 inject：它只存在于 Web composition，纯 CLI 里没有。
  // 写进静态 inject 会让无 Web 的 profile 把整插件判成「等不到的依赖」而不激活；
  // 直接读 ctx.webServer 又会撞上 Cordis 的严格代理（`cannot get property
  // "webServer" without inject`，0.5.1 的真实事故）。
  // 因此路由挂在动态注入的子 fiber 上：webServer 就绪才注册，缺席则安静跳过。
  ctx.inject(['skills', 'webServer'], (webCtx) => {
    const disposeRoutes = registerRoutes(webCtx, config)
    webCtx.effect(() => disposeRoutes, 'dsh-skill-harbor.routes')
  })

  return { name, managementOnly: config.managementOnly }
}
