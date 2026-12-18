# dsh-skill-harbor（技能港湾）

[![npm](https://img.shields.io/npm/v/dsh-skill-harbor)](https://www.npmjs.com/package/dsh-skill-harbor)

DSH 技能管理面板插件：**技能发现 / 遮蔽判定 / 审计 / 拖入安装 / 市场目录**。

语言：[中文](./README.md) · [English](#english-summary)

> 当前 npm latest 为 `0.9.99`（rc 通道 `0.9.99-rc.1`），逐切片记录见 [CHANGELOG](CHANGELOG.md)。证据层、管理面、预算/审计、禁用语义（`.disabled/` 隔离）、拖入地址安装（link/copy）、统筹 Vault 收编均已落；市场线已可**预览 / 安装 / 检查更新 / 按台账卸载**（两段式 preview→apply，远程安装带进度与取消）；面板自 `0.9.71` 起为一整页五页签，`0.9.72`–`0.9.76` 补齐窄屏、引导、提示与键盘导航；`0.9.80`–`0.9.93` 落地设计系统 v2（令牌/原语/卡片/行/状态/头部/抽屉 + 市场/已安装/矩阵/诊断条皮肤 + 动效/暗色对等/图标集）；`0.9.94` 把技能市场列表与已安装台账改为 **3/2/1 卡片网格**（字母块 / 名称 / meta / 徽标 / 2 行描述 / 详情 + 预览安装 / 4px 进度），并补 **6 张同高骨架卡**、可重试错误、刷新 / 加源空态与已安装禁用；`0.9.95` 让外层列表退出 grid，市场改 **4/3/2/1** 响应式列宽，并把卡片头部对齐 MCP 市场（36px 字母块 + 名称/meta 两行、2 行描述、底部详情 / 预览安装）。 `0.9.96` 让技能市场卡片按界面语言读取条目可选 `i18n`（displayName/name/description/tags）并逐字段回退英文原文，同时校验/透传 host manifest 的 `i18n`。 `0.9.97` 让市场冷源扫描超过 8 秒先返回 `warming` 与已缓存部分，客户端自动续等并在到货时填充卡片，不再因 GitHub 抓取慢卡在骨架屏至超时。`0.9.99` 为五个内置源的技能随包提供中文说明（123 条，按英文描述指纹匹配，上游改写后自动回退英文；上游自带 `i18n.zh` 优先）。

## 安装

```bash
dsh plugin --profile <name> add dsh-skill-harbor
```

## 版本线

| 版本 | 内容 | 状态 |
|---|---|---|
| `0.6.x` | 证据层 + 本地管理 + 预算/审计 + 链接技能删除与设置侧栏节 | ✅ 已发布 |
| `0.7.0` | 拖入地址 → 链接/复制（preview/apply/history + 面板拖入区）+ **禁用语义修正**（入口 move 进 `<root>/.disabled/`，不再是改名假禁用） | ✅ 已发布 |
| `0.8.0-rc.x` | 统筹技能库（Vault）：tier 目录表 + 只读矩阵 + 收编 preview/apply/rollback | 预发（未进 npm） |
| `0.9.0-rc.0` | **市场目录**：适配器（GitHub manifest/tree）+ 聚合去重 + 24h 缓存 + `/market/catalog`、`/market/item` + 面板「市场」tab（只读浏览） | 预发 |
| `0.9.0-rc.1` | **市场安装**：安装内核抽取（drop/import/market 同入口）+ `installs.json` 台账（逐文件记账）+ `/market/install-preview`、`/market/install-apply`、`/market/installs` + 面板安装预览卡（自绘两步确认） | 预发 |
| `0.9.0-rc.2` | **市场更新/卸载/长任务**：`/market/update-check`（只读 ref→sha）+ `/market/uninstall`（按台账逐文件删）+ job 表与 `/market/jobs`、`/market/jobs/cancel` + 面板「已装」区与安装进度 | 预发 |
| `0.9.0-rc.3` | **界面文案修正**：卸载上膛态改说「确认卸载」（新键 `marketUninstallYes` ×10 语）+ 已装区行首同名去重；无功能面改动 | 预发 |
| `0.9.0-rc.4` | **面板首屏死锁修复**：市场闸门只在成功后关、总览首屏三次有界重试、`/list` 与 `/market/catalog` 挂 20s 超时；无后端改动 | 预发 |
| `0.9.0-rc.5` | **内置市场源 + 首屏可用性**：5 个钉死 sha 的内置源（只在没登记过源时种一次）+ 首屏最多扫 2 个未缓存源 + 源内 4 路并发抓取 + 下拉先填/选源重拉 + 超时分级 | 预发 |
| `0.9.0-rc.6` | **拖入区可见性修复**：作者样式压过 UA `[hidden]` 导致控件恒可见、`/list` 补 roots 清单（目标根下拉不再空）、无预览时「应用」显式禁用 | 预发 |
| `0.9.0-rc.7` | **统筹 Vault 面板入口**：第五个 tab 出 skill × agent 五态矩阵（Trae 分格 + tier/copy-only/开关/遮蔽标记）+ 收编向导（preview → 两步上膛 apply → rollback），10 语 +36 键；顺带修总览对缺 `shadowedBy` 键的抛穿 | 预发 |
| `0.9.0-rc.8` | **统筹矩阵来源上屏**：行名后给来源芯片（主库 / 哪个 agent:scope 持有它 + 真实路径 title），共享 direct 不再冒充存放位置，状态行补列数 | 预发 |
| `0.9.0` | **0.9.0 线收口（正式）**：市场目录/安装/更新卸载 + 首屏可用性修复 + 统筹 tab 与来源芯片；无新代码，纯晋级 | **正式** |
| `0.9.70-rc.0` | **浅色主题衬底 + 设置节导航图标**：私有令牌层 `--dshh-*`（`:root` 浅 / `body[data-ds-dark-theme]` 暗，值指向宿主真实令牌）+ 卡片真衬底；图标 `style` 改对象并响应 `active` | 预发 |
| `0.9.60`–`0.9.65` | **面板六页签成型**：席位安装（`seat.js`，无 panellist 席位退到页脚按钮）/ 页壳（`shell.js`，页签轨 + 加载·错误·空态）/ 图标集（`icons.js`）/ 过滤排序（`search.js`）/ 窗口化列表（`pager.js`）/ 详情抽屉（`detail.js`） | ✅ 已发布 |
| `0.9.66`–`0.9.69` | **诊断与三类管理视图**：状态条（`status.js`，四值判定 + 过期标记）/ 市场卡（`market-view.js`）/ Vault 矩阵与收编向导（`vault-view.js`）/ 设置模型（`settings-view.js`，默认值与 `src/config.js` 同源） | ✅ 已发布 |
| `0.9.70`–`0.9.71` | **入口与整页装配**：`locale-seat.js` 绑定宿主 locale（服务缺席不抛）+ `page.js` 把页头、五页签、列表、抽屉、诊断条装成一页 | ✅ 已发布 |
| `0.9.72`–`0.9.76` | **窄屏与导航补充**：分类胶囊（`chips.js`，计数由当前行集算）/ 窄屏装配（`responsive.js`，容器查询 + `@supports` 回退）/ 提示条（`toast.js`，队列上限 3 + hover/focus 暂停）/ 首屏引导（`guide.js`，跳过记忆）/ 键盘层（`keyboard.js`，搜索快捷键 + Esc 关层） | ✅ 已发布 |
| `0.9.94` | **技能市场卡片化**：`market-cards.js` 字母块/名称/meta/徽标/2 行描述/详情+预览安装/4px 进度；6 张同高骨架卡、可重试错误、刷新/加源空态；`market.js` 接入 `gridModel/installPhase` 且已安装台账卡片化；10 语词条补齐 | ✅ 已发布 |
| `0.9.95` | **市场网格与卡片对齐**：外层 `.dshh-market-list` 退出 grid（`display:block`）；内层 `.dshh_v2_market_grid` 默认 4 列、1199/899/599 三档降列 + `@supports` 回退；卡片改 CSS Grid 重排（36px 字母块、名称/meta 两行、2 行描述、徽标、底部详情/预览安装、132px 同高） | ✅ 已发布 |
| `0.9.96` | **技能市场内容多语言**：`skin-market-i18n.js` 的 `pickLocalized(entry, lang)` 按条目 `i18n[locale]` 取 displayName/description/tags（`name` 保持稳定包名），缺字段逐项回退英文原文；market-cards raw-state 路径先本地化再 `gridModel`（中文搜索也命中），skin-market 渲染器同样接入；host manifest 的 `i18n` 经 adapter 透传、catalog 校验后随聚合保留 | ✅ 已发布 |
| `0.9.97` | **市场冷缓存续等**：`catalog-warming.js` 的构建池让同源并发共用一个 run、请求最多等 8s 先回 `warming`；路由标 warming/deferred 并继续后台写缓存；客户端自动续等、逐批填充卡片，不再卡骨架屏到 30s 超时 | ✅ 已发布 |
| `0.9.98` | **说明补齐 + 语言跟随**：pending 缓存自动后台重扫、GitHub 瞬时抓取重试（3 次）；市场徽章/排序/筛选 10 语化；`<html lang>` 变化即时重建面板 | ✅ 已发布 |
| `0.9.99` | **内置中文说明**：`copy-zh.js` 为五个内置源 123 条技能随包提供中文说明，按英文描述指纹匹配，上游改写自动回退英文；旧缓存路由侧即时补译文，中文可搜 | ✅ 已发布 |

发布粒度：每个可独立自证的增量一个 rc，**逐版走一遍 tag + GitHub Release + npm publish**（不合并、不事后补号）。完整节点见 `docs/RELEASE-PLAN.md` 与 `docs/RELEASE.md`。

## 结构

```
src/index.js        宿主半（apply(ctx, config)）
src/client.js       客户端半（__ModuleLoader__ 注册，id = 包名）
src/collect/        根枚举 / 观测 / 遮蔽 / 禁用隔离 / 建链 / tier 目录表
src/routes/         HTTP 面（统一前缀 + 信任闸 + CSRF 头）
src/market/         源模型 / 抓取 / zip / 安装 / 适配器 / 目录 / 缓存
src/vault/          统筹技能库：SSOT / 收编计划与事务
scripts/build.mjs   零依赖构建 → lib/
cordis.patch.yml    bundle patch（dsh plugin add 自动挂载）
dsh.plugin.json     DSH 插件清单
docs/               RELEASE.md / RELEASE-PLAN.md / plans/
```

## 背景

DSH 官方没有技能管理界面，且 `packages/bundle/web-app/cordis.patch.yml` 把 `skill-filesystem` / `tool-skill` 在 host 层设为 `disabled: true`，技能发现被下放到 preset（agent scope）层——host 面的 `ctx.skills` 读不到项目/用户技能。本插件要回答：**这个技能到底在哪、谁在遮蔽谁、模型收没收到。**

## License

MIT
---

## English summary

DSH skills-harbor plugin: one page with five tabs (overview / market / installed / vault / settings) plus a scope-aware status bar and a details drawer. It reads the skill roots the host reports, marks shadowed skills, keeps an audit trail, installs dragged URLs as link or copy, and drives the market line through a two-step `preview → apply` flow with per-file bookkeeping, update checks and cancelable long jobs. Since `0.9.94` the market list and installed ledger render as a responsive 3/2/1 card grid (letter block, name, meta with version/license/source, badges, two-line description, Details + Preview install, 4px progress), with six equal-height skeleton cards, a retryable error state, refresh/add-source empty hints, and disabled previews for installed entries. Since `0.9.95` the outer market list no longer participates in the grid, the inner grid defaults to four columns (three at `max-width:1199px`, two at `899px`, one at `599px`, with an `@supports` fallback), and each card re-lays its existing children as a CSS Grid MCP-style header: a 36px letter block across the first two rows, name/meta beside it, a two-line description, badges, and a bottom Details / Preview-install action row at a 132px minimum height. Since `0.9.96` market cards resolve an optional per-entry `i18n` map (`displayName`/`name`/`description`/`tags`) for the UI language, falling back per field to the English original, while the host manifest validates and passes `i18n` through. Since `0.9.97` cold-source scans return a `warming` flag after at most 8 seconds with whatever is cached, the server keeps building in the background, and the client re-polls automatically so market cards fill in progressively instead of stalling on skeletons until the 30-second timeout. Since `0.9.98` transient GitHub failures are retried three times, cached catalogs with pending entries are revalidated automatically in the background, the market sort/chip/verdict/pending labels are localized in all ten UI languages, and the panel rebuilds immediately when the host changes `<html lang>`. Since `0.9.99` the plugin ships a bundled Chinese description table for all 123 entries of the five built-in sources, matched by the sha256 prefix of the English description it was written for; changed upstream copy falls back to English and an upstream-provided `i18n.zh` always wins.

- Entry: `src/client.js` mounts the seat; `src/client/seat.js` registers the panel and falls back to the footer button when the host line has no panellist slot.
- Page: `src/client/page.js` assembles shell, tabs, list, drawer and status bar from the smaller modules shipped in `0.9.60`–`0.9.76`.
- Copy: ten UI languages live in `src/client/locales.js` (`zh, en, ja, ko, fr, de, it, ru, es, pt`); missing keys fall back to the key itself and never throw. Entry copy can additionally carry an optional `i18n` map (`displayName`/`name`/`description`/`tags`); missing fields fall back per field to the top-level copy and `name` stays the stable package id.
- Releases: one source file = one BDD mirror = one version slice; `scripts/bdd-ladder.json` is the only mapping, and `npm test` also checks that ladder against `CHANGELOG.md`.
- Visual v2: design tokens/primitives/card/row/states/header/drawer (`0.9.80`–`0.9.86`) plus market/installed/vault/status skins, unified motion, dark parity and icon set (`0.9.87`–`0.9.93`), then market card/state rendering (`0.9.94`) and the 4/3/2/1 market grid with aligned card headers (`0.9.95`); six visual-v2 screenshots live in `docs/screenshots/visual-v2/`. Skill-market copy now resolves optional per-entry `i18n` per field (`0.9.96`), with the host manifest validating and passing it through.


## 视觉留档（真宿主截图）

以下四张取自 farm 真宿主（DSH `0.3.0-rc.2`）安装 `dsh-skill-harbor@0.9.78` 后的实际渲染：

visual-v2 六张（亮/暗 × 市场/列表/详情）位于 `docs/screenshots/visual-v2/`：`market-light.png`、`market-dark.png`、`list-light.png`、`list-dark.png`、`detail-light.png`、`detail-dark.png`。

| 场景 | 取法 | 文件 |
| --- | --- | --- |
| 宽 · 亮 | 宿主默认视口（1920×1080），浅色令牌 | `docs/screenshots/panel-wide-light.png` |
| 宽 · 暗 | 同上 + 宿主暗色令牌（`body[data-ds-dark-theme]`） | `docs/screenshots/panel-wide-dark.png` |
| 窄 · 亮 | 面板容器收窄到 454px（`flex-basis` 约束），看它在窄容器里的换行与折叠 | `docs/screenshots/panel-narrow-light.png` |
| 窄 · 暗 | 同上 + 暗色令牌 | `docs/screenshots/panel-narrow-dark.png` |

![宽 · 亮](./docs/screenshots/panel-wide-light.png)
![宽 · 暗](./docs/screenshots/panel-wide-dark.png)
![窄 · 亮](./docs/screenshots/panel-narrow-light.png)
![窄 · 暗](./docs/screenshots/panel-narrow-dark.png)