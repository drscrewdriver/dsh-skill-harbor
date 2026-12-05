# Spec: skill-harbor 市场线（长期规划 / 并入同一插件）

> 状态：**规划稿**（codeplan Phase 2 产物）· 2026-12-04 · 版本节点已于 2026-12-06 实机核对后改线，
> 逐版 tag / GitHub Release / npm publish 见同目录 **`version-ladder.md`**（本文件的 §版本节点只是摘要）。
> 前置：`plans/skill-harbor-drop-address-link-copy/spec.md` 的 §3.2b 禁用语义**已随 0.7.0 落地**
> （入口 move 进 `<root>/.disabled/`），原「必须先落 0.7.0-rc.0」阻塞项已解除。
> 现状：`src/market/{source,store,fetch,zip,install}.js`（620 行）+ `/market/{sources,add-source,check,sync}` 已存在，
> 缺的是**目录（catalog）与安装台账（installs）**，不是从零起。

## 需求

1. **浏览**：把已添加的 GitHub 源 + 可选的公开技能目录，聚合成一张可搜索的目录；离线可看（缓存）。
2. **预览**：点条目出「名称合规 / 审计四步 / 目标根 / 遮蔽预告 / 体积 / 将写哪些文件」，与 drop 的 preview 同形。
3. **安装**：复用现有 `zip.js → install.js` 管线；市场条目默认 **copy**（快照），可显式选 link。
4. **台账**：每次安装写 `installs.json`（sourceId + commitSha + skillFingerprint + targetRoot + mode），支撑「检查更新 / 卸载 / 回退」。
5. **更新**：只读 `ref → sha` 映射 + fingerprint 比对，**不自动改盘**；逐条确认。
6. **不做**（YAGNI）：发布/上传、账号/评分/付费、自动升级。

## 技术方案

### 模块

| 文件 | 状态 | 职责 |
|---|---|---|
| `src/market/source.js` | 已有 | 源模型：`ref` 可读 + `commitSha` 钉死，id = hash（篡改即拒载） |
| `src/market/store.js` | 已有 | `sources.json` 原子写 + 逐条校验 |
| `src/market/fetch.js` | 已有 | GitHub 归档抓取（host 白名单 / 20s / 8MB） |
| `src/market/zip.js` | 已有 | 解包与逃逸防护 |
| `src/market/install.js` | 已有 | 落盘 |
| **`src/market/catalog.js`** | 新增 | 多源聚合 + 归一化 + 去重，产出 `CatalogEntry[]` |
| **`src/market/catalog-cache.js`** | 新增 | 每源一份 `market/catalog-<sourceId>.json`，24h TTL + 手动刷新 |
| **`src/market/installs.js`** | 新增 | 台账：状态机 `installed/updated/disabled/failed` + 指纹 |
| **`src/routes/market.js`** | 新增 | 目录/条目/预览/安装/更新/卸载六个 handler |
| `src/routes/index.js` | 改 | 挂载 `registerMarketRoutes()`；`/market/*` 现有四个 handler 迁入 |

### 接口（相对路径，均为插件前缀内）

```
GET  /market/catalog?q=&source=&refresh=0|1     # 聚合目录（缓存命中直接返回 cacheAge）
GET  /market/item?sourceId=&name=               # 单条目详情（SKILL.md 正文 + 审计）
POST /market/install-preview {sourceId,name,mode}   # 只解析+审计+放置判定，不落盘
POST /market/install-apply   {previewToken}         # 用户确认后落盘（token 防 TOCTOU 换内容）
GET  /market/jobs/<jobId>                       # 长任务进度（远程/大仓才创建）
POST /market/jobs/<jobId>/cancel
GET  /market/installs                           # 台账
POST /market/update-check {sourceId?}           # 只读比对
POST /market/uninstall {name,targetRoot}        # 复用 /delete 语义（copy 走删目录，link 走 removeLink）
```

`CatalogEntry` 字段（前端只依赖这个形状）：

```jsonc
{
  "sourceId": "ab12…", "sourceLabel": "owner/repo",
  "name": "kebab-name", "displayName": "原文名",
  "description": "…", "commitSha": "…", "ref": "main",
  "pathInRepo": "skills/foo", "files": 7, "bytes": 18342,
  "auditVerdict": "pass|warn|fail", "sha256": "…",
  "installed": null | { "mode": "copy|link", "targetRoot": "user-dsh", "at": 0, "stale": false }
}
```

### 决策记录

| 选项 | 选择 | 理由（见 findings） |
|---|---|---|
| 独立插件 vs 并入 harbor | **并入** | 复用 roots/遮蔽/审计/放置/禁用 tombstone；独立要重写 60% |
| 公开目录（SkillHub/ClawHub/ModelScope） | **只读索引 + 只取 SKILL.md bundle**，默认关闭 | 第三方目录无统一契约，且要新增 host allowlist；先做 GitHub 源闭环 |
| 市场条目默认模式 | **copy** | 条目是 commitSha 快照；link 到上游目录会跟随变动，破坏「钉 sha」语义 |
| 更新策略 | **只提示，逐条确认** | `MichengAI#51` 式「安装流程顺手改启用态」是权限扩张；更新同样不得自动 |
| 长任务 | 仅 `copy` + 远程下载走 job | 本地 link 毫秒级，同步即可（drop spec 的 P0.5 改判同源） |

## 约束

1. **宿主口径**：相对路径注册；写方法要 `x-dsh-skill-harbor` 头；不碰 `/api` 共享 interceptor。
2. **名称**：preview 即用宿主正则 `^[a-z0-9]+(?:-[a-z0-9]+)*$`；不合规 → slug 化并保留 displayName，或 422（用户可选）。
3. **审计**：市场条目与 drop 走同一套 `auditSkillText` 四步；`verdict=fail` 不给安装按钮。
4. **供应链**：只解 `SKILL.md` + 相对资源文件；不执行仓库脚本；`zip.js` 逃逸与体积上限沿用；`sha256` 随条目返回，安装后写进台账。
5. **台账可重建**：`installs.json` 损坏 → 用 snapshot 的 `skillFingerprint` 反查现有技能，标记 `orphan` 不阻断列表。
6. **命名冲突**：市场安装与 drop 同口径 —— 409 + 遮蔽预告，不提供「静默替换」。
7. **禁用联动**：安装完成后**不写任何 enabled/disabled 记录**（`MichengAI#43/#51`）；禁用只走 §3.2b。

## 版本节点（2026-12-06 改线：0.8.0 minor 已被 vault-unified 线占号，市场线整线后置为 0.9.0）

> 每版**各自**走一遍 tag + GitHub Release + npm publish（11 节点 pass 见 `version-ladder.md` §3），
> 不合并、不事后补号。

| 版本 | 内容 | npm / Release |
|---|---|---|
| （前置 R-1） | 补推 `v0.8.0-rc.0` / `v0.8.0-rc.1`（vault 线已 tag 未推），顺带补 `v0.7.0` Release | `rc` tag ×2 + `--prerelease` ×2 |
| `0.9.0-rc.0` | `adapter.js` + `catalog.js` + 缓存 + `/market/catalog`、`/market/item` + 面板市场 tab（只读浏览） | `--tag rc` + Pre-release |
| `0.9.0-rc.1` | `preview-skill-install.js` + preview/apply + 台账 + `installs` 面板区 | `--tag rc` + Pre-release |
| `0.9.0-rc.2` | update-check + uninstall + job/取消 | `--tag rc` + Pre-release |
| `0.9.0-rc.3` | 公开目录源（可选开关；无真实需求则整版跳过不占号） | `--tag rc` + Pre-release |
| `0.9.0` | 晋级 | `--tag latest` + Release 设 Latest 徽标 |
