# dsh-skill-harbor（技能港湾）

[![npm](https://img.shields.io/npm/v/dsh-skill-harbor)](https://www.npmjs.com/package/dsh-skill-harbor)

DSH 技能管理面板插件：**技能发现 / 遮蔽判定 / 审计 / 拖入安装 / 市场目录**。

> 当前预发版本见 [CHANGELOG](CHANGELOG.md) 顶部（0.9.0 正式版已发，latest 指针在它身上）：证据层、管理面、预算/审计、禁用语义（`.disabled/` 隔离）、拖入地址安装（link/copy）、统筹 Vault 收编均已落；市场线已可**预览 / 安装 / 检查更新 / 按台账卸载**（两段式 preview→apply，远程安装带进度与取消）。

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
| `0.9.70-rc.x` | 0.9.0 之后的余量：设置卡图标与浅色衬底（令牌层对齐宿主真实名）+ 影子开关 / copy 漂移 / 影响对照 / 备份导出（vault Phase 3–4）+ 第三方公开目录（可整版跳过） | 规划 |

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
