## 0.10.0 — 2027-01-02

- **`dsh.dataDirs` 协议 v2 声明**：`package.json` 的 `dsh` 字段新增机器可读数据目录声明 `dsh-skill-harbor-data`（`root: "dshHome"`、`path: "skill-harbor"`、`role: "config"`，排除 `diag*.jsonl` 诊断日志），使备份/迁移/同步工具可自动发现技能库、市场缓存、来源与设置数据。仅静态元数据，不新增运行时依赖，不改存储逻辑。
- 验证：`dsh-data-dirs validate` ok（v2，1 area，0 error / 0 warning）；typecheck / lint / test / build 全绿。

## 0.9.102 — 2026-12-29

**0.4.0-rc.1 认证闸声明面更新（`<0.5.0-0`）。**

- `engines.dsh`、`dsh.plugin.json` 与 3 个 `@deepseek-ai/dsh-*` peer 上界从 `<0.4.0-0` 抬到 `<0.5.0-0`；无业务代码改动。

## 0.9.101 — 2026-12-18

**bundle 列表磁贴图标转正：新增 icon.svg，package.json 声明 `icon` 字段。**

- 新增 `icon.svg`（固定色，经宿主 `<img>` 渲染为 bundle 列表磁贴）。
- `package.json`：新增 `"icon": "icon.svg"`，`files[]` 收录 `icon.svg`。

## 0.9.101-rc.1 — 2026-12-18

- 预发布：bundle 列表磁贴图标转正（新增 icon.svg + package.json `icon` 字段 + files 收录）；正式版为同构建双发。

## 0.9.100-rc.1 — 2026-12-18

- 预发布：BDD 镜像 `bdd/client/mount-sheet.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.100 — 2026-12-18

**挂载高度链修复：宿主容器 overflow:hidden 时市场可滚动（desktop 真机症状）。**

- `src/client/mount-sheet.js`（本切片源文件）：挂载高度链约束真源 —— `.dshh-mount`（flex 列 + height:100%）、`.dshh-mount > div`（匿名 wrapper 层）、`.dshh-root`（flex 列 + min-height:0 + overflow:hidden）、`.dshh-root > .dshh-body`（内容区自管滚动）；并输出 `MOUNT_INLINE_STYLE` 挂载容器内联兜底。对齐 dsh-mcp-registry 0.3.94 的 wrapper 修复。
- `src/client/panel.js`：面板样式表 splice `MOUNT_SHEET`；内容区 body 挂 `.dshh-body` 类。
- `src/client/mount.js`：React 挂载容器使用 `MOUNT_INLINE_STYLE` 内联兜底。
- 测试：新增 `tests/mount-chain.test.mjs`（删任一规则即红）；webfarm 真浏览器验收：宿主 rc.2 + 发布包，`.dshh-body` CH=940/SH=7084，CDP 真滚轮 scrollTop 0→900→6144=max（2026-12-18）。

## 0.9.99-rc.1 — 2026-12-18

- 预发布：BDD 镜像 `bdd/market/copy-zh.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.99 — 2026-12-18

**技能市场内置中文说明：五个内置源的 123 条技能说明随包提供中文，按英文原文指纹匹配，上游改写后自动回退英文。**

- `src/market/copy-zh.js`（本切片源文件）：新增 `BUNDLED_ZH_COPY` 表（123 条，键为 `<owner>/<repo>/<name>`，值为 [英文描述 sha256 前 16 位, 中文说明]）；`withBundledZhCopy(entries, sourceLabel?)` 仅在指纹匹配时附加 `i18n.zh.description`，不改顶层英文原文、不修改入参；上游 manifest 自带 `i18n.zh` 优先；描述被上游改写（指纹不匹配）时自动回退英文，不显示过期译文。
- `src/market/catalog.js`：`normalizeEntries` 在构建目录时应用内置译文（新缓存带 i18n）；`filterEntries` 把各语言 i18n 文案纳入搜索，中文关键词能命中中文说明。
- `src/routes/market.js`：`/market/catalog` 在聚合后、过滤前对旧缓存条目补内置译文（老缓存无需重抓即可显示中文）；`/market/item` 的 entry 同样补译文。
- 测试：新增 `tests/market-copy-zh.test.mjs`（覆盖五个内置源、指纹格式、匹配附加、改写回退、上游 i18n 优先、normalizeEntries 附加、中文搜索、旧缓存经路由返回中文说明）；`node --test` 672 passed、lint 0 errors、build 绿、BDD 98 slices。

## 0.9.98-rc.1 — 2026-12-18

- 预发布：BDD 镜像 `bdd/market/fetch-retry.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.98 — 2026-12-18

**技能市场说明补齐与界面语言跟随：pending 条目自动重扫、瞬时抓取重试、徽章/排序/筛选 10 语化，宿主切语言即时跟随。**

- `src/market/fetch-retry.js`（本切片源文件）+ `src/market/fetch.js` + `src/market/adapter.js`：新增有界瞬时重试（timeout / fetch-failed / 429 / 5xx，等待 150ms、450ms，共 3 次）；404 / 403 / 超限保持终态不重试。`raw.githubusercontent.com` 单次短探（6s）失败后回退到 `cdn.jsdelivr.net/gh/<owner>/<repo>@<commitSha>/<path>` 的钉死 commit 镜像（白名单新增 CDN 主机，仍只走 HTTPS）。`fetchText`/`fetchJson`/`fetchArchive` 全部走重试；`list` 的 manifest 与 `resolve` 的 SKILL.md 均先 raw 后镜像，tree API 不变。
- `src/routes/market.js`：命中缓存但含 `pending` 条目时先照常回旧缓存，同时在后台按源重扫补正文（10 分钟冷却，防失败循环）；响应 `warming:true` 让客户端自动续拉，下一趟起拿到补齐 description 与 audit。
- `src/client/lang.js` + `mount.js` + `seat.js`：`detectLang()` 优先读宿主 `<html lang>`（其次 navigator）；MutationObserver 订阅 `<html lang>`，面板与侧栏/设置槽在宿主切换语言时重建（含市场区），不再停留在旧语言。
- `src/client/locales.js`（10 语全套）：新增 `marketAll/marketRejected/marketSortName/marketSortSource/marketSortAudit/marketVerdictOk/marketVerdictWarn/marketVerdictFail/marketVerdictUnknown/marketPendingDescription`。
- `src/client/market.js` + `visual/skin-market.js` + `market-cards.js` + `market-view.js`：排序下拉（按名称/来源/审计）、筛选「全部」、审计徽章（通过/警告/未通过/待补全）、拒绝计数、预览审计档位全部走字典；pending 条目显示本地化「说明待补全，正在重试获取…」占位而非空白。
- 测试：新增 `tests/market-reliability.test.mjs`（fetchText 瞬时失败重试成功、404 不重试、pending 缓存命中后台重扫补齐 description/audit、detectLang 优先 `<html lang>`）；`tests/market-panel.test.mjs` 增 zh/en 市场文案本地化断言并更新旧「英文档位原样透出」断言；node --test 665 passed、lint 0 errors、build 绿。实测 live catalog build：5 个内置源 129 条（去重后 122）全部 withDesc=129、pending=0、ok=125（其余 4 条为 warn）。
- 真机取证（webfarm 0.3.0-rc.2）：0.9.98 tarball 安装后，缓存自动重扫把 122 张卡片从 pending=112/withDesc=10 补到 pending=0/withDesc=122/ok=119；英文宿主显示 Entries/Source/By name/All/Passed/Warning，宿主切中文后 `<html lang>` 变化即时重建面板为 总览…/按名称/全部/通过/警告，切回英文同样即时；MCP 市场真实滚轮仍 0→21=max（clientH=967, scrollH=988）。

## 0.9.97-rc.1 — 2026-12-18

- 预发布：BDD 镜像 `bdd/market/catalog-warming.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.97 — 2026-12-18

**技能市场冷缓存续等：GitHub 慢源不再把首屏卡在骨架屏直到 30 秒超时。**

- `src/market/catalog-warming.js`（本切片源文件）：新增 `createCatalogBuildPool` / `waitForCatalogBuilds` / `CATALOG_WARM_WAIT_MS`（8s）。同一源（id + commitSha）的并发请求共用一趟抓取；请求最多等 8 秒，未完成的构建继续在后台跑完并写缓存，后续请求直接接上同一 run。
- `src/routes/market.js`：首屏按预算选中的冷源改为并发启动并经过构建池/截止等待；响应新增 `warming`，未落定的源标 `deferred + warming`，已落定的源照常带条目返回；缓存、diag 与失败分支语义不变。
- `src/client/market.js`：`state.warming` 保持加载态（已有部分条目则正常显示卡片）；`warming=true` 时按 `warmPollMs` 自动续拉，直到服务端收齐后停止；离屏（`isConnected=false`）不续等。
- 测试：`tests/market-defaults.test.mjs` 增慢源门闩用例（请求 <1s 返回 warming、后台完成后续等拿到条目、manifest 只抓一趟）；`tests/market-panel.test.mjs` 增 warming 自动续等/停止断言；node --test 658 passed、lint 0 errors、build 绿。
- 真机取证：webfarm 0.3.0-rc.2 清空 harbor 缓存后打开市场，冷源分三批到货，卡片数 0→35→60→100→122 自动填充，最终状态行 `条目: 122 · 来源: 5 · 缓存: 3m`，无 30 秒超时/错误态（`.tmp/farm-warmfix-{mid,final}.png`）。
## 0.9.96-rc.1 — 2026-12-18

- 预发布：BDD 镜像 `bdd/client/visual/skin-market-i18n.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.96 — 2026-12-18

**技能市场内容多语言：卡片按界面语言读取条目可选 `i18n`，缺译文字段逐项回退英文原文。**

- `src/client/visual/skin-market-i18n.js`（本切片源文件）：新增 `pickLocalized(entry, lang)` —— 条目可选 `i18n[locale]`（displayName / name / description / tags）；缺字段逐项回退顶层文案；`name` 保持稳定包名，`displayName` 承载译名（bucket.displayName → bucket.name → 顶层 displayName/name）；`localized` 标记至少一个字段命中；locale 精确 tag → 基语言，支持 zh-CN / ja-JP 等地区 tag 与任意第三语言，未知语言回退顶层原文。
- `src/client/market-cards.js` + `src/client/market.js` + `src/client/panel.js`：市场卡片 raw-state 路径先用 `pickLocalized(entry, lang)` 再 `gridModel`（过滤/搜索与展示均用译文），`card.id` 与安装/详情仍用原 id/name；`createMarketSection({api,t,lang})` 接收 panel 的 `lang` 并传给卡片 handlers；`src/client/visual/skin-market.js` 的 renderMarketCards / renderMarketView 同样走 `pickLocalized`。
- host：`src/market/adapter.js` 的 `parseManifest` 透传对象型 `i18n`；`src/market/catalog.js` 新增 `normalizeEntryI18n` 校验 locale key（`^[a-z]{2}(-[A-Z]{2})?$`）与字段上限（displayName/name 80、description 4000、tags ≤64×≤64），坏 locale key/超限字段单独丢弃、技能条目保留；`normalizeEntries` 只输出非空 `i18n` 且 `aggregateCatalog` 聚合后保留；旧 manifest 无 `i18n` 行为不变。harbor 无内置技能条目（内置是 5 个远端源），不伪造上游译文。
- 测试：新增 `tests/market-i18n.test.mjs`（9：pickLocalized 全命中/部分/全缺/tags 回退/地区/ja-JP/显式 en/坏形状，market-cards zh/en 与中文搜索、id 稳定，legacy 渲染器，host manifest→normalize→aggregate 透传与字段级丢弃，createMarketSection lang 接线）；`tests/visual-skin-market.test.mjs` 增 zh/en/ja 回退断言；node --test 655 passed，lint 0 errors，build 绿。
- B 切片：BDD 镜像 `bdd/client/visual/skin-market-i18n.feature` 对应 `src/client/visual/skin-market-i18n.js`。


## 0.9.95-rc.1 — 2026-12-18

- 预发布：BDD 镜像 `bdd/client/visual/skin-market-grid.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.95 — 2026-12-18

**技能市场网格与卡片对齐：外层列表退出 grid，内层 4/3/2/1 列，卡片按 MCP 市场样式重排。**

- `src/client/visual/skin-market-grid.js`（本切片源文件）：新增 `marketGridRules()`，产出外层 `.dshh-market-list` 的 `display:block;width:100%`、内层 `.dshh_v2_market_grid`（含已安装台账）的 `repeat(4,minmax(0,1fr))` 默认列，以及 `max-width:1199px`→3 列、`899px`→2 列、`599px`→1 列三档 `@container` 降列和 `@supports not (container-type:inline-size)` 同断点回退；`src/client/visual/skin-market.js` 在列表/卡片段与断点段各调用一次，输出顺序不变。
- 卡片用 CSS Grid 重排既有子节点：36px 字母块跨两行 + 右侧名称/meta 两行头部、2 行描述、徽标、底部「详情 / 预览安装」操作；`min-height:132px`、`padding:14px 16px`、hover 用 interactive-bg-hover + border-l2 + elevation.e1、focus-visible 统一环。
- 修复两层 grid 嵌套把内层卡片压到约 160px 的缺陷；headless Chromium 实测：容器 1640 首行 4 卡（卡宽 401）、1000（≈1280 窗口）3 卡（325）、620 两卡，内层 grid 与外层 listBox 同宽（ratio 1.000）。
- B 切片：BDD 镜像 `bdd/client/visual/skin-market-grid.feature` 对应 `src/client/visual/skin-market-grid.js`。

## 0.9.94-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/market-cards.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.94 — 2026-12-17

**技能市场卡片化：卡片网格 3/2/1、骨架/错误/空态三分支与已安装台账卡片化。**

- `src/client/market-cards.js`：`marketCards.renderMarketCards` 用 `gridModel(cardModel(...))` 渲染字母块/名称/meta（含 version/license/source）/徽标/2 行描述/详情+预览安装/4px 进度；`marketCards.renderMarketState` 提供 6 张同高骨架卡、可重试错误、刷新/加源空态。顶层只留 `marketCards` 命名空间避开内联重复闸。
- 接线：`src/client/market.js` 的 `renderList` 改用卡片与状态分支，已安装台账卡片化；`src/client/market-view.js` 的 `cardModel` 补 version/license/source 到 meta、`gridModel` 增 `kind`；`src/client/visual/skin-market.js` 增 actions/detail/state/skeleton 类；`src/client/locales.js` 10 语新词条。
- 测试：`tests/market-cards.test.mjs`（9 例）、`tests/market-panel.test.mjs`（更新为新卡片 DOM 并增状态分支 3 例）、`tests/market-view.test.mjs`（meta/kind）、`tests/visual-skin-market.test.mjs`（新类与同高骨架）。
- B 切片：BDD 镜像 `bdd/client/market-cards.feature` 对应 `src/client/market-cards.js`。

## 0.9.93-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/icons.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.92-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/dark-parity.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.91-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/motion.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.90-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/skin-status.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.89-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/skin-vault.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.88-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/skin-skills.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.87-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/skin-market.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.86-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/drawer.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.85-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/header.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.84-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/states.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.83-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/row.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.82-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/card.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.81-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/primitives.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.80-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/visual/tokens.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.79-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/row-icon.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.93 — 2026-12-17

**统一图标集：currentColor、16/18/20 三档、24 viewBox、无裸 hex/fill 字面量。**

- `src/client/visual/icons.js`：`ICONS` 路径集（10 枚）、`ICON_SIZES`/`iconSize`、`iconMarkup`/`renderIcon`、`iconCss`、`assertIconClean`。
- 测试：`tests/visual-icons.test.mjs`（4 例；三档尺寸、viewBox 对齐、无裸 hex/fill）。
- S3 无新截图。
- B 切片：BDD 镜像 `bdd/client/visual/icons.feature` 对应 `src/client/visual/icons.js`。

## 0.9.92 — 2026-12-17

**暗色对等：徽标底/次文/边框对比度修正（令牌 pair 表驱动，≥4.5，无裸 hex）。**

- `src/client/visual/dark-parity.js`：`relativeLuminance`/`contrastRatio`、`DARK_PAIRS`（6 组暗色 pair 全部 ≥4.5）、`darkParityCss()`/`injectDarkParityStyles`。
- `src/client/status.js`：渲染状态条时注入暗色对等样式。
- 测试：`tests/visual-dark-parity.test.mjs`（4 例；对比度计算与全部 pair 断言、无裸 hex）。
- 暗色截图 3 张并入 Phase 4 验收收口（见 task_5_3）。
- B 切片：BDD 镜像 `bdd/client/visual/dark-parity.feature` 对应 `src/client/visual/dark-parity.js`。

## 0.9.91 — 2026-12-17

**统一动效：显式过渡属性、焦点环与减少动效（transition: all 计数 0、reduce 全停）。**

- `src/client/visual/motion.js`：`transitionFor`（过滤 all）、`motionCss()`（焦点环/shimmer/reduce 全停）、`injectMotionStyles`。
- `src/client/status.js`：渲染状态条时注入统一动效样式。
- 测试：`tests/visual-motion.test.mjs`（4 例；扫描 visual 目录断言 transition all 计数 0）。
- S3 无新截图。
- B 切片：BDD 镜像 `bdd/client/visual/motion.feature` 对应 `src/client/visual/motion.js`。

## 0.9.90 — 2026-12-17

**诊断条皮：网关/监听器/预算三格 + 严重度染边（映射表驱动）。**

- `src/client/visual/skin-status.js`：`SEVERITY_TONE_TABLE`/`severityTone`/`severityRank`、`statusSkinCss()`/`injectSkinStatusStyles`。
- `src/client/status.js`：状态格补 `data-tone`（来自严重度映射），注入 v2 状态条样式。
- 测试：`tests/visual-skin-status.test.mjs`（4 例，回退即红）。
- 截图 2 张并入 Phase 4 验收收口（见 task_5_3）。
- B 切片：BDD 镜像 `bdd/client/visual/skin-status.feature` 对应 `src/client/visual/skin-status.js`。

## 0.9.89 — 2026-12-17

**统筹矩阵皮：格子密度、悬停说明与图例模型（独立实现）。**

- `src/client/visual/skin-vault.js`：`matrixCoord` 坐标纯函数、`vaultCellTone`/`cellLegend`、`renderVaultLegend`、`vaultSkinCss()`/`injectSkinVaultStyles`。
- `src/client/vault-view.js`：矩阵格子补 `data-row`/`data-col`/`data-coord` 与 hover `title` 说明，并注入 v2 皮肤样式。
- 测试：`tests/visual-skin-vault.test.mjs`（6 例，回退即红）。
- 截图 2 张并入 Phase 4 验收收口（见 task_5_3）。
- B 切片：BDD 镜像 `bdd/client/visual/skin-vault.feature` 对应 `src/client/visual/skin-vault.js`。

## 0.9.88 — 2026-12-17

**已安装技能列表皮：40px 行、批量选择与状态徽标（独立实现）。**

- `src/client/visual/skin-skills.js`：`SKILLS_SKIN` 类名组、`toggleSelection`/`selectionCount` 批量选择纯函数、`skillStatus`/`statusToneClass` 状态映射、`renderSkillRow`、`skillsSkinCss()`/`injectSkinSkillsStyles`。
- `src/client/page.js`：技能行改走 `renderSkillRow`（复选框/标题/元信息/状态徽标），注入皮肤样式。
- 测试：`tests/visual-skin-skills.test.mjs`（5 例，回退即红）。
- 截图 2 张并入 Phase 4 验收收口（见 task_5_3）。
- B 切片：BDD 镜像 `bdd/client/visual/skin-skills.feature` 对应 `src/client/visual/skin-skills.js`。

## 0.9.87 — 2026-12-17

**技能市场卡化（重点面）：页头计数/排序、分类胶囊、3/2/1 网格与 4px 进度。**

- `src/client/visual/skin-market.js`：`SKIN_MARKET` 类名组、`marketViewState` 四态分支、`clampProgress`（0–100 钳制）、`sortEntries`/`categoryChips`/`letterOf`、`renderMarketHeader`/`renderCategoryRow`/`renderMarketCards`/`renderMarketView`、`updateCardProgress`（只更新单卡）。
- `src/client/market.js`：市场区套用 v2 根类与样式，头部计数/排序段、分类胶囊行、卡片字母块、2 行描述与 4px 进度条。
- 测试：`tests/visual-skin-market.test.mjs`（8 例，回退即红）。
- 真机截图 6 张留档并入 Phase 4 验收收口（见 task_5_3）。
- B 切片：BDD 镜像 `bdd/client/visual/skin-market.feature` 对应 `src/client/visual/skin-market.js`。

## 0.9.86 — 2026-12-17

**详情抽屉：右侧 420px 覆盖层、背景遮罩、180ms 进场与焦点归还（独立实现）。**

- `src/client/visual/drawer.js`：`DrawerVisual`（对话框/遮罩关闭/关闭按钮）、`drawerDuration`（motion.enter / reduce 0ms）、`restoreFocus` 焦点还原、`drawerCss()` 与 `injectDrawerStyles`。
- `src/client/detail.js`：技能详情抽屉加挂 v2 类与样式表，打开记录焦点、关闭还原焦点；原 Esc/遮罩关闭保持。
- 测试：`tests/visual-drawer.test.mjs`（6 例，回退即红）。
- B 切片：BDD 镜像 `bdd/client/visual/drawer.feature` 对应 `src/client/visual/drawer.js`。

## 0.9.85 — 2026-12-17

**页头与页签：18/600 标题、sticky 页签、下划线/胶囊两变体与窄屏图标轨（独立实现）。**

- `src/client/visual/header.js`：`HeaderVisual`（icon20/标题18-600/副标12/刷新/关闭）、`TabBarVisual`（下划线/胶囊变体、计数 0 不渲染徽标、窄屏隐藏标签）、`tabbarClass`/`tabCountBadge`/`headerCss()`/`injectHeaderStyles`。
- `src/client/shell.js` / `src/client/page.js`：`createShell` 可接受自定义 header/tabbar；页面页头与页签薄接入 v2 并注入样式表。
- 测试：`tests/visual-header.test.mjs`（8 例，回退即红）。
- B 切片：BDD 镜像 `bdd/client/visual/header.feature` 对应 `src/client/visual/header.js`。

## 0.9.84 — 2026-12-17

**三态：空态 / 骨架 / 错误态（独立实现）。**

- `src/client/visual/states.js`：`EmptyVisual`（40px 图标 + 15/600 标题 + hint + CTA）、`SkeletonVisual(row|card|text)`（卡片/行骨架尺寸分别等于 `cardHeight()`/`rowHeight()`）、`ErrorVisual`（原因 + 可执行建议文案键 + 重试）。
- 测试：`tests/visual-states.test.mjs`（5 例，回退即红）。
- B 切片：BDD 镜像 `bdd/client/visual/states.feature` 对应 `src/client/visual/states.js`。

## 0.9.83 — 2026-12-17

**行列表：40px 行高、整行 hover 与选中左 2px 主色条（独立实现）。**

- `src/client/visual/row.js`：`ROW` 类名组、`ROW_HEIGHT`/`rowHeight()`、`rowClass(selected)` 选中类互斥、`rowCss()`（lead 20px / 主 13-500 / 次 12-tertiary / trailing，hover 只改 background-color）。
- 测试：`tests/visual-row.test.mjs`（5 例，回退即红）。
- B 切片：BDD 镜像 `bdd/client/visual/row.feature` 对应 `src/client/visual/row.js`。

## 0.9.82 — 2026-12-17

**卡片与网格：整卡可点、3→2→1 列与容器查询回退（独立实现）。**

- `src/client/visual/card.js`：`CARD` 类名组、`CARD_METRICS`/`cardHeight()`、`GRID_TEMPLATE`、`columnsFor(width)`（320/640/960 → 1/2/3 列）与 `cardCss()`（整卡 `::after` 覆盖、`box-sizing:border-box`、`@container` 与 `@supports` 回退）。
- 测试：`tests/visual-card.test.mjs`（5 例，回退即红）。
- B 切片：BDD 镜像 `bdd/client/visual/card.feature` 对应 `src/client/visual/card.js`。

## 0.9.81 — 2026-12-17

**原语层：按钮 / 徽标 / 胶囊 / 骨架等 8 个视觉原语（独立实现）。**

- `src/client/visual/primitives.js`：`Button(primary|ghost|danger|icon)`、`Badge(5 tone)`、`Chip`、`Leading`、`Divider`、`Skeleton(row|card|text)`、`Kbd`、`Spinner`；每个原语含 hover/active/focus-visible/disabled 四态与 120ms 过渡，徽标走 tertiary 底 + primary 字。
- 测试：`tests/visual-primitives.test.mjs`（5 例，回退即红）。
- B 切片：BDD 镜像 `bdd/client/visual/primitives.feature` 对应 `src/client/visual/primitives.js`。

## 0.9.80 — 2026-12-17

**视觉设计系统 v2：令牌层落地（独立实现）。**

- `src/client/visual/tokens.js`：`VISUAL`（6 档字阶 / 5 档行高 / 3 档字重 / 9 档间距 / 4 档圆角 / 3 档 elevation / 动效 / 卡片网格）、`tokenCss()` 生成 `--dshh-v2-*` 变量表、`assertNoRawColor()` 拒绝 `var(...)` 兜底之外的裸色。
- 测试：`tests/visual-tokens.test.mjs`（5 例，回退即红）。
- B 切片：BDD 镜像 `bdd/client/visual/tokens.feature` 对应 `src/client/visual/tokens.js`。

## 0.9.79 — 2026-12-17

**侧栏行只放图标：`sidebar.panellist` 不再被塞进整块面板。**

- 真机复现（0.3.0-rc.2 + farm web 格）：侧栏「技能港湾」行被撑成 258×541，DOM 里整块 `.dshh-root`（页签 + 拖入区 + 表格）挂在 `sidebar.panel.icon` → `sidebar.panellist` → `span.panelGlyph` 里。宿主契约是**这条 list 只投影行图标**（`ui-sidebar/src/client/PanelIcon.tsx` 用 `renderSlot('sidebar.panellist', { size: wide ? 16 : 18, active }, { only: id })`），行标题来自 layout 的面板元数据。
- `src/client/seat.js`：`installSeat` 新增 `renderRow`；`main` 席位用 `render`（整页），`sidebar.panellist` 只拿 `renderRow`；注册回调改为透传宿主 props（`{ size, active }` 丢了就画不出图标）。
 - `src/client/row-icon.js`：抽 `harborGlyph()`；新增 `HarborRowIcon`（行图标，currentColor 跟随行文字色），`HarborSettingsIcon` 复用同一份 path。
 - `src/client/mount.js` / `src/client.js`：改从 `row-icon.js` import 图标；席位注册传 `renderRow: (props) => React.createElement(HarborRowIcon, props)`。
- 测试：`node --test tests/seat.test.mjs`（16 例，新增「panellist 行拿图标渲染、不拿整页」；回退该改动即变红）。
 - 测试：`node --test tests/seat.test.mjs tests/row-icon.test.mjs`（16 + 3 例：行图标尺寸/currentColor、设置图标 active 强调色、mount.js 不再持有图形且产物内联 row-icon.js）。

## 0.9.78 — 2026-12-17

**席位形态归一：只暴露 `spec(name)` 的宿主线也能挂上面板。**

- `src/client/seat-host.js`：`specReader(slots)` 同时认 `specDynamic` 与 `spec` 两面（0.3.0-rc.2 实测只有 `spec`，旧判形每次都得 `none` → 面板从不注册）；`liveService(ctx, override, name)` 每次调用重读服务句柄，覆盖「服务晚于 apply() 发布」。
- `src/client/seat.js`：判形与开合都改走 `seat-host.js`（`seatKindOf` 用 `specReader`，`installSeat` 每次重读 `slots`/`layout`）。
- 测试：`node --test tests/seat-host.test.mjs tests/seat.test.mjs`（4 + 15 例：两种 spec 面、晚到服务重试、dispose 注销）。
- B 切片：BDD 镜像 `bdd/client/seat-host.feature` 对应 `src/client/seat-host.js`。

## 0.9.78-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/seat-host.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.77-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/seat-retry.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.77 — 2026-12-17

**席位自愈：宿主后声明的槽位不再把面板丢掉。**

- `src/client/seat-retry.js`：有界重试引擎。`startRetry(plan, step)` 立即求值一次（已声明槽位的宿主不付等待代价），未定形才按 250ms × 40 次上界续试；`stop()` 取消在途定时器，晚到的回调也不再求值；默认调度器带 `unref()`。
- `src/client/seat.js`：`installSeat` 改为惰性求形，每次重读 `specDynamic`；`footer` 是暂定形态，`sidebar.panellist` 后到时先拆 footer 再注册整页（`page` 终态），`dispose` 关停重试并注销全部注册。
- 测试：`node --test tests/seat.test.mjs tests/seat-retry.test.mjs`（19 + 4 例：晚声明后注册、footer 升级为 page、预算用尽即停、dispose 后晚到回调不挂载）。
- B 切片：BDD 镜像 `bdd/client/seat-retry.feature` 对应 `src/client/seat-retry.js`；本版无额外内容提交。
## 0.9.76 — 2026-12-16

- B 切片：BDD 镜像 `bdd/client/keyboard.feature` 对应 `src/client/keyboard.js`；本版无额外内容提交。

## 0.9.76-rc.1 — 2026-12-16

- 预发布：BDD 镜像 `bdd/client/keyboard.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.75 — 2026-12-16

- B 切片：BDD 镜像 `bdd/client/guide.feature` 对应 `src/client/guide.js`；本版无额外内容提交。

## 0.9.75-rc.1 — 2026-12-16

- 预发布：BDD 镜像 `bdd/client/guide.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.74 — 2026-12-16

- B 切片：BDD 镜像 `bdd/client/toast.feature` 对应 `src/client/toast.js`；本版无额外内容提交。

## 0.9.74-rc.1 — 2026-12-16

- 预发布：BDD 镜像 `bdd/client/toast.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.73 — 2026-12-16

- B 切片：BDD 镜像 `bdd/client/responsive.feature` 对应 `src/client/responsive.js`；本版无额外内容提交。

## 0.9.73-rc.1 — 2026-12-16

- 预发布：BDD 镜像 `bdd/client/responsive.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.72-rc.1 — 2026-12-16

- 预发布：BDD 镜像 `bdd/client/chips.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.72 — 2026-12-17

- B 切片：`src/client/chips.js`（分类胶囊组）——计数由当前行集算出（选中某类后计数不缩水）、`aria-pressed` 跟选中态走、「全部」独立定位在横向滚动区之外（滚到最后一个分类也不会被滚走）、左右键在同一行内首尾相接切换、无分类时整行不渲染（返回 `null` 而不是空壳）、样式串带 `overflow-x:auto` + `scroll-snap-type:x proximity`。
## 0.9.71-rc.1 (2026-12-16)

- 预发布：BDD 镜像 `bdd/client/page.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.71 (2026-12-17)

**整页装配：页头 + 五页签 + 列表/抽屉/诊断条装成一页。**

- 新增 `src/client/page.js`：`createPage({doc,t,items,sections,…})` 用 `createShell` 出页头与页签轨（切页签只换 body、页签轨节点不重建），`selectSkills` 出过滤排序（页面不自己过滤），`createPager` 出窗口化列表，`createDrawer` 出常驻抽屉（复用同一个覆盖层），`renderStatusBar` 出诊断条（只重画状态区，不动当前页签内容）。
- 缺席页签显示一句空态而不是空白 body；`destroy()` 收掉抽屉与内容。
- 测试：`node --test tests/page.test.mjs`（8 例：五页签、切页签不重建壳、缺席页签、过滤排序走 selectSkills、抽屉复用、状态条投影、无 doc 抛错）。
- BDD 镜像 `bdd/client/page.feature` 与本切片同 commit。
## 0.9.70-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/locale-seat.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.70 — 2026-12-17

- B 切片：`src/client/locale-seat.js`（宿主语言席位）——`bindHostLocale(ctx,{dicts,fallbackLang})` soft probe `ctx.get('locale')` / `ctx.locale`（缺席不抛、`source=fallback` 由静态探测顶上）、`normalizeLang` 按基码归一（认不出回 fallback）、订阅宿主变化即时生效、键缺失走 本语言→fallback→键名 三段回退（绝不给空白）。
## 0.9.69-rc.1 — 2026-12-17

- 预发布：BDD 镜像 `bdd/client/settings-view.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.69 — 2026-12-17

- B 切片：`src/client/settings-view.js`（页内设置模型）——默认值与 `src/config.js` 同源、字段判值 fail-closed（越界夹取、看不懂回默认、缺席不当 `0`）、`diffPatch` 无变化即 `null`（写仍只有宿主设置卡一个写者）、入口显隐是 `/diag` 账本读数（没账本就 `unknown`，不画成已注册）。
- 预发布：BDD 镜像 `bdd/client/vault-view.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.68 — 2026-12-17

- B 切片：BDD 镜像 `bdd/client/vault-view.feature` 对应 `src/client/vault-view.js`（统筹矩阵空态/sticky 首列/未知格子不装成有、收编向导步进夹取）。

## 0.9.67-rc.1 — 2026-12-16

- 预发布：BDD 镜像 `bdd/client/market-view.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.67 — 2026-12-17

- B 切片：BDD 镜像 `bdd/client/market-view.feature` 对应 `src/client/market-view.js`（卡片网格/搜索来源筛选/安装进度模型与 DOM 契约，失败保表单）。

## 0.9.66 — 2026-12-16

- B 切片：BDD 镜像 `bdd/client/status.feature` 对应 `src/client/status.js`；本版无额外内容提交。

## 0.9.66-rc.1 — 2026-12-16

- 预发布：BDD 镜像 `bdd/client/status.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.65 — 2026-12-16

- B 切片：BDD 镜像 `bdd/client/detail.feature` 对应 `src/client/detail.js`；本版无额外内容提交。

## 0.9.65-rc.1 — 2026-12-16

- 预发布：BDD 镜像 `bdd/client/detail.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.64 — 2026-12-16

- B 切片：BDD 镜像 `bdd/client/pager.feature` 对应 `src/client/pager.js`；本版无额外内容提交。

## 0.9.64-rc.1 — 2026-12-16

- 预发布：BDD 镜像 `bdd/client/pager.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.63 — 2026-12-16

- B 切片：BDD 镜像 `bdd/client/search.feature` 对应 `src/client/search.js`；本版无额外内容提交。

## 0.9.63-rc.1 — 2026-12-16

- 预发布：BDD 镜像 `bdd/client/search.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.62 — 2026-12-16

- B 切片：BDD 镜像 `bdd/client/icons.feature` 对应 `src/client/icons.js`；本版无额外内容提交。

## 0.9.62-rc.1 — 2026-12-16

- 预发布：BDD 镜像 `bdd/client/icons.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.61 — 2026-12-16

- B 切片：BDD 镜像 `bdd/client/shell.feature` 对应 `src/client/shell.js`；本版无额外内容提交。

## 0.9.61-rc.1 — 2026-12-16

- 预发布：BDD 镜像 `bdd/client/shell.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.60 — 2026-12-16

- B 切片：BDD 镜像 `bdd/client/seat.feature` 对应 `src/client/seat.js`；本版无额外内容提交。

## 0.9.60-rc.1 — 2026-12-16

- 预发布：BDD 镜像 `bdd/client/seat.feature` 与本切片同 commit；正式版为同构建双发。

## 0.9.59 — 2026-12-13

- 依赖上界放开：engines.dsh 抬到 <0.4.0-0（宿主 0.3.0-rc.1 可直接装载）。
- 纯声明面变更，工具契约、参数与输出 schema 均未改动。

## 0.9.59-rc.0 — 2026-12-06 · **浅色主题衬底 + 设置节导航图标（预发）**

两条都是「装机后肉眼看」出来的，先取证再动的手。

**根因（都与宿主令牌名有关）**
1. **浅色主题下整片糊**：面板写的是 `var(--dsw-alias-border, #3334)` / `var(--dsw-alias-surface, #ffffff10)` ——
   这两个令牌名**宿主里根本不存在**（真实名是 `border-l1/l2/l3`、`bg-layer-1/2/3`、`bg-overlay`、`label-*`），
   于是永远走 fallback，而 fallback 全按深色写：`#ffffff10` 是「白上叠白」，浅色皮肤上卡片衬底直接消失。
2. **设置节导航图标不出现**：图标早就在 `src/client/mount.js` 写好、`settings.section.icon` 槽也注册成功
   （真机 `diag.jsonl` 里 `settings-section-icon:registered` 46 次），但组件返回的是
   **字符串 `style`** —— 跑在宿主共享模块表的**真 React** 上，commit 期行为不可靠。

**加**
- `src/client/theme.js`：私有令牌层 `--dshh-*`（照 dsh-prime-memory 范式），`:root` 浅 / `body[data-ds-dark-theme]` 暗
  各一遍，值优先指向**宿主真实令牌**、fallback 才用自带色；注入幂等（固定 id）。
- 面板 CSS 全量换到 `--dshh-*`，**卡片补真衬底**（`bg-card` + `--dsw-shadow-lv1`），五态色改 `--dshh-ok/warn/danger/info/muted`（文字色按浅底 AA 复选）。
- 图标 `style` 改对象，并响应 `active`（选中态走 `--dshh-accent`）。

**测试**：386 → **388 全绿**（+1 主题令牌层成对注入、+1 图标返回形状）。三条改动逐条掐掉做反证全咬住
（`.tempscript/redgreen-theme-icon.py`）—— 顺带抓到红绿脚本自己的缺陷：断在半途时没 finally 恢复，
把被掐的源码留在盘上（`mount.js` 卡成字符串 style + 孤儿 `},`，产物非法）；已补 try/finally。

**顺带纠正的门禁认知**：单个 `git tag push` **会**触发 release run（v0.9.0 实证）；
先前 rc.4..rc.8 五个 tag **一批推**才没触发。判发布成败看 run 的步骤结论与 `+ <pkg>@<ver>` 日志。

## 0.9.0 — 2026-12-06 · **市场线收口 + 统筹入口（正式）**

本线从 `0.9.0-rc.0` 起九个版本，逐版证据见下方各 rc 段与 `docs/plans/skill-harbor-market/version-ladder.md`。

**市场（rc.0–rc.3）**
- 目录只读线：适配器（GitHub manifest/tree）+ 聚合去重 + 24h 缓存 + `/market/catalog|item`
- 安装内核抽取：drop / import / market 同一入口，`install-apply` 预览→落盘→台账
- `/market/update-check`（只读 ref→sha 比对）、按台账卸载、长任务与取消
- 卸载上膛态文案改「确认卸载」

**可用性修复（rc.4–rc.6）**
- 面板首屏死锁：市场闸门只在成功后关；总览首屏三次有界重试
- 内置 5 个仓库源 + 首屏联网预算 + 源内并发抓取
- 拖入区控件恒可见、目标根下拉真填数据（此前是死 API）、无预览时「应用」显式禁用

**统筹入口（rc.7–rc.8）**
- 第五个 tab「统筹」：五态矩阵（直连/影子/缺失/悬空/被占）+ 收编向导（preview → 两步上膛 apply → rollback）
- 来源芯片：行名后直接标出「主库」或「哪家 agent · 什么状态」，悬停给真实路径
- 顺带修：`shadowedBy` 缺键时总览表整片抛穿

**晋级自检**：`check-release --promotion-of v0.9.0-rc.8` ⑤ 过 —— `lib/` 与该 rc 逐文件 sha256 一致（版本串归一后零差异），即本正式版**不含任何新代码**，纯粹是指针晋级。

## 0.9.0-rc.8 — 2026-12-06 · **统筹矩阵把「来源」标到行上（预发）**

> desktop 真机截图报障：统筹 tab 出来了，但 **来源没有标记** —— `create-skill` 这类行可见列全是「缺失」，旁边却带一个勾选框，看上去像坏了。真因是面板宽度装不下 10 列：`create-skill` 的 13 格里**只有 `qwenwork:occupied+adoptable` 那一格有内容**，而千问办公列在横向滚动区外。离线预演确认 35 行未入主库、**0 行全列缺失** —— 每行都有来源，只是界面一条没说。

**加**
1. **来源芯片**（行名后）：SSOT 行 → `主库`；未入库行 → 逐个列出持有它的私有格 `agent · 状态`，Trae 这类分格家带 `用户级/项目级` 后缀，不分格的家不带（与列头 `splitCells ? scope : 'all'` 同口径 —— 早先拿 `cell.scope` 判会给千问办公挂个多余的「用户级」）。`title` 挂真实路径，悬空格没有目标就不给 title。
2. **共享格不算来源**：`direct` 是「原生读主库」这种读取方式，不是存放位置。部分回包里 `ssot:false` 却报着共享 `direct` 的自相矛盾行，只认私有格。
3. 状态行补 `列 N`：把「还有几列要横向滚」这件事说在明面上。

**测试**：385 → **386 全绿**（+1 来源标记例，含三种行：主库行 / 纯外部私有行 / 部分回包的矛盾行）。七条改动逐条掐掉做反证全咬住（`.tempscript/redgreen-vault-source.py`）—— 其中 CSS 那条第一次是 **MISS**：断言只写了类名 `.dshh-vault-source`，被 `.dshh-vault-source-label` 假满足；补上花括号才真的钉住。掐掉反证不只是验代码，也验测试自己。

## 0.9.0-rc.7 — 2026-12-06 · **统筹 Vault 面板入口（预发）**

> 用户报的第二次「能力已实现、界面摸不到」：跨 agent（Qoder / Trae / Claude Code / WorkBuddy / 千问办公…）的**来源匹配收编**，后端 0.8.0-rc.0/rc.1 就齐了，但 `src/client` 里一个调用点都没有 —— 真人只能用 token 打 HTTP。本版补前端那一半。

**加**
1. `src/client/vault.js`（新）：面板第五个 tab「统筹」。
   - **矩阵**：列 = agent × 分格（Trae 出 `用户级` / `项目级` 两列，不合并），列头带 tier；格 = 五态徽章（直连 / 影子 / 缺失 / 悬空 / 被占），另给 `copy-only`（T4）、`link` 形态、`switch:` 键名（Trae 的 `AI.skills.enableAgentsDir`）、`DSH 内被遮蔽`、`同名异源` 标记。
   - **收编向导**：复选框**只给有 `occupied + adoptable` 格的行**（其余行点了也不会进 `only`）→ `/vault/adopt/preview`（零写盘，列 moves / 影子动作 / conflicts / warn 档 checks）→ `/vault/adopt/apply`（**自绘两步上膛**，第二次才带 `confirm:true`）→ 成功后**重扫矩阵**并留 `runId` → `/vault/adopt/rollback`。
2. `panel.js`：`tabs` 加 `['vault', t.tabVault]`；闸门与「市场」同一条规矩 —— **只在 `vault.load()` 成功后关**，失败时切回该 tab 还能重试（rc.4 面板首屏死锁的教训，不复犯）。
3. 10 语 +36 键（`tabVault` / `vaultState*` 五态 / `vaultPolicy*` 三档 / `vaultMoves|Conflicts|Skipped|Shadows` / `vaultArm|Applying|Applied|RolledBack` 等）。

**顺带修（本轮测试暴露的既有缺陷）**：`renderTable()` 里 `const shadowed = skill.shadowedBy !== null` —— 条目**缺这个键**时 `undefined !== null` 为真，下一行读 `undefined.source` 直接抛穿整张总览表。改松散判空 `!= null`。真 `/list` 恒给 `null`，所以此前从未在真机炸过，是假回包把它逼出来的。

**未做（不假装）**：Phase 3 的影子开关 `/vault/shadow`、copy 漂移 `drift.js`、影响对照 `/vault/impact`、备份导出（task_16～24）仍缺 —— 界面上这几类**只显示不给按钮**；task_25 的「影响预览抽屉」随 `/vault/impact` 一起做，故 task_25 保持未勾。

**测试**：376 → **385 全绿**（+9 `tests/vault-panel.test.mjs`：初始两钮锁死 / 分格列与五态徽章 / 复选框只给可收编行且改动作废旧计划 / preview 递 policy+only / 两步上膛与写盘后重扫 / 回滚带 runId 并复位 / 第五 tab 与失败可重试 / 缺键回包容错 / 产物内联含统筹模块）。十条修复逐条掐掉做反证，**各恰改变红**（`.tempscript/redgreen-vault.py`）。

## 0.9.0-rc.6 — 2026-12-06 · **拖入区可见性与目标根清单（预发）**

> desktop 真机截图报障：「拖入技能地址」下方的**目标根 / 方式两个下拉是空的**，旁边还摆着一个能点的「应用」。三条独立成因，都在本版修掉；均为 rc.3 起就存在的缺陷，与 rc.4/rc.5 无关。

**修**
1. **作者样式压过 UA 规则**：`dropzone.js` 靠 `controls.hidden = true` / `actionRow.hidden = true` 隐藏控件，但样式串里 `.dshh-drop-row { display: flex; … }` 是**作者样式表的 display 声明**，优先级高于 UA 样式表的 `[hidden]{display:none}` —— 于是 `hidden` 完全无效，没预览时「目标根/方式/应用/取消」就摆在桌上。补一条 `.dshh-root [hidden] { display: none !important; }`。
2. **`setRoots` 是死 API**：`panel.js` 调 `createDropzone({ api, t, refresh })` 时**没传 roots**，`setRoots()` 全仓零调用，而 `/list` 回包**根本没有 roots 字段** → 目标根下拉在首次预览前 100% 是空的。现 `/list` 增返 `roots: [{source, path, rank, writable}]`（本地读盘，零网络），`fetchOverview()` 把它递给拖入区。
3. **假面按钮**：没预览时点「应用」只走 `doApply` 首行 `if (!state.preview) return`，看上去可点、点了什么都不发生。现初始与每次 `renderPreview` 都显式置 `applyBtn.disabled`。
4. `setRoots` 加空数组守卫：旧服务端回包没有 roots 时，不该把已填好的下拉洗成空白。

**测试**：370 → **376 全绿**（+6 `tests/dropzone-ui.test.mjs`：未预览时 hidden+禁用、setRoots 填充与守卫、预览后解禁与 modes 填充、placement 覆盖与默认可写根、样式串 `[hidden]` 兜底规则、面板把 /list roots 递到拖入区；`integration-http` 的既有 `/list` 用例里追加 roots 形状断言，不新增计数）。五条修复各做过**掐掉即变红**的反证（逐条：CSS 规则 / setRoots 接线 / 初始禁用 / 空数组守卫 / /list roots 字段）。

**顺带记账（未做）**：Vault 收编（矩阵行 → 按 agent/scope 来源匹配 → 分 tier 移动到 SSOT，含 dry-run 与整链回滚）**后端齐全但面板零入口** —— `api.js` 的 4 个 `vault*` 方法在 `src/client/**` 无任何调用方。与 task_3.7（面板加源入口）同属「能力已实现、界面摸不到」，记为 task_3.12。

## 0.9.0-rc.5 — 2026-12-06 · **内置市场源 + 首屏可用性（预发）**

> desktop 真机装机暴露：面板到现在**没有加源入口**（task_3.7 未落地），全新用户打开「市场」只会看到「没有匹配的条目，或尚未添加仓库源」，且在界面里没有任何办法加源。本版内置 5 个源，并把「首屏」这件事真正做完。

**加**
1. `src/market/defaults.js`（新）：内置源表，全部钉 **40 位 commit sha**，入表前用**本插件自己的适配器**（manifest 优先 / `git/trees` 回落）实测条目数 —— `anthropics/skills` 20 · `obra/superpowers` 15 (MIT) · `mattpocock/skills` 40 (MIT) · `addyosmani/agent-skills` 26 (MIT) · `JuliusBrussee/caveman` 28 (Apache-2.0)。盘点过但**不内置**的两个（`Shubhamsaboo/awesome-llm-apps` 7 条、`Graphify-Labs/graphify` 3 条）记进 `WATCHLIST`，免得下轮重复盘点。
2. **种一次，绝不盖用户数据**：只在 `~/.dsh/skill-harbor/sources.json` **不存在**时写入。已有自配源的人升级后不会莫名多出源；删掉的内置源重启也不复活。挂载点在 `registerRoutes`（真宿主路由就绪）而不是 `apply()` —— `apply` 被契约测试拿假 ctx 直调，在那儿写盘会把开发机真实 `~/.dsh` 污染。
3. `src/market/source.js`：`builtin` 是唯一允许穿过持久化的附加字段（面板据此标「内置」），其余多余键照旧丢弃，不参与身份 hash。

**首屏不再一分钟**（真机症状：市场永远「加载中…」）
4. `src/routes/market.js`：未命中缓存的源**每趟最多扫 2 个**（`FIRST_SCREEN_SOURCES`），其余在响应里标 `deferred` 且仍出现在下拉里；命中缓存的源不占预算，所以下一趟会自动把剩下的补扫掉。`?source=<id>` 与 `refresh=1` 不受预算限制。
5. `src/market/catalog.js`：一个源内的正文抓取从**串行**改为**有界并发 4**（`resolveConcurrency`）。实测 `raw.githubusercontent.com` 单次 ~2.6s、单源 23 次抓取 = 60.3s —— 串行才是真因，不是配额、也不是抓取没超时。并发产物与串行**逐字节等价**（条目顺序仍来自目录清单，测试对拍钉住）。
6. `src/client/api.js`：catalog 超时**分级** —— 首屏 30s，`refresh` / 选定单源 120s。rc.4 给 catalog 一刀切 20s 是个假闸：那条路径本来就要跑 60s，等于让刷新永远失败。
7. `src/client/market.js`：下拉框先由 `/market/sources`（本地读盘，零网络）填上，目录回来后再覆盖（此前空下拉在真机上被读成「一个源也没有」）；补上 `change` 监听（此前**选源不触发任何请求**）；内置 / 待扫标记与状态行「待扫: N」。
8. 10 语新增 `marketBuiltin` / `marketDeferred`。

**明确不做**：「内置源开关」。宿主 Config 的 `.volatile()` 只决定字段进不进设置表单，而本插件的 `config` 在 `apply()` 期就已归一成快照 —— 标 volatile 只会得到一个「改了不生效」的假面（比没有开关更糟）。要撤内置就删 `sources.json` 里那条，重启不复活。GitHub token / catalog in-flight 去重 / stale-while-revalidate → task_3.10。

**测试**：358 → **370 全绿**（+9 `tests/market-defaults.test.mjs`：内置表形状与 `loadSource` 自检 / 种源一次性 / 篡改自检 / 首屏排序 / 首屏预算 3 例 / 并发-串行逐字节对拍；+3 `market-panel`：标记与状态行、下拉先填、选源重拉）。既有 358 例**零修改**通过。

## 0.9.0-rc.4 — 2026-12-06 · **面板首屏死锁修复（预发）**

> desktop 真机装机暴露：面板 mount 时那一次请求若失败或永不返回，界面就永久停在空态 /「加载中…」，**切 tab 也救不回来**。本版只动 client 半三个文件，后端、路由与数据面零改动。

**修**
1. `src/client/panel.js`：市场区一次性闸门 `marketLoaded` 从「`await` 之前置位」改为「**加载成功之后**置位」。`market.load()` 自己吞异常从不抛出，旧写法等于「试过一次就永不重试」——启动期抢跑失败一次，市场区就永久停在「加载中…」。
2. `src/client/market.js`：`load()` 现在返回布尔（成功 `true` / 失败 `false`），闸门才有事实依据可判。
3. `src/client/panel.js`：总览首屏改为**三次有界重试**（抽出 `fetchOverview()`，拿到条目即停）。真机症状是「没有找到技能」而顶部**没有**错误行——因为 `state.skills` 初值本就是 `[]`，请求没落地就直接渲染空态；抛错路径同样重试，恢复后不留错误行。
4. `src/client/api.js`：`/list` 与 `/market/catalog` 挂 **20s 超时信号**（`AbortSignal.timeout`，环境不支持则不套）。挂住的请求必须能变成明确错误，上层重试才谈得上；`install-apply` / 预览这类几十秒级长请求**不套**，避免把真活打断。

**为什么既有单测没拦住**：panel 相关测试全部在「服务端已就绪」之后构造面板，从未模拟首帧请求失败或挂起。新增 `tests/panel-load.test.mjs` 4 例专门钉住这三条行为，并含反向断言（长任务不被超时打断、本地读盘不套超时）。

**工具链断裂（本版内发现并修）**：上面那版为了开测试注入点写了 `import { api as defaultApi }`，而 `scripts/build-client.mjs` 虽然头注释声称支持别名，实现里**只丢 import 行、从不发出别名绑定** —— 产物里 `defaultApi` 有使用无声明，装机后 `createPanel` 一进来就 `ReferenceError: defaultApi is not defined`，表现为**设置面白板**（真机 desktop 0.2.2-rc.5 的 diag 直接记下这条）。src 侧单测跑的是 ESM、原生认别名，所以全绿；`apply` 期契约测试也不调 `createPanel`，同样绿。两层修：
- `scripts/build-client.mjs`：拼装时对每个 `x as y` 发出 `const y = x`，并加**别名闸**（产物里没有该绑定声明就 fail 构建）。
- `tests/client-bundle.test.mjs`：新增一条**直接调产物 `createPanel`** 的冒烟（带 DOM 桩）。已做过双重置验证：把别名发射和别名闸同时哑掉，该冒烟仍报 `ReferenceError` 变红；恢复后转绿。

**测试**：353 → **358 全绿**（+4：空表重试 / 抛错重试 / 闸门失败可重来 / 超时信号覆盖面；+1：产物 createPanel 冒烟）。

## 0.9.0-rc.3 — 2026-12-06 · **卸载按钮文案修正 + 台账行首去重（预发）**

> 真机 GUI 取证（host-farm 无头 web 格 `0.2.2-rc.5`）抓出的两处**界面侧**问题。本版不含任何后端、路由或数据面改动——功能面零变更，只是把话说对。

**修**
- `src/client/market.js` `renderInstalls`：卸载上膛后的按钮文案从 `marketConfirmYes`（「确认安装」）换成新键 **`marketUninstallYes`**（「确认卸载」，10 语补齐）。一个删除动作被标成「确认安装」是实打实的误导；tooltip 一直写对了，但没人会为了看提示悬停等那一下。
- 已装区行首：`displayName === name` 时不再把名字念两遍（原先读成「algorithmic-art algorithmic-art @ anthropics/skills · user-dsh」）。显示名与目录名**不同**时仍保留目录名做对照，那才是这行的信息量。

**为什么 330/352 例单测没拦住**
`tests/market-panel.test.mjs` 当初断言的是「上膛后按钮文本 == `t.marketConfirmYes`」——测试把真实缺陷钉成了契约（契约测试钉住 bug 的又一例，与 rc.1 的 disabled 占位同理）。本次连同断言一起改，并补一条同名去重回归例。

**测试**：352 → **353 全绿**（+1：`tests/market-panel.test.mjs`「台账区：displayName 与 name 同名时行首不重复显示」；另把上膛态断言改成 `marketUninstallYes`）。

**真机复核**：无头 web 格重跑 `.tempscript/gui-f1-uninstall-arm.json`，上膛态按钮文案必须是「确认卸载」，见 `docs/plans/skill-harbor-market/version-ladder.md` §7。

## 0.9.0-rc.2 — 2026-12-06 · **市场更新检查 / 按台账卸载 / 长任务与取消（预发）**

> 「skill-harbor 市场线」Phase 3（tasks 3.1–3.4）。本版新增两条写盘路径（卸载、异步安装收尾），全部走 `invalidate()`；`update-check` 全程只读，由单测与真机 mtime 对照双重钉死。

**新增**
- `src/market/jobs.js`：**内存态长任务表**（不落盘）。只有远程 copy 安装建 job —— 本地操作毫秒级，套轮询只会把已完成的表格变成断言负担（与 drop spec 的 P0.5 改判同源）。`state ∈ running/done/failed/canceled`，`stage ∈ queued/fetch/audit/write/ledger/done`，进度只报 `done/total` 计数，**不编百分比**。活动槽位上限 8（超了 429 `too-many-jobs`，不排队不静默丢弃），终态保留 10 分钟后随下次建任务顺手扫掉。
  - **取消语义写实账**：市场路径不用临时目录，正文全程在内存，取消只在抓取阶段之间生效 → 命中时**零字节落盘**，既不需要「清临时目录」也不需要回滚台账；写完之后不谈撤销（本版本不给这个入口）。
- `POST /market/update-check {sourceId?}`：只读 `ref → sha`（一次 `commits/<ref>` 抓取/源），批量返 `{name, installedSha, latestSha, stale, mode, targetRoot}`；某源抓不到只让该源进 `errors[]` 并把 `stale:null` 说实话，**不把「不知道」写成「没更新」**；ref 本身就是 40 位 sha 时直接判 `pinned`，零网络。响应带 `wrote:false`。
- `POST /market/uninstall {name, sourceId?, force?, dryRun?}`：**按台账 `files[]` 逐条删**，不是整目录 `rm -rf`。默认不删「内容与我们写过的 sha 不符」的文件（用户改过的东西不该被一个卸载按钮顺手带走），这类进 `kept[]` 并**保留台账**；`force:true` 才删净。link 态走 `removeLink` 只摘入口，目标目录零写入。台账没有 `files[]`（旧记录）且目录里除 SKILL.md 还有别的东西 → 409 `ledger-incomplete`，宁可不删也不猜。入口已被手工删掉 → 200 `ledgerOnly`（清台账即收口）。
- `GET /market/jobs?id=`、`POST /market/jobs/cancel {id}`；`POST /market/install-apply` 新增 `async:true` → 202 立返 `{jobId}`，进度/取消都走 job 表（同步路径行为不变）。
- `src/client/market.js`：**已装区**（`dshh-market-installs`）—— mode 徽章、`orphan`、`edited:<n>`、检查更新后的「可更新到 <sha8>」；卸载同样两步（后端不 force，改过的自己留着）；安装卡改成异步 + 进度行 + 「取消安装」按钮，收尾后重拉目录与台账两侧对齐。
- `src/client/api.js`：`marketUpdateCheck` / `marketUninstall` / `marketJob` / `marketJobCancel`；10 语新键 ×12。
- `src/market/source.js`：导出 `sameCommitSha(a, b)`（短 sha 与 40 位完整值按前缀判同），`checkUpdate` 与 catalog 的 `installed.stale` 都改用它。

**真机冒烟抓出的第三、四处真问题**（单测注入桩同样盖不到）
1. **`stale` 误报**：源里钉的是缩写 sha（`c82f95bc9d`，`isCommitSha` 允许 7–40 位），GitHub 返的是 40 位完整值，直接串比 → 真机 update-check 把「装的就是这个版本」报成「可更新」。改为前缀判同（<7 位不放行），补 2 条回归用例。
2. **卸载留空壳**：带子目录附属资源的技能（`templates/viewer.html`）卸完只剩一个空的 `templates/` 目录，`dirRemoved:false`。现按台账里的相对目录**自底向上清空目录**再判条目目录；真机复测 `dirRemoved=true`、目标根目录已空。

**测试**：330 → **352 全绿**（+22：`tests/market-ops.test.mjs` 18 例、`tests/market-panel.test.mjs` +3 例、`tests/market-install.test.mjs` +1 例）。钉死项：update-check 三处 mtime（`sources.json`/`installs.json`/目标根）不变 + `wrote:false` + 零 invalidate；取消后目录无该条目且台账无残留；job 槽位满 → 429 且**不半开一个任务**；dryRun 不动盘；被改过的文件默认保留 + 台账不清、`force` 才删净；link 卸载后目标 `SKILL.md` 逐字节仍可读；旧台账缺清单 → 409 零删除。

**真机冒烟**（`.tempscript/mkt-rt-rc2.mjs` / `mkt-rt-rc2-nested.mjs`，复用 rc.1 的临时 dshHome，全程不碰真实 profile）：`update-check` 200、1 次 API 抓取、`invalidate=0`、三处 mtime 未变、短 sha 修正后 `stale:false`；`install-apply(async)` 202 拿 `jobId` → 立即取消 → job `canceled`、目标根无该条目、台账 0 条；同步安装 `algorithmic-art` 200 落 4 文件（含 `templates/` 两件套）→ `dryRun` 200 且文件仍在 → 真卸 200 `dirRemoved=true`、目标根清空、台账 0、`invalidate` 累计 2。

## 0.9.0-rc.1 — 2026-12-06 · **市场安装：预览 / 落盘 / 台账 + 面板安装卡（预发）**

> 「skill-harbor 市场线」Phase 2（tasks 0.2 + 2.1–2.5）。本版起市场有写盘动作，但只发生在 `install-apply`；`install-preview` 零写盘由单测与真机冒烟双重钉死。

**新增**
- `src/market/preview-skill-install.js`：**安装内核唯一入口**（`previewSkill` / `placementsFor` / `previewSkillInstall` / `evaluateSkillForInstall`），顺序固定：名字闸 → 禁用同闸 → 落点判定 → 审计 → warn 需 confirm。task 0.2 的「抽公共内核」在此落地：`routes/drop.js` 与 `routes/index.js` 的 `/import` 改调同一入口并删掉各自的本地副本。**行为变化**：drop 侧原本没有名字闸（非 kebab 目录名照旧落盘），`/import` 侧原本没有「同名已禁用」同闸；两者传 `slug:false`（保留原文名的入口不做改名），所以非合规名现在是**直接拒装并说理**，不再静默落盘；只有市场路径按确定性 slug 改名。
- `src/market/installs.js`：安装台账 `~/.dsh/skill-harbor/installs.json`。`id = sha256(sourceId#name#commitSha)[:16]`，读盘重算不符整条丢弃并回报 `rejected`；**逐文件 `files[{path,sha256,bytes}]` 记账** —— 只有 sha 的台账在卸载时只能整目录删，会把用户手写的同目录文件一起带走，rc.2 的 uninstall 就靠这份清单逐条删。`reconcileInstalls` 磁盘反查：入口没了 → `orphan`+`missing`；我们写的文件被人改过 → `modified`/`modifiedCount`（真实逐文件 sha 比对，不是猜）。
- `src/routes/market.js` 三条路由：`POST /market/install-preview`（零写盘，返 `previewToken`+`willWrite`+`targetRoot`+审计+警告）、`POST /market/install-apply`（复验 token/sha/名/审计/落点后落盘写台账，成功即 `invalidate()`）、`GET /market/installs`。`/market/catalog` 现按台账合并 `installed{mode,targetRoot,at,stale,installedSha}`（同 sha 不误报可更新）。
  - **两段式防 TOCTOU**：token 绑 SKILL.md 的 sha256、5 分钟有效且一次性；apply 重抓比对，不一致 → 409 `preview-stale` **且不写盘**（绝不把上游新内容当旧预览装上）。
  - **安装不写启停态**（spec 约束 7，`MichengAI#51` 的权限扩张教训）：全程不碰 `.disabled/` 与 `disabled.json`，单测断言安装后这三处仍不存在。
  - 远程条目只给 `copy`：GitHub 条目是 commit 快照，链到上游工作目录等于把「钉死版本」换成浮动 ref → `link` 一律 422 `mode-unsupported`。
  - 名称不合规按确定性 slug 落名，原名进台账 `displayName`（面板显示改名前后）。
- `src/client/market.js`：安装预览卡（目标根 / 待写清单逐条 / 审计档位 / 警告 / 改名提示）+ **自绘两步确认** —— warn 档第一次点击只「上膛」（按钮换成「确认安装」），第二次才带 `confirm:true` 发请求；不用 `window.confirm`（宿主 webview 里原生弹窗要么被屏蔽要么阻塞整个 UI，且拿不到多语文案）。台账命中的条目按钮锁住并写明原因（同名重装只会 409，「更新」是 rc.2 的事）；被拒时卡片留在原地显示原因，不假装成功。
- `src/market/adapter.js`：`parseTree` 除条目外同时回 `blobs`（全仓 blob 路径清单）与每条 `files` 计数，`list` 透传 —— 附属资源能不能抓，取决于这里有没有清单。
- `src/client/api.js`：`marketInstallPreview` / `marketInstallApply` / `marketInstalls`；10 语新键 ×12（`marketPreview/marketTargetRoot/marketWillWrite/marketWarnings/marketConfirmArm/marketConfirmYes/marketConfirmNo/marketInstalled/marketStale/marketApplying/marketInstallDone/marketInstallFail`）。

**真机冒烟抓出的第二处真问题**（单测全部注入桩，盖不到）
- 首版 `loadSkillBundle` 把「列目录失败」和「manifest 源确实没有清单」并成同一分支 → GitHub 限流/断网时会**静默降级成只装 SKILL.md**：同一仓库同一条目两次跑出不同的 `willWrite`（一次 2 文件，一次 1 文件 + 「目录清单不可得」告警），而残缺包照样显示安装成功、台账照样记账。现改为：list 失败 → 502 拒预览且不发 token；单个附属资源抓取失败 → 502 `bundle-incomplete` 并指名是哪个文件；只有 manifest 源才降级且告警文案写明依据；附属资源超上限（16 件 / 1MB）保留「警告 + 继续」，不把截断做静默。补两条回归用例。

**测试**：306 → **330 全绿**（+24：`tests/market-install.test.mjs` 19 例、`tests/market-panel.test.mjs` +5 例）。钉死项：预览后目标根与 `installs.json` 均不变、同 token 重放 → 409、预览与落盘之间正文被改 → 409 且零写入、warn 无 confirm → 422、内置根 → 403、link → 422、台账损坏 → 空表 + `rejected:unreadable`（不整页 500）、改 `name` 不重算 id → 整条丢弃 `id-mismatch`、`orphan`/`missing` 反查、drop 与 market 共用内核同形。

**真机冒烟**（`.tempscript/mkt-rt-rc1.mjs` / `mkt-rt-rc1-probe*.mjs`，`anthropics/skills`@`c82f95bc9d`，临时 dshHome + 临时目标根，全程不碰真实 profile）：`via=tree` 20 条 / 469 blob；preview 200、token 36、`warnings=[]`、盘上无变化；apply 200 落 `SKILL.md`+`LICENSE.txt`、`invalidate()` 计数 1；台账 `files` 逐文件 sha256 与盘上一致（合计 19100B）；同 token 重放 → 409 `preview-stale`；装完 `/market/catalog` 该条带 `installed{mode:'copy',stale:false}` 且**零 fetch**；`/market/installs` `orphan=false`/`missing=0`/`modified=0`。

## 0.9.0-rc.0 — 2026-12-06 · **市场目录：适配器 + 聚合 + 缓存 + 只读浏览（预发）**

> 「skill-harbor 市场线」Phase 1（`docs/plans/skill-harbor-market/`，与工区 `.agents/plans/` 同步）。本版**纯只读**：能搜能看能审计，不安装不落盘；preview/apply/台账在 rc.1。
> 版本线改号说明：spec 原写 `0.8.0-rc.1..4`，但 `0.8.0` minor 已被「统筹技能库」线占号（rc.0/rc.1 已 tag、rc.2/rc.3 在册），两条线共用 minor 会让 tag 归属无法判定，故市场线整线后置为 `0.9.0`（逐版 tag/Release/npm publish 见计划目录 `version-ladder.md`）。

**新增**
- `src/market/adapter.js`：**适配器注册表**（`MarketAdapter { id, list(source), resolve(source, entry) }` + `registerAdapter/getAdapter/adapterForSource`），内置 `github-repo`。**manifest 优先**：仓库根 `.dsh/skills.json`（或 `skills.index.json`）声明条目，缺 manifest 才回落 `git/trees?recursive=1` 扫 `SKILL.md`（省 API 配额，条目自带 license/version/tags）；缺 `name` 的条目直接丢（`dropped` 计数），GitHub 截断树（`truncated`）原样透传，不把「少几条」做成静默失败。抓取按条目计量（tree + raw），**不整仓 zip** —— monorepo 不会再被 8MB 上限一次打满。
- `src/market/catalog.js`：`normalizeEntries` / `buildSourceCatalog` / `aggregateCatalog` / `filterEntries` / `filterBySource`。`CatalogEntry` 形状按 spec 冻结（`sourceId/sourceLabel/name/displayName/description/commitSha/ref/pathInRepo/files/bytes/auditVerdict/sha256/installed`），另加 `nameValid`+`slug`（不合规当场标，`2026heshao/dsh-armory#22` 的「装完静默不可加载」在目录层就拦）、`multiSource`+`alsoFrom`（同名多源）、`pending`（没抓到正文就标 `auditVerdict:'unknown'`，不假装有结论）。同名跨源只出一条。
- `src/market/catalog-cache.js`：每源一份 `~/.dsh/skill-harbor/market/catalog-<sourceId>.json`，原子写 + 逐条校验（`sourceId`/`commitSha`/形状不符即丢并回报 `rejected`）+ 24h TTL + `cacheAgeMs`。缓存文件名按 `sourceId` 索引，而 id = `hash(owner/repo@ref#sha)` —— 源被改动或篡改时文件名天然不命中，无需额外失效逻辑。`pruneCatalogCaches` 只在显式 `refresh=1` 时清孤儿缓存（默认 GET 不删盘）。
- `src/routes/market.js`：`GET /market/catalog?q=&source=&refresh=0|1`、`GET /market/item?sourceId=&name=`。一个源抓失败不阻断整表（该源进 `sources[]` 带 `error`）；未登记 `sourceId` → 404 `source-not-found`；抓取失败按语义映射 403/404/413/502 而非笼统 500。
- `src/client/market.js`：面板「市场」tab 骨架（搜索框 + 来源筛选 + 刷新 + 缓存年龄 + 条目行：审计档位/名称不合规/多源×N/体积 徽章 + 详情区渲染正文与 findings）。无顶层 import，`build-client.mjs` 内联；样式全走 `--dsw-alias-*` 令牌（深色/半透明皮肤下无硬编码色）。**安装按钮本版是 `disabled` 占位**，接口在 rc.1 落地后才给可点态。
- `src/market/fetch.js`：新增 `fetchJson` / `fetchText` / `LIST_LIMITS`（沿用 host 白名单 + 20s 超时，新增「跟随重定向后终址仍须在白名单」一闸）。
- 10 语新键 ×12：`tabMarket/marketSearch/marketSourceAll/marketSource/marketRefresh/marketEntries/marketCacheAge/marketEmpty/marketNameInvalid/marketDetails/marketInstall/marketInstallSoon`。

**两处与计划纸面的偏差（已写进代码注释，不留隐性分歧）**
- 同名冲突胜者判定：spec/tasks 写「取较新 `commitSha`」，但 sha 字符串之间没有可比时间序（要判先后必须再打一次 `commits/{sha}` API）。首版改用「最近一次成功抓取（`fetchedAt`）胜出，相同则按 `sourceId` 字典序」，保证结果确定且零额外请求。
- `auditVerdict` 沿用全插件四值（`ok/warn/fail/unknown`），不改名为 spec 示例里的 `pass` —— 一套档位词，避免与 drop/审计线分叉。

**测试**：262 → **306 全绿**（+44：`tests/market-catalog.test.mjs` 16 / `tests/market-cache.test.mjs` 9 / `tests/market-routes.test.mjs` 10 / `tests/market-panel.test.mjs` 5，另 `client-bundle` +1 内联契约、`integration-http` +1 前缀可达）。关键钉死：**缓存命中时 fetch 调用数 0**、篡改源 → `rejected` 可见且缓存不命中、路由只读（跑完 `sources.json` 字节不变）、名称不合规当场标 `nameValid:false`。

**真机联网冒烟**（一次性脚本 `.tempscript/mkt-real-rt.mjs` / `mkt-real-rt2.mjs`，真实仓库 `anthropics/skills`@`c82f95bc9d`）：该仓库无 manifest → `via=tree` 列出 **20 条**（均 kebab 合法名、均 `auditVerdict=ok`、带 sha256 与 frontmatter 描述）；路由层第一遍 200/20 条/**23 次 fetch**，第二遍 200/20 条/**0 次 fetch**、`hit=true`、`cacheAgeMs=29`；`refresh=1&q=brand` 重拉 23 次并过滤到 1 条；`/market/item?name=brand-guidelines` 200，正文 2235B 与 `entry.bytes` 一致、findings 0。冒烟同时修出一处真 bug：`buildSourceCatalog` 未传 `fetchImpl` 时把 `deps.fetchImpl(...)` 包成调用 undefined → 真机一律 `fetch-failed`（单测全部注入了桩以故未盖到），现回落 `globalThis.fetch` 并补一条回归用例。

## 0.8.0-rc.1 — 2026-12-05 · **收编（adopt）：tier 感知计划 + SSOT 链接豁免 + 事务回滚（预发）**

> 「统筹技能库」计划 Phase 2。本版开始有写盘动作，但仅限 `confirm:true` 的 apply 路径；preview 零写盘由单测钉死。

**新增**
- `src/vault/ssot.js`：`resolveSsot`（config 优先/环境变量回落）+ `slugifyName`（kebab 归一，中文剥空走确定性回落）+ `dedupeSlug` + `decideAdopt` 三策略（rank/rename/skip，败者不静默删）。
- `src/vault/ssot-link.js`：**SSOT 建链豁免**（修 rc.0 前发现的硬冲突：原 `validateLinkTarget` 拒绝一切扫描根内目标，而 SSOT 恰是 user-agents 根）。只开 user-agents 一个口子：非 SSOT 根内目标照拒 `target-inside-root`；自指双守卫（target-contains-link / link-inside-ssot）不松；同名拒/建后自检失败回滚/目标零写入沿用。
- `src/vault/migrate.js`：`planAdopt()` 纯函数 dry-run（逐条 tier 动作列：T1 免影子 / T3 link / T4 copy / T2 用户级 link + `AI.skills.enableAgentsDir` 未确认出 warn/unknown check；SSOT 同名行只报不搬）；`applyAdopt()` 逐条 备份→移入→回留影子，失败整链回滚（删影走 `removeLink` 防跟随 junction）；`rollback(runId)` 按 manifest 逆序还原，备份落 `$DSH_HOME/skill-harbor/backups/`（不进 SSOT）。
- 路由：`POST /vault/adopt/preview|apply|rollback`（apply 需 `confirm:true`，服务端重算计划防篡改；非法 policy 400 / 缺 confirm 409 / manifest 缺失 404）；客户端 `vaultAdoptPreview/Apply/Rollback`。

**测试**：242 → 262 全绿（+20：slug/决策/计划/真盘豁免四闸/事务回滚/状态码）。真机验收（从 `~/.codebuddy/skills` 收编一条再还原 + CodeBuddy `/skills` 仍列出）为 rc.1 装机后复验项。

## 0.8.0-rc.0 — 2026-12-05 · **统筹 Vault：支持级目录表 + 只读矩阵（预发）**

> 「统筹技能库」计划 Phase 1。判定基线：逐家源码/asar/运行态取证的支持级分析（T1 免影子 / T2 验开关 / T3 link / T4 copy-only），不照抄第三方目录表。

**新增**
- `src/collect/agents.js`：`AGENT_DIRS` 首期 10 家（Codex/OpenCode/Qwen Code/OpenClaw/Qoder/Trae/Claude Code/WorkBuddy/CodeBuddy/千问办公），每项带 `tier`/`linkable`/`shared`/`switchKey`/`splitCells`；Trae 目录名是 `.trae-cn`（非 `.trae`）；千问办公 `linkable:false` 铁律。`resolveAgentDirs()` 只返回磁盘真实存在的扫描单元（缺失目录容错）。
- `src/collect/shadow-matrix.js`：五态矩阵纯函数核（direct/shadow/missing/dangling/occupied）；occupied 用 `conflict.foreign` 区分「同名异源」与「独占待收编」；T4 格 `copyOnly` 标记；Trae project/user 分格不合并；同格内 (名字,realpath) 去重；DSH 根间遮蔽走独立字段 `row.dshShadow`，与外部被占不混态。
- `GET /vault/matrix`（`src/routes/vault.js`）：复用快照缓存；SSOT 条目直接取自 user-agents 根观测（不二次扫盘）；IO 全可注入，单测免真盘。客户端 `api.vaultMatrix()`。

**测试**：224 → 242 全绿（+8 tier 不变量/+10 五态与装配）。本版只读，无任何外部目录写动作。

## 0.7.0 — 2026-12-05 · **「拖入地址 → 链接 / 复制」主线晋级（稳定）**

> 由 0.7.0-rc.0→rc.4 逐级收敛，lib/ 与 rc.4（commit f61dd4e）逐文件一致（版本号归一后比）。

**主线能力（详条目见各 rc 段）**
- 禁用语义修正：入口 move 进 `<root>/.disabled/` 第二层（宿主 discoverRoot 只扫层 1，真禁用）；四键重建即清理 + 旧改名条目/disabled.json 迁移；copy 态纳入禁用（rc.0）。
- 链接创建库 + `/link/create`：junction/dir，目标零写入，创建侧同闸（rc.1）。
- `/drop/preview|apply|history`：A 本地目录 / B https URL，五闸 + in-flight 去重 + diag（rc.2）。
- 面板拖入区：预览卡/审计档位/目标根/方式选择，10 语（rc.3）。
- C/D 形态并入 copy：File 树 / zip 拖入；错误码与 /import 收口；修 `stripCommonPrefix` 单条目边界 bug（rc.4）。

**测试**：187 → 224 全绿；check-release ①–⑤ 全过。真机 G1–G6 验收为发布后桌面端复验项（不阻塞晋级）。

## 0.7.0-rc.4 — 2026-12-05 · **C/D 形态并入 copy + 错误码收口（预发）**

> 「拖入地址 → 链接 / 复制」计划 Phase 4。拖文件夹 / 拖 zip 也能装（只能复制，无本机路径可链）。

**新增**
- `/drop/preview` 支持 POST：`{files}`（浏览器 File 树序列化产物）回 local-dir 预览；`{archive}`（zip base64）回 archive 预览；两者 modes 恒为 `['copy']`。
- `/drop/apply` 接受 `files` / `archive`（无视 body.mode，强制 copy）；路径段含 `..`/反斜杠 → 400 `invalid-path`；非法 base64 → 400 `invalid-base64`；超限 → 413（entries/total 同 `IMPORT_LIMITS` 口径）；in-flight 去重用源指纹哈希，不拼大 body。
- 客户端 `dropzone.js`：`webkitGetAsEntry` 递归展开目录树（跳隐藏目录）→ `{name,content}[]`；zip 拖入 readAsDataURL 去前缀→ base64；客户端预检体积，超限行文提示；新增 3 键 × 10 语（`dropNoSkillMd/dropMultiRoot/dropFileTooLarge`）。

**修复**
- `stripCommonPrefix` 单条目边界 bug：`['x/SKILL.md']` 被削成 `'SKILL.md'` → 技能名变 `'.'`（影响 /import 同路径），现不削。

**测试**：新增 `tests/drop-browser.test.mjs` 6 例（树落盘/无 SKILL.md/非法路径/zip 落盘/非法 base64+413/src-required 收口），218→224 全绿。

## 0.7.0-rc.3 — 2026-12-05 · **面板拖入区 UI（预发）**

> 「拖入地址 → 链接 / 复制」计划 Phase 3。接 rc.2 的 `/drop/*`，把入口搬进面板。

**新增**
- `src/client/dropzone.js`（无顶层 import，可被 build-client 内联）：拖拽/粘贴路径或 https URL → `dropPreview` 渲染审计卡（kind/skills/verdict/warnings/shadowed）→ 选目标根+方式（link 仅在预览允许时可选）→ `dropApply` 两段式落盘，warn 档需 confirm。
  - 事件走捕获阶段 + stopImmediatePropagation（paste-dock #3 教训：防其它 drop 插件抢事件）。
  - File 树/zip 分支预留，rc.4 并入 copy。
- `panel.js`：overview 顶部挂载 dropzone；`api.js` 新增 `dropPreview/dropApply/dropHistory`。
- locales 10 语各 +21 个 `drop*` 键；样式 `.dshh-drop*`。

**测试**：+1（client-bundle 内联断言 dropzone/`dshh-drop-area`/`dropTitle`；DOM 桩补 `document.createTextNode`），217→218 全绿；模块内联数 9→10。

## 0.7.0-rc.2 — 2026-12-05 · **drop 解析/落盘 API（预发）**

> 「拖入地址 → 链接 / 复制」计划 Phase 2 后半。本版是 host 侧 `/drop/*`（curl 可验），面板入口在 rc.3。

**新增**
- `src/routes/drop.js`（handler 工厂，复用 routes 的快照缓存/失效钩子）：
  - `GET /drop/preview`：只解析 + 审计 + 落点判定，**不落盘**；回 kind/modes/skills/audit/placement/warnings。
  - `POST /drop/apply`：两段式第二段，`mode:'link'|'copy'`；写盘前过五闸；写后 `invalidate()`。
  - `GET /drop/history`：从 `diag.jsonl` 读最近 drop-* 记行。
- 来源 classify：`http:`/`file:` 直拒；`https:` 过 `isAllowedUrl`（非白名单 host → 400）；其他当本地路径。
- 本地目录 copy：`collectDirectory` → `skillsFromFiles` → 逐技能名称闸/禁用同闸/`decidePlacement`/审计/`installSkill`；
  link：复用 rc.1 的 `validateLinkTarget`+`createLink`。远程 URL copy：`fetchArchive` 下载后走同一套（审计仍在写前）。
- 并发：模块级 `Map<src\u0000mode\u0000targetSource, Promise>` in-flight 去重；错误码对齐 `/import`（400/403/409/413/422）。

**验证**
- 新增 `tests/drop-preview.test.mjs`（4 例：C2 kind/modes、C3 http/file/非白名单拒、缺 src 400、本地只读）；
  `tests/drop-apply.test.mjs`（6 例：A copy/link 落盘、C5 审计 fail 不写盘、创建侧同闸 name-disabled、
  C8 并发只一个目录、未知 source/scheme 400）。
- 测试 207 → **217 全绿**；`npm run build` 后 lib/ 31 文件，client 内联 94223 B（本版无新 client 模块）。

**未覆盖**：C/D（浏览器 File 树 / 单 zip）并入在 rc.4；面板 drop zone 在 rc.3。

## 0.7.0-rc.1 — 2026-12-05 · **链接创建库 + `/link/create`（预发）**

> 「拖入地址 → 链接 / 复制」计划 Phase 2 前半。rc.0 修好了禁用的「消」，本版补齐「建」；
> 链接创建是 delete-link 的对偶，目标目录零写入铁律一致。本版仅 API 面（curl 可验），无面板 UI。

**新增**
- `src/collect/link-create.js`：`validateLinkTarget({target,roots})`（必须存在且含 `SKILL.md`、非磁盘根、
  不落在任一根内部/祖先 `isInsideAnyRoot`）、`createLink({target,linkPath,roots})`（Windows `junction` /
  POSIX `dir`；同名已存→`name-conflict`；建后 `isLinkPath` 自检失败即回滚删半成品）、`assertLinkNotDisabled`。
- `src/collect/local-dir.js`：`collectDirectory(dir,limits)` 递归收集，**跳符号链接/隐藏/`node_modules`**，
  套与 ZIP 同源的 `IMPORT_LIMITS`（条目/单文件/总量），产出与 `extractTextFiles` 同形的 `{name,content}[]`。
- `src/market/install.js`：抽 `skillsFromFiles(files)`（归档与目录共用分组），新增 `skillsFromDirectory(dir)`；
  `parseSkillsFromArchive` 改为复用 `skillsFromFiles`（行为不变）。
- 路由 `POST /link/create`（body `{target, targetSource?, name?}`）：目标/名称/创建侧三重闸后建链；
  名称走 `candidates.js` 的 `isValidSkillName` kebab 口径；命中 rc.0 禁用库四键 → `409 name-disabled`；
  只读根（`bundled`）→ `403 read-only-root`。

**验证**
- 新增 `tests/link-create.test.mjs`（9 例：B1 建链/B2 对称摘除/B3 无 SKILL.md 拒/B4 根内拒/B5 同名拒/
  磁盘根拒/collectDirectory 递归与上限/skillsFromDirectory 同形）；`integration-http.test.mjs` 新增
  `/link/create` 建链 200 + 非法目标/未知 source 400。
- 测试 197 → **207 全绿**；`npm run build` 后 lib/ 30 文件，client 内联 94223 B。

**未覆盖**：面板入口在 rc.2/rc.3（drop API/UI）才接。

## 0.7.0-rc.0 — 2026-12-05 · **禁用语义修正（预发）：改名禁用 → 就地隔离 `.disabled/`**

> 0.7.0 线首版，属「拖入地址 → 链接 / 复制」计划（`.agents/plans/skill-harbor-drop-address-link-copy`）
> 的 Phase 1。本版只修**禁用语义**，链接创建与 drop UI 在后续 rc 补齐。

**为什么是正确性修复（不是重构）**
- rc.8/rc.9 的禁用 = 把链接目录改名 `<name>.disabled`。但宿主 `skill-filesystem` 的
  `discoverRoot()` 只扫根目录**第一层**、身份取 frontmatter `name`、**无 `.disabled` 过滤**
  （`index.ts:738-766`）——改名后的 junction 仍在第一层，宿主顺链接读到 `SKILL.md` → **照旧加载**。
  即改名是**假禁用**：面板看似禁了，模型仍能调用。

**本版怎么做**
- 新增 `src/collect/quarantine.js`：禁用库 = 被禁用根内的 `<root>/.disabled/`，**磁盘是唯一真源**，
  `INDEX.json` 只作派生缓存；`reconcile()` 以磁盘重建（mode 由 `isLinkPath` 判、target 由 realpath 取、
  指纹 `sha256(SKILL.md)+':'+size`）；四键 `isBlockedByDisabled`（name / dirName / targetRealpath / fingerprint，
  name 统一小写）实现「重建即清理」；`migrateLegacyDisabled` 一次性迁移旧 `.disabled` 尾巴 + 旧 `disabled.json`。
- `disable-link.js`：`disableLink`/`enableLink` 改名为 `disableEntry`/`enableEntry`，动作由「改名」换成
  「move 进 `.disabled/` / move 回」；新增 `clearDisabledEntry`（链接 `removeLink`、真目录断言在 `.disabled` 内才 `rm -rf`）；
  `sweepRebuiltLinks` 改走四键判定；`isLinkPath`/`removeLink` 原签名保留（后续 rc 的链接创建依赖）。
- 统一禁用：不再只限链接，**copy 装进来的真目录同样** move 进 `.disabled/`。
- 路由（`routes/index.js`）：`/link/disable`、`/link/enable` 走新实现；`/link/disabled` 的 GET 改**跨根聚合**、
  同一路径增 DELETE 永久清理；只读根（`bundled`）禁用 → `403 read-only-root`，`.disabled` 被真技能占用 →
  `409 quarantine-conflict`；`/import` 落盘前调 `assertNotDisabled`（创建侧同闸，命中 → `name-disabled`）；
  启动流程调 `migrateLegacyDisabled` + 各根 `reconcile`（幂等）。
- 观测：禁用/恢复/清理/删链接写 `~/.dsh/skill-harbor/diag.jsonl`。
- client：面板 overview 新增「**禁用库**」区块（恢复 / 清理入口 + 来源未知 / 断链标注）；
  修正 `/link/disabled` 数组消费；`api.clearDisabled`；10 语补 8 键（`disabledSection` 等）。

**验证**
- 测试 187 → **197 项全绿**（`link-disable.test.mjs` 重写覆盖 A1–A7/A10–A12，用 `hostSkillNames()`
  复刻宿主第一层发现，坐实「禁用后 host 真不可见 + target 零写入」；`integration-http.test.mjs` 新增
  disable/enable/GET/DELETE 往返 + CSRF 3 例；`link-delete.test.mjs` 末例改新模型）。
- `check-release` ①②④ 通过；③ 需在提交 lib/ 后复跑（构建产物随源码同提交）。

**未覆盖（需真机）**
- G1 真机验证「禁用 → 重启宿主 → 该技能仍不可见」需 disposable profile / 桌面端交互，本机未跑。

## 0.6.1-rc.9 — 2026-12-04 · **链接技能删除 + 设置侧栏独立节**

**① 链接技能支持删除（R1）**
- linked 条目此前只有「禁用/恢复链接」（改名 `.disabled`）；本版补「删除」：只摘链接入口，
  **绝不碰目标目录**（如 `C:\Program Files\Citro Labs\ego lite`，F7 实测：非递归删 junction 不穿透）。
- host：`buildSnapshot` 新增 `linkedAllowlist`（仅供摘链接动作，不进内容写路由）；
  新路由 `POST /delete-link`（三重闸：linked 快照 → linkedAllowlist → `isLinkPath` 现场复检
  → `removeLink` 非递归摘除）；新增 `clearDisabled`，删除后清 tombstone 防巡检误判。
- client：`api.deleteLink`；面板 linked 分支增「删除链接」按钮 + 二次确认（10 语
  `actionDeleteLink` / `linkDeleteConfirm`，法语避撇号）。观测层 linked 内容不可写约束不变
  （`isWritable` 仍只认 editable）。
- 测试：新增 `tests/link-delete.test.mjs` 6 项（目标完好 / 真目录拒绝 / tombstone 清理 /
  404 / 400 / allowlist 互斥）；`tests/client-bundle.test.mjs` 三槽契约同步。

**② 设置侧栏独立节（R2，照 dsh-browser-cdp）**
- `mount.js` 新增 `HarborSettingsSection`（与 HarborPanel 同构，**必挂 ref** —— rc.6 教训）
  与 `HarborSettingsIcon`（`props.size` 内联 SVG，罗盘指针）。
- `client.js` apply 期成对注册 `settings.section` + `settings.section.icon`（id=包名，
  order=240，错开 browser-cdp 的 210）；上报走回调内（`settings-section:registered/mounted`）。
- 全量测试 187 项绿。

**③ dsh-plugin-dev skill 沉淀（R3）**
- 新分片 `references/slot-mount-and-debug-traps.md`（F2 ref 漏挂 / F4 console 不落盘 /
  F5 根路径缺默认 + rank 兜底 / F6 junction 判定 / F7 删链接安全 / F8 改名挡不住 frontmatter）；
  SKILL.md §7 追加 5 条禁则并登记索引。

## 0.6.1-rc.8 — 2026-12-04 · **设置面修复 + 用户技能扫描 + 链接技能反篡改禁用**

rc.1 修好 provider 之后，真机暴露了三层问题，本版一并收口。

**① 设置面整段不出现（rc.2 → rc.6）**
- 现象：插件详情页有 README / 版本 / 来源，但宿主 `section[data-plugin-config]` 内容为空。
- 根因链：`dsh.client.inject` 原为 `[]`（未声明 slots 依赖）→ 后经 rc.6 定位到真凶：
  `src/client/mount.js` 的 `HarborPanel` 返回容器时**漏了 `ref: host`**，`host.current` 恒为
  `null`，`useEffect` 第一行即 return，`createPanel()` 从未执行 —— slot 注册本身成功，仅内容空。
- 修复：`dsh.client.inject` 补 `dsh-client-locale` / `dsh-client-ui-slots` / `dsh-client-ui-settings`；
  `HarborPanel` 补 `ref: host`；新增 `src/client/diag.js` + `src/routes/diag.js`
  （`/diag` 落盘 `~/.dsh/skill-harbor/diag.jsonl`，让 silent 失败可观测）。
- 守卫：`tests/client-bundle.test.mjs` 增「ref 必须挂到返回容器」断言。

**② 面板只有 9 条内置、用户技能一条不列（rc.7）**
- 根因：`normalizeConfig` 中 `dshHome` / `agentsHome` / `bundledSkillDir` **全无默认值**，
  `cordis.patch.yml` 也未配置 → 三个根均 undefined → 磁盘扫描 0 命中，全靠 registry 兜底。
- 修复：按 `$DSH_HOME` / `$USERPROFILE` 推导默认根（`~/.dsh`、`~/.agents`），显式配置仍优先。
- 附修：registry 兜底分支的 `rank` 原为 `Number.MAX_SAFE_INTEGER`（面板显示
  `9007199254740991`、遮蔽判定失真）→ 改走官方表 `rankOf(source)`（bundled=600 / user-agents=500）。

**③ 链接型（junction / symlink）技能无法识别与禁用（rc.8）**
- 背景：`~/.agents/skills/ego-browser` 是指向 `C:\Program Files\Citro Labs\ego lite\...` 的
  **junction**（`file_attributes=0x410`，reparse 但 `isSymbolicLink()` 为 false）——
  插件既没标出它是链接，也无法在不动目标文件的前提下停用它。
- 新增 `src/collect/disable-link.js`：识别 reparse point（junction / symlink / 目录符号链接），
  以**重命名禁用**（`<name>` → `<name>.disabled`）实现停机，**绝不触碰目标目录内容**（反篡改）；
  恢复即改回原名；`reconcile()` 扫描遗留 `.disabled` 并按 tombstone 清理。
- 新增 `src/collect/unlink.js`（链接判定与安全删除辅助）、`src/routes/index.js` 增
  `/link/disable`、`/link/enable`、`/link/reconcile` 三路由，`/list` 输出补 `linked` / `disabled`。
- UI：`labels.js` 增 `linked` 状态；10 语 locales 补 `stateLinked` / `linkDisable` / `linkEnable` /
  `linkDisableConfirm` 等键；`panel.js` 对 linked 条目渲染「禁用 / 恢复」而非「启用 / 删除」。
- 测试 174 → **181 项**全绿（新增 `tests/link-disable.test.mjs` 6 项）。

**真机验证**
- 面板已渲染（总览 / 审计 / 预算 三页签）；
- 扫描 `~/.agents/skills` 得 18 条用户技能（rank 500 / editable）+ 内置 bundled 条目（rank 600）；
- `ego-browser` 实测：识别为 linked → 禁用后目录改名 `ego-browser.disabled`、目标 SKILL.md
  字节不变 → 恢复回原名、tombstone 清空。

**产物**
- tgz `dist/dsh-skill-harbor-0.6.1-rc.8.tgz`；profile 以 `file:` pin 指向本地 tgz，
  pnpm-lock integrity 与 tgz 实测一致。

## 0.6.1-rc.1 — 2026-12-02 · **provider 契约修复（白屏 / 递归 / 配置面板）**

0.6.0 被激活后整页白屏的根因是 provider 违反宿主候选契约，且 `list()` 回调注册表造成
无限递归。本版只修 provider 这一面，不动路由 / 审计 / 预算 / 字典 / star 面板。

**事故面（三项缺陷，真机复现）**
- 候选缺 `provider` 字段、用宿主不认的 `modelInvocable`、`description` 可能是 `undefined`；
  宿主 `validateCandidate` 在 provider 的 try/catch **之外**执行，第一条候选即抛
  `returned skill "..." with a non-string provider` → `ctx.skills.list()` 整体 reject → 白屏。
- `list()` 内 `await ctx.skills.list()` 重入注册表：宿主 `collect()` 只有 revision 缓存、
  无 in-flight 去重，实测递归深度 401 层（栈未爆是因为每层 catch 吞掉）。
- 没有 `get(candidate)`：用户 `/技能名` 命中本插件候选时是 `provider.get is not a function`。

**修复点**
- 新增 `src/provider/candidates.js`：observation → SkillCandidate 的唯一转换点，
  `name` kebab-case 校验（不合规丢弃并计数告警）、`description` 空则回落技能名、
  `invocation` 双 boolean、`provider` 恒等于注册名、`locator` 携带路径。
- `list()` 不再读注册表（`registrySummaries: []`），返回 `{ candidates, complete }` 显式观察对象；
  逐条映射失败只丢该条，外层异常降级为 `{ candidates: [], complete: false }`。
- 补 `get(candidate)`：读 `locator.path` → 去 frontmatter → 返回 SkillDefinition；
  无本地文件 / 读失败抛 `SKILL_NO_LOCAL_FILE` / `SKILL_READ_FAILED`。
- 修 `normalizeConfig`：schemastery `.volatile()` 字段经 schema 解析后是 `{ get() }` 访问器
  而非标量，直接比对 `=== true` 恒假 —— 真机上 `managementOnly` 曾是**假开关**（provider 照旧注册）。

**验证**
- 用宿主真实 `@deepseek-ai/dsh-skill`（0.2.1-rc.5 随包）组合出真 registry 跑通：
  `ctx.skills.list()` 返回 2 条我们的候选（不再抛）、`ctx.skills.get('alpha-skill')` 正文无 frontmatter、
  `managementOnly: true` 时候选数 0。
- 新增 `tests/provider-contract.test.mjs`（16 项）：逐条复刻 `validateCandidate`/`validateDefinition`、
  反例（大写目录名 / 空描述 / 缺 provider）、递归回归（假 `ctx.skills.list` 抛错仍能枚举）、
  30+ 技能 <200ms。
- 测试 158 项 → **174 项**全绿；`npm run build` 后 dist 冒烟：`lib/client.js` `vm.Script` 通过、
  行首 import/export = 0；`lib/index.js` 导出 `Config,apply,inject,name`。

**未覆盖**
- GUI 真机（`/` 唤起枚举不白屏、详情页 `section[data-plugin-config]` 三页签）本版**未实机复测**：
  需要一次性 disposable profile 或用户侧验证；按计划不预设面板会随 provider 修复自动恢复。

## 0.6.0 — 2026-12-02 · **发版闸门与版本矩阵（运行期行为无变化）**

本版是**发布工程版**：不改插件运行期行为，只把「发版这件事」变成可核对的闸门与矩阵。
0.5.4 已把代码修复发完（client 半内联成 classic script + `prepack` 闸），本版不再重复交付它 ——
升级到 0.6.0 后界面行为与 0.5.4 一致。

**新增闸门（此前不存在）**
- `scripts/check-release.mjs`：零依赖发版闸，五查任一不过即非零退出 ——
  ① 三处版本一致（`package.json` / `dsh.plugin.json` / `--version` 实参）；
  ② `CHANGELOG.md` 有对应 `## <version>` 段；③ 重跑 build 后 `lib/` 无 diff；
  ④ `lib/client.js` 是 classic script（`vm.Script` 解析通过、行首 import/export = 0、
  含 `__ModuleLoader__.load({ id: 'dsh-skill-harbor'`）；⑤ 晋级时 `lib/` 与上一个 rc tag
  逐文件 sha256 一致（版本号字符串归一后比）。
- `.github/workflows/ci.yml`：push / PR 跑 `npm install` → `npm run build` → `npm test` →
  `git diff --exit-code -- lib` → `check-release`。此前本仓只有打 tag 才跑 `release.yml`，
  push 与 PR 完全无门禁。
- `package.json` 增 `check-release` 脚本。

**文档**
- `docs/RELEASE-PLAN.md`：版本矩阵三张表（已发布记账 / 未落地改动 → 版本归属 / 本版节点表），
  与 `docs/RELEASE.md`（流程手册，不随版本变）职责分开，里程碑不再散落在 plan 尾部。

**矩阵同步**
- `_tools/release-matrix.json` 本仓条目：`version` 0.5.0 → 0.6.0、`hasCiYml` false → true、
  `gate` 增 `npm run check-release`、`scriptsAll` 纳入 `build:client` / `prepack` / `check-release`。

**测试**：158 项不变（本版未改运行期代码）。闸门自证走五条破坏实验：版本不一致 / 缺 CHANGELOG 段 /
lib 脏 / 行首 import / 晋级夹带代码，各返回 `FAIL <检查名>` 且 exit 1，还原后 exit 0。

## 0.5.4 — 2026-12-02 · **修复：发布件里的 client 半从来没被打包**

**事故面**：0.5.3 及之前**所有**版本的 npm 包内 `lib/client.js` 都是 `src/client.js` 的
逐字节拷贝（736B，含顶层 `import`/`export`）。宿主把一批插件的 client 拼进同一个无
`type` 的 classic script 求值 → 顶层 `import` 直接 SyntaxError → 第 24 行的
`window.__ModuleLoader__.load(...)` 永远执行不到 → 整个客户端半静默失活（卡片/槽位空着），
并且拖垮同批其它插件的合并脚本。

**根因（全在已提交状态里）**：
1. `scripts.build` 没有挂 `build-client` 步骤；
2. `build.mjs` 没有 client 跳过闸，把 ESM 源原样拷成 `lib/client.js`；
3. `scripts/build-client.mjs` 根本不存在（只活在未跟踪的工作树里）；
4. 被 git 跟踪的产物本身就是 ESM 拷贝。

→ `prepublishOnly` 跑不跑都救不了：那条 build 链产不出 bundle。

**修复**：
- `scripts/build-client.mjs`：把 `src/client.js` 及相对依赖拓扑内联成单个 IIFE classic
  script，三道构建期闸（覆盖 / 重复标识符 / `vm.Script` 自检），任一不过即非零退出。
- `build.mjs`：跳过 `client.js` 与 `client/**`，不再产出 ESM 拷贝。
- `scripts.build` 串成 `build.mjs && build-client.mjs`。
- **新增 `prepack` 闸**（此前只有 `prepublishOnly`）：`npm pack` 只触发 `prepack`，
  从干净克隆或 CI 打包时 bundle 依然不会生成 —— 这个洞会复发。
- `src/index.js` 补 schemastery `Config`（进设置面的唯一入口），`@deepseek-ai/schemastery`
  写进 **`dependencies`**（pnpm 不装 peer，写 peer 会让宿主半直接 `Cannot find package`）。
- `src/client.js` 补 `apply`/`inject`，apply 期顶层注册 `plugins.bundle.config`（key = 包名）。
- 修 `src/client/panel.js` 的 ASI 断句（`const CSS_ID` 缺分号 → 连 ESM import 都抛
  `TypeError: "dsh-skill-harbor-style" is not a function`）。
- 新增 `tests/client-bundle.test.mjs`（真执行产物 + 与同批插件合并）与
  `tests/config-schema.test.mjs`。测试 143 → 158。

**发布件核对**：`npm pack` 后包内 `lib/client.js` = 69.3kB 内联 bundle，行首 `import` 0 行。

## 0.5.3 — 2026-12-02 · 设置面补齐 + client 半改 classic script

**两条独立故障**（findings.md §1）：client 半是 ESM 裸源，宿主按无 `type` 的
classic script 执行 → 整批合并脚本 SyntaxError 并回退成上百次单文件请求；host 半
没有 schemastery `Config` → entry 进不了 `configForms.describe()`，插件详情页的
配置区整段不渲染。设置面**不是坏了，是从来没实现过**。

- `src/index.js`：新增 `export const Config`（`budgetLimit` / `announceToSystemPrompt`
  / `managementOnly` 标 `.volatile()`；`customSkillDirs` 不标 —— 它要重挂 provider，
  标成热改会得到「改了没反应」的假面）。
- `package.json`：`@deepseek-ai/schemastery` 写进 **`dependencies`**。计划原本写
  `peerDependencies`，实测 pnpm 在全新 profile 里**不会**装 peer → 宿主半直接
  `Cannot find package '@deepseek-ai/schemastery'`，插件连加载都过不去。
- 新增 `scripts/build-client.mjs`：把 `src/client.js` 及相对依赖拓扑内联成单个
  IIFE classic script（`lib/client.js`）。三道构建期闸，任一不过即非零退出：
  覆盖闸（导入了模块没导出的名字）、重复标识符闸（内联后顶层重名即 SyntaxError）、
  产物自检（`vm.Script` 解析 + 行首无 import/export + `id` 留在 `load()` 实参位）。
  顶层作用域全部收进 IIFE，不污染同批其它插件。
- `src/client.js`：导出 `apply(ctx)`（`inject = ['slots']`），apply 期顶层把面板注册到
  `plugins.bundle.config`，**key = 包名**（宿主用 `pkg.name` 派发）。
- 新增 `src/client/mount.js`（`HarborPanel`：槽 render 必须返回 ReactNode，故经一层
  React 组件挂载裸 DOM）、`src/client/react.js`（React 单点，避免内联后重复声明）、
  `src/client/lang.js`（浏览器语言探测）。
- **修一个既有致命 bug**：`src/client/panel.js` 的 `const CSS_ID = '...'` 后缺分号，
  紧跟 `(function () {` → ASI 不断句，解析成 `'...'(function(){...})()`，
  抛 `TypeError: "dsh-skill-harbor-style" is not a function`。实测**连 ESM `import`
  都抛**，说明这个文件从来没在任何环境跑起来过。
- 新增测试 `tests/client-bundle.test.mjs`（9 项，含**真执行**产物 + 与同批插件合并
  后仍各自注册）与 `tests/config-schema.test.mjs`（6 项）。测试 143 → 158。

## 0.5.2 — 2026-12-02 · 修 webServer 依赖声明

**线上事故**：插件卡片报 `cannot get property "webServer" without inject`（0.5.1）。
`apply()` 直接读 `ctx.webServer`，但静态 `inject` 只声明了 `skills`；Cordis 的严格
上下文代理对未声明服务一律抛错，所以 `routes/index.js` 里「没有 webServer 就跳过」
的兜底永远走不到。

- `src/index.js`：路由改挂到 `ctx.inject(['skills', 'webServer'], cb)` 的动态子 fiber。
  静态 `inject` **不**加 webServer —— 那是纯 CLI 无 Web composition 时的必需依赖，
  写进去会让整插件永远等不到、静默不激活；动态注入则「webServer 就绪才注册路由」。
- `src/routes/index.js`：兜底注释改为「正常路径由动态注入保证」，语义不变。
- 新增 `tests/phase5b-inject.test.mjs`：钉死静态 inject 形状 + apply 不直读
  `ctx.webServer`（用抛错的 getter 复刻严格代理）。
- 测试 143 项全绿（141 → 143）。

## 0.3.0 — 2026-11-29 · **MVP**

审计与预算。

- `audit/normalize.js`：唯一文本归一化单点。剥 NUL / C0 / 零宽 / 双向控制 / Unicode tag / 替换字符，
  保留 tab/LF/CR/ESC。**先归一化再判定**——否则把 NUL 插进 `curl` 就能绕过正则。
- `audit/rules.js`：SD001–SD013 规则表。阻断级（控制字符/零宽/tag/bidi/编码伪装/体积/字符数/行数）
  + 警告级（管道执行/凭据路径/外传形状/URL 载荷）。外传形状只看结构，不做域名判断。
- `budget/announcement.js`：字符账，只算 name+description+whenToUse，正文不计入。
- 新增只读路由 `/audit`、`/budget`。非 `editable` 条目一律 `skipped`（不是 ok，也不是 warn）。

## 0.2.0 — 2026-11-29

本地管理。

- `routes/guard.js`：统一路由闸，顺序固定 —— 信任栅栏 → 方法检查(405) → CSRF 头 → JSON body。
- `routes/safe-path.js`：路径安全。只接受证据层解析出的路径（allowlist）+ `..` / Windows 保留名 /
  结尾点空格 / 盘符处理。
- `routes/store.js`：快照、allowlist、同名分组。
- `routes/index.js`：`list` / `read` / `set-enabled` / `update` / `delete` 五个受闸路由。
- 修复：`C:` 盘符冒号被 illegal-char 误杀，导致 Windows 上所有绝对路径被拒。

## 0.1.0 — 2026-11-29

证据层。

- `collect/ranks.js`：官方 7 源 rank 表（`runtime=250` 夹在 project-agents 与 custom 之间），单测钉死。
- `collect/roots.js`：6 约定根枚举 + `findProjectRoot()`（向上找 `.git`，找不到返回 null，不回落 cwd）。
- `collect/frontmatter.js`：零依赖解析，支持 `|`/`>` 块标量与 6 种布尔写法。
- `collect/observe.js`：三态 `fileState`（editable / provider-file / virtual）。
- `collect/shadow.js`：遮蔽判定，rank 小者胜，并列不遮蔽，Windows 大小写不敏感。
- `provider/lifecycle.js`：`ctx.effect` 包裹 + `mounted()` 守卫 + 异步续体守卫。

## 0.0.1 — 2026-11-29

基础骨架：宿主半 + 客户端半 + 清单 + 零依赖构建脚本。

## 0.4.0 — 2026-11-29 · 市场（不进 MVP）

- `market/source.js`：仓库源模型。`ref`（可读）+ `commitSha`（钉死）双存；
  `id` 由 `sha256(owner/repo@ref#sha)` 推导 —— 状态文件被篡改时 id 重算不出，加载即拒绝。
- `market/fetch.js`：抓取。主机白名单（github.com / codeload / raw）、https only、
  20s 超时、8MB 上限。**归档下载后不执行任何仓库代码**。
- `market/store.js`：持久化到 `~/.dsh/skill-harbor/sources.json`，原子 rename 写入；
  读取时逐条 `loadSource()` 校验，`id-mismatch` 的记录丢弃不显示。
- 新增路由：`/market/sources`、`/market/add-source`、`/market/check`、`/market/sync`。
- **浮动 ref 拒绝入库**：`add-source` 必须带 `commitSha`，`HEAD`/`main` 一律 400。
- 测试 110 项全绿。

## 0.5.0 — 2026-11-29 · 硬化

- `collect/watcher.js`：`fs.watch` recursive + 250ms debounce。目录变动只递增「代数」，
  不维护文件级 diff（Windows 深层目录事件不可靠）。watcher 失败降级为 TTL，并如实报告降级原因。
- 快照缓存改为 **代数 + TTL 双判据**：有 watcher 时代数不变就复用；watcher 降级才回落 TTL。
- `settings.js`：面板偏好落 `~/.dsh/skill-harbor/settings.json`，原子写。
  读取做字段级白名单校验 —— 非法字段逐项回落默认，不整份丢弃（偏好坏了不该影响使用）。
- `audit/ruleset.js`：规则包 `export` / `import`。**修了一个真 bug**：
  `\u{E0000}` 这类码点转义在没有 `u` 标记时连 `new RegExp` 都构造不出来，
  导出的包会回灌失败 → 规则模型补上 `flags` 字段并随包导出。
- 新增路由：`/settings`（GET 读 / POST 部分更新，同一路径合并分派）、
  `/rules/export`、`/rules/import`。
- **修了同路径重复注册**：宿主按绝对路径去重，原先 GET 与 POST 各注册一条会撞车，合并为一条。
- 新增 `tests/integration-http.test.mjs`：真实 `node:http` 服务挂到 `/app/dsh` 前缀下，
  12 条路由 + CSRF + 405 + settings 往返全部端到端验证。
- 测试 136 项全绿。

## 发版与 tag 说明

计划要求「每 phase 一个中版本，每 task 一次 rc」，共 21 个 rc。实现过程中把多个 task
合并在一次提交里，因此 rc tag 是在 `0.4.0` 之后**回溯补打**的（`scripts/backfill-rc-tags.sh`）。
这些 tag 指向「包含该 task 实现的提交」，**不是独立迭代产生的 rc** —— 这一点必须明确，
不能让 tag 序列暗示存在过 21 次独立迭代。

## rc 版本补发（2026-11-29）

计划要求的 21 个 rc 此前只发了 2 个（`0.1.0-rc.1`、`0.4.0-rc.1`），其余 19 个只有 git tag
没有 npm 版本。现已全部补发到 npm：

```
0.1.0-rc.1 ~ rc.6    0.2.0-rc.1 ~ rc.5    0.3.0-rc.1 ~ rc.6    0.4.0-rc.1 ~ rc.4
```

补发脚本：`scripts/publish-rc-tags.sh`。要点：
- rc tag 里的 `package.json` 版本号是**正式版号**（tag 是事后补打的），必须在临时
  `git worktree` 里改写版本号再发布，否则 `npm publish` 直接撞车。
- rc 一律发到 `--tag next`，不碰 `latest`（`latest` 保持 `0.5.0`）。
- 脚本结束前校验主仓库版本未被改动 —— 这是为了防住第一版脚本的事故：
  版本改写写在 `cd "$wt"` 之前，改的是主仓库，导致 19 次发布全部撞车、
  并把主仓库 `package.json` 污染成 `0.4.0-rc.4`。
- npm 的 staged publishing 会延迟数分钟才在 registry 可见，脚本报「成功」后仍需
  用一次性拉取全量版本列表的方式核对，不能只看 200/404 单版本探测。

## 0.9.2 (2026-12-15)

- 补记：`src/audit/normalize.js` 的切片段（BDD 镜像 `bdd/audit/normalize.feature`）；发版提交 `chore(release): 0.9.2`，细节见 `git show v0.9.2`。

## 0.9.3 (2026-12-15)

- 补记：`src/audit/rules.js` 的切片段（BDD 镜像 `bdd/audit/rules.feature`）；发版提交 `chore(release): 0.9.3`，细节见 `git show v0.9.3`。

## 0.9.4 (2026-12-15)

- 补记：`src/audit/ruleset.js` 的切片段（BDD 镜像 `bdd/audit/ruleset.feature`）；发版提交 `chore(release): 0.9.4`，细节见 `git show v0.9.4`。

## 0.9.5 (2026-12-15)

- 补记：`src/budget/announcement.js` 的切片段（BDD 镜像 `bdd/budget/announcement.feature`）；发版提交 `chore(release): 0.9.5`，细节见 `git show v0.9.5`。

## 0.9.6 (2026-12-15)

- 补记：`src/client.js` 的切片段（BDD 镜像 `bdd/client.feature`）；发版提交 `chore(release): 0.9.6`，细节见 `git show v0.9.6`。

## 0.9.7 (2026-12-15)

- 补记：`src/client/api.js` 的切片段（BDD 镜像 `bdd/client/api.feature`）；发版提交 `chore(release): 0.9.7`，细节见 `git show v0.9.7`。

## 0.9.8 (2026-12-15)

- 补记：`src/client/diag.js` 的切片段（BDD 镜像 `bdd/client/diag.feature`）；发版提交 `chore(release): 0.9.8`，细节见 `git show v0.9.8`。

## 0.9.9 (2026-12-15)

- 补记：`src/client/dropzone.js` 的切片段（BDD 镜像 `bdd/client/dropzone.feature`）；发版提交 `chore(release): 0.9.9`，细节见 `git show v0.9.9`。

## 0.9.10 (2026-12-15)

- 补记：`src/client/labels.js` 的切片段（BDD 镜像 `bdd/client/labels.feature`）；发版提交 `chore(release): 0.9.10`，细节见 `git show v0.9.10`。

## 0.9.11 (2026-12-15)

- 补记：`src/client/lang.js` 的切片段（BDD 镜像 `bdd/client/lang.feature`）；发版提交 `chore(release): 0.9.11`，细节见 `git show v0.9.11`。

## 0.9.12 (2026-12-15)

- 补记：`src/client/locales.js` 的切片段（BDD 镜像 `bdd/client/locales.feature`）；发版提交 `chore(release): 0.9.12`，细节见 `git show v0.9.12`。

## 0.9.13 (2026-12-15)

- 补记：`src/client/market.js` 的切片段（BDD 镜像 `bdd/client/market.feature`）；发版提交 `chore(release): 0.9.13`，细节见 `git show v0.9.13`。

## 0.9.14 (2026-12-15)

- 补记：`src/client/mount.js` 的切片段（BDD 镜像 `bdd/client/mount.feature`）；发版提交 `chore(release): 0.9.14`，细节见 `git show v0.9.14`。

## 0.9.15 (2026-12-15)

- 补记：`src/client/panel.js` 的切片段（BDD 镜像 `bdd/client/panel.feature`）；发版提交 `chore(release): 0.9.15`，细节见 `git show v0.9.15`。

## 0.9.16 (2026-12-15)

- 补记：`src/client/react.js` 的切片段（BDD 镜像 `bdd/client/react.feature`）；发版提交 `chore(release): 0.9.16`，细节见 `git show v0.9.16`。

## 0.9.17 (2026-12-15)

- 补记：`src/client/theme.js` 的切片段（BDD 镜像 `bdd/client/theme.feature`）；发版提交 `chore(release): 0.9.17`，细节见 `git show v0.9.17`。

## 0.9.18 (2026-12-15)

- 补记：`src/client/vault.js` 的切片段（BDD 镜像 `bdd/client/vault.feature`）；发版提交 `chore(release): 0.9.18`，细节见 `git show v0.9.18`。

## 0.9.19 (2026-12-15)

- 补记：`src/collect/agents.js` 的切片段（BDD 镜像 `bdd/collect/agents.feature`）；发版提交 `chore(release): 0.9.19`，细节见 `git show v0.9.19`。

## 0.9.20 (2026-12-15)

- 补记：`src/collect/disable-link.js` 的切片段（BDD 镜像 `bdd/collect/disable-link.feature`）；发版提交 `chore(release): 0.9.20`，细节见 `git show v0.9.20`。

## 0.9.21 (2026-12-15)

- 补记：`src/collect/frontmatter.js` 的切片段（BDD 镜像 `bdd/collect/frontmatter.feature`）；发版提交 `chore(release): 0.9.21`，细节见 `git show v0.9.21`。

## 0.9.22 (2026-12-15)

- 补记：`src/collect/link-create.js` 的切片段（BDD 镜像 `bdd/collect/link-create.feature`）；发版提交 `chore(release): 0.9.22`，细节见 `git show v0.9.22`。

## 0.9.23 (2026-12-15)

- 补记：`src/collect/local-dir.js` 的切片段（BDD 镜像 `bdd/collect/local-dir.feature`）；发版提交 `chore(release): 0.9.23`，细节见 `git show v0.9.23`。

## 0.9.24 (2026-12-15)

- 补记：`src/collect/observe.js` 的切片段（BDD 镜像 `bdd/collect/observe.feature`）；发版提交 `chore(release): 0.9.24`，细节见 `git show v0.9.24`。

## 0.9.25 (2026-12-15)

- 补记：`src/collect/quarantine.js` 的切片段（BDD 镜像 `bdd/collect/quarantine.feature`）；发版提交 `chore(release): 0.9.25`，细节见 `git show v0.9.25`。

## 0.9.26 (2026-12-15)

- 补记：`src/collect/ranks.js` 的切片段（BDD 镜像 `bdd/collect/ranks.feature`）；发版提交 `chore(release): 0.9.26`，细节见 `git show v0.9.26`。

## 0.9.27 (2026-12-15)

- 补记：`src/collect/roots.js` 的切片段（BDD 镜像 `bdd/collect/roots.feature`）；发版提交 `chore(release): 0.9.27`，细节见 `git show v0.9.27`。

## 0.9.28 (2026-12-15)

- 补记：`src/collect/shadow-matrix.js` 的切片段（BDD 镜像 `bdd/collect/shadow-matrix.feature`）；发版提交 `chore(release): 0.9.28`，细节见 `git show v0.9.28`。

## 0.9.29 (2026-12-15)

- 补记：`src/collect/shadow.js` 的切片段（BDD 镜像 `bdd/collect/shadow.feature`）；发版提交 `chore(release): 0.9.29`，细节见 `git show v0.9.29`。

## 0.9.30 (2026-12-15)

- 补记：`src/collect/unlink.js` 的切片段（BDD 镜像 `bdd/collect/unlink.feature`）；发版提交 `chore(release): 0.9.30`，细节见 `git show v0.9.30`。

## 0.9.31 (2026-12-15)

- 补记：`src/collect/watcher.js` 的切片段（BDD 镜像 `bdd/collect/watcher.feature`）；发版提交 `chore(release): 0.9.31`，细节见 `git show v0.9.31`。

## 0.9.32 (2026-12-15)

- 补记：`src/config.js` 的切片段（BDD 镜像 `bdd/config.feature`）；发版提交 `chore(release): 0.9.32`，细节见 `git show v0.9.32`。

## 0.9.33 (2026-12-15)

- 补记：`src/index.js` 的切片段（BDD 镜像 `bdd/index.feature`）；发版提交 `chore(release): 0.9.33`，细节见 `git show v0.9.33`。

## 0.9.34 (2026-12-15)

- 补记：`src/market/adapter.js` 的切片段（BDD 镜像 `bdd/market/adapter.feature`）；发版提交 `chore(release): 0.9.34`，细节见 `git show v0.9.34`。

## 0.9.35 (2026-12-15)

- 补记：`src/market/catalog-cache.js` 的切片段（BDD 镜像 `bdd/market/catalog-cache.feature`）；发版提交 `chore(release): 0.9.35`，细节见 `git show v0.9.35`。

## 0.9.36 (2026-12-15)

- 补记：`src/market/catalog.js` 的切片段（BDD 镜像 `bdd/market/catalog.feature`）；发版提交 `chore(release): 0.9.36`，细节见 `git show v0.9.36`。

## 0.9.37 (2026-12-15)

- 补记：`src/market/defaults.js` 的切片段（BDD 镜像 `bdd/market/defaults.feature`）；发版提交 `chore(release): 0.9.37`，细节见 `git show v0.9.37`。

## 0.9.38 (2026-12-15)

- 补记：`src/market/fetch.js` 的切片段（BDD 镜像 `bdd/market/fetch.feature`）；发版提交 `chore(release): 0.9.38`，细节见 `git show v0.9.38`。

## 0.9.39 (2026-12-15)

- 补记：`src/market/install.js` 的切片段（BDD 镜像 `bdd/market/install.feature`）；发版提交 `chore(release): 0.9.39`，细节见 `git show v0.9.39`。

## 0.9.40 (2026-12-15)

- 补记：`src/market/installs.js` 的切片段（BDD 镜像 `bdd/market/installs.feature`）；发版提交 `chore(release): 0.9.40`，细节见 `git show v0.9.40`。

## 0.9.41 (2026-12-15)

- 补记：`src/market/jobs.js` 的切片段（BDD 镜像 `bdd/market/jobs.feature`）；发版提交 `chore(release): 0.9.41`，细节见 `git show v0.9.41`。

## 0.9.42 (2026-12-15)

- 补记：`src/market/preview-skill-install.js` 的切片段（BDD 镜像 `bdd/market/preview-skill-install.feature`）；发版提交 `chore(release): 0.9.42`，细节见 `git show v0.9.42`。

## 0.9.43 (2026-12-15)

- 补记：`src/market/source.js` 的切片段（BDD 镜像 `bdd/market/source.feature`）；发版提交 `chore(release): 0.9.43`，细节见 `git show v0.9.43`。

## 0.9.44 (2026-12-15)

- 补记：`src/market/store.js` 的切片段（BDD 镜像 `bdd/market/store.feature`）；发版提交 `chore(release): 0.9.44`，细节见 `git show v0.9.44`。

## 0.9.45 (2026-12-15)

- 补记：`src/market/zip.js` 的切片段（BDD 镜像 `bdd/market/zip.feature`）；发版提交 `chore(release): 0.9.45`，细节见 `git show v0.9.45`。

## 0.9.46 (2026-12-15)

- 补记：`src/provider/candidates.js` 的切片段（BDD 镜像 `bdd/provider/candidates.feature`）；发版提交 `chore(release): 0.9.46`，细节见 `git show v0.9.46`。

## 0.9.47 (2026-12-15)

- 补记：`src/provider/lifecycle.js` 的切片段（BDD 镜像 `bdd/provider/lifecycle.feature`）；发版提交 `chore(release): 0.9.47`，细节见 `git show v0.9.47`。

## 0.9.48 (2026-12-15)

- 补记：`src/routes/diag.js` 的切片段（BDD 镜像 `bdd/routes/diag.feature`）；发版提交 `chore(release): 0.9.48`，细节见 `git show v0.9.48`。

## 0.9.49 (2026-12-15)

- 补记：`src/routes/drop.js` 的切片段（BDD 镜像 `bdd/routes/drop.feature`）；发版提交 `chore(release): 0.9.49`，细节见 `git show v0.9.49`。

## 0.9.50 (2026-12-15)

- 补记：`src/routes/guard.js` 的切片段（BDD 镜像 `bdd/routes/guard.feature`）；发版提交 `chore(release): 0.9.50`，细节见 `git show v0.9.50`。

## 0.9.51 (2026-12-15)

- 补记：`src/routes/index.js` 的切片段（BDD 镜像 `bdd/routes/index.feature`）；发版提交 `chore(release): 0.9.51`，细节见 `git show v0.9.51`。

## 0.9.52 (2026-12-15)

- 补记：`src/routes/market.js` 的切片段（BDD 镜像 `bdd/routes/market.feature`）；发版提交 `chore(release): 0.9.52`，细节见 `git show v0.9.52`。

## 0.9.53 (2026-12-15)

- 补记：`src/routes/safe-path.js` 的切片段（BDD 镜像 `bdd/routes/safe-path.feature`）；发版提交 `chore(release): 0.9.53`，细节见 `git show v0.9.53`。

## 0.9.54 (2026-12-15)

- 补记：`src/routes/store.js` 的切片段（BDD 镜像 `bdd/routes/store.feature`）；发版提交 `chore(release): 0.9.54`，细节见 `git show v0.9.54`。

## 0.9.55 (2026-12-15)

- 补记：`src/routes/vault.js` 的切片段（BDD 镜像 `bdd/routes/vault.feature`）；发版提交 `chore(release): 0.9.55`，细节见 `git show v0.9.55`。

## 0.9.56 (2026-12-15)

- 补记：`src/settings.js` 的切片段（BDD 镜像 `bdd/settings.feature`）；发版提交 `chore(release): 0.9.56`，细节见 `git show v0.9.56`。

## 0.9.57 (2026-12-15)

- 补记：`src/vault/migrate.js` 的切片段（BDD 镜像 `bdd/vault/migrate.feature`）；发版提交 `chore(release): 0.9.57`，细节见 `git show v0.9.57`。

## 0.9.58 (2026-12-15)

- 补记：`src/vault/ssot-link.js` 的切片段（BDD 镜像 `bdd/vault/ssot-link.feature`）；发版提交 `chore(release): 0.9.58`，细节见 `git show v0.9.58`。
