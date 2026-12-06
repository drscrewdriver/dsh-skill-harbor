# 演进版本路线（version-ladder）：skill-harbor 市场线 · 0.9.0 线

> 配套：本目录 `spec.md`（方案）· `findings.md`（为什么）· `checklist.md`（验收）· `tasks.md`（分解）
> 本文件做一件事：把 spec 的版本表拆到**逐 rc 可独立发版**，并给每个 rc / 正式版**实例化它自己的
> tag + GitHub Release + npm publish**（一次动作都不合并、不事后补）。
> 落稿：2026-12-06 · 基线值来自实机取证（非 spec 纸面），见 §0。

---

## 0. 真实基线快照（2026-12-06 实机核对）

| 项 | spec 纸面 | **实机核对值** | 判定 |
|---|---|---|---|
| 版本线归属 | 市场 = `0.8.0-rc.1..4` | `0.8.0` 线已归 **vault-unified**（`tasks.md` 排到 rc.2 影子开关 / rc.3 面板 / 0.8.0 稳定） | 市场线**改用 `0.9.0`**，见 §1 说明 |
| 本地 HEAD | — | `main` @ `98d4bc6` = **0.8.0-rc.1**（双清单同号） | 起点在 vault rc.1 之上 |
| 本地 tag | — | `v0.8.0-rc.0`（e947010）/ `v0.8.0-rc.1`（98d4bc6）均**已打未推** | 缺口 A |
| `origin` tag | — | `git ls-remote` 最新只到 `v0.7.0-rc.4`；`origin/main` = `a59df0a`（0.7.0） | 缺口 A 同源 |
| npm | — | `latest=0.7.0`、`rc=0.6.1-rc.9`、`next=0.6.0`（registry.npmjs.org 直查） | 0.8.0 线**未发布** |
| GitHub Release | — | 列表最新 `v0.6.1-rc.9`，**Latest 徽标在 v0.6.0**；0.7.0 线 6 个 tag 无 Release | 缺口 B |
| 已有 market 模块 | 620 行 | `source/store/fetch/zip/install` 五件俱在；无 `catalog*/installs*`，无 `routes/market.js` | 与 spec 一致 |
| 前置 task_0.1（真禁用） | 必须先落 | **已落**（0.7.0-rc.0 `quarantine.js` + `.disabled/`，随 0.7.0 发布） | 不再是阻塞项 |
| 前置 task_0.2（抽公共内核） | 必须先落 | **未做**——`audit → decidePlacement → 目标根` 仍内联在 `routes/drop.js:362-389` 与 `routes/index.js:650-670` | 落进 0.9.0-rc.1（与 preview 同版才有对照测试） |
| 发布流水线 | — | `release.yml` 监听 `tags: v*`：① 版本对齐 → ④.5 `-rc` → `DIST_TAG=rc`/`PRERELEASE=true` → ⑥ `npm publish --tag $DIST_TAG` → ⑦ 线标签同步（仅正式版）→ ⑧ `gh release create [--prerelease]` + 正式版 `gh release edit --latest` | **推 tag 即串齐三件套**，无需手工 publish |
| 测试基线 | — | 23 个测试文件 / **262 pass**（0.8.0-rc.1 CHANGELOG 实跑值） | 每版以「不倒退」为闸 |

> **红线**：市场线不得在 vault 线未推 tag 的情况下先 publish —— 否则 `0.9.0-rc.0` 的 npm 产物里
> 会夹带从未对外发布的 vault rc.0/rc.1 改动，破坏「每个版本可独立回滚」。→ 先做 §2 的 R-1 补发。

---

## 1. rc 阶梯总表（每版一行 = 一次独立 tag + Release + publish）

**为什么是 0.9.0 而不是 spec 写的 0.8.0-rc.x**：0.8.0 minor 已被「统筹技能库」线占号并排到 rc.3；
两条线共用一个 minor 会让 `v0.8.0-rc.2` 到底属于哪条线无法判定，也无法逐版回滚。市场线整线后置一格。

| 版本 | 一句话交付 | 用户可见 | 覆盖 checklist | 依赖 | 独立发版判据 | tag / Release / npm |
|---|---|---|---|---|---|---|
| **R-1**（补发，非本版） | 推 `v0.8.0-rc.0` + `v0.8.0-rc.1`，把 vault 线两个已 tag 未推的版本补齐 npm/Release | 否 | — | — | 已 commit+tag+check-release ①–⑤ | `v0.8.0-rc.0`、`v0.8.0-rc.1` → npm `rc` tag → GitHub `--prerelease` ×2（见 §3） |
| **0.9.0-rc.0** | **目录只读浏览**：`market/adapter.js`（适配器注册表）+ `github-repo` 适配器（manifest 优先 / tree 回落）+ `catalog.js`（归一·去重·`nameValid`·`sha256`·`auditVerdict`）+ `catalog-cache.js`（24h TTL·`cacheAge`）+ `GET /market/catalog`、`GET /market/item` + 面板「市场」tab 骨架（搜索/来源筛选/缓存年龄） | **是**（能搜能看，不能装） | 目录与条目（rc.1 组全部 5 条）· 通用（相对路径 / CSRF / 10 语前 4 键） | R-1 | `check-release` ①–⑤ + catalog/cache 单测 + bundle 内联契约 | `v0.9.0-rc.0` → npm `--tag rc` → `gh release create --prerelease` |
| **0.9.0-rc.1** | **preview/apply + 台账**：抽 `src/market/preview-skill-install.js`（drop 与市场共用单一入口，task_0.2）+ `installs.js`（原子写·逐条校验·`orphan` 反查·`files[]` 清单）+ `POST /market/install-preview`（`previewToken`，零写盘）+ `POST /market/install-apply`（token/sha256/名/审计/放置五复验）+ 面板安装预览卡与自绘二次确认 | **是**（能从市场装一条） | 预览/安装（rc.2 组全部 7 条）· 10 语 `marketInstall/marketPreview` | rc.0 | 断言 preview 目标根与 `installs.json` mtime 不变；apply 后 `disabled.json` 未变 | `v0.9.0-rc.1` → npm `--tag rc` → `--prerelease` |
| **0.9.0-rc.2** | **更新 / 卸载 / 长任务**：`POST /market/update-check`（只读 `ref→sha` + fingerprint，批量）+ `POST /market/uninstall`（copy 按 `files[]` 逐条删 / link 走 `removeLink`）+ job 表 `GET /market/jobs/<id>`、`POST …/cancel`（仅 copy+远程）+ 三处写后 `invalidate()` | **是**（已装徽章 / 可更新 / 卸载） | 更新·卸载·禁用联动（rc.3 组全部 5 条）· Should（100 条 <300ms、8MB 取消回收） | rc.1 | update-check 跑完三文件 mtime 不变；link 卸载后目标 `SKILL.md` 仍可读 | `v0.9.0-rc.2` → npm `--tag rc` → `--prerelease` |
| **0.9.0-rc.3** | **界面文案修正（GUI 取证发现）**：卸载上膛态 `marketConfirmYes`→新键 `marketUninstallYes`（10 语）+ 已装区行首同名去重；**无功能面改动** | 是 | 仅 rc.4 组 | rc.2 | 面板断言改指新键 + 无头 web 格上膛态读「确认卸载」 | `v0.9.0-rc.3` / Pre-release / npm `rc` |
| **0.9.0-rc.4**（**可选**） | **第三方目录适配器**：`market/registry.js`（SkillHub/ClawHub/ModelScope，缺字段即丢）+ `marketExtraHosts` 配置（默认空 → 403） | 否（默认关闭） | 仅 rc.4 组 | rc.2 | mock 三目录响应 + 未配置 host 403 | `v0.9.0-rc.3` → npm `--tag rc` → `--prerelease` |
| **0.9.0-rc.5** | **内置市场源 + 首屏可用性**：`market/defaults.js`（5 个内置源，全钉 40 位 sha，仅在 `sources.json` 不存在时种一次）+ catalog 首屏最多扫 2 个未缓存源（其余 `deferred` 可见）+ 源内 4 路并发抓取 + 面板下拉先由 `/market/sources` 填、选源即重拉 + catalog 超时分级（30s / 120s） | **是**（首启即有内容，市场不再永久「加载中」） | 仅 rc.5 组 | rc.4 | 内置表逐条过 `loadSource` 自检 + 种源一次性 + 首屏预算 3 例 + 并发/串行逐字节对拍 | 计划未列本版（真机报障插队）；第三方目录适配器后置 |
| **0.9.0-rc.6** | **拖入区可见性与目标根清单**：样式补 `[hidden] … !important`（作者样式的 `display:flex` 压过 UA 规则，控件在没预览时恒可见）+ `/list` 增返 `roots` 清单并由面板递给拖入区（`setRoots` 此前是死 API）+ 无预览时「应用」显式禁用 | **是**（下拉不再空、按钮不再假面） | 仅 rc.6 组 | rc.5 | `tests/dropzone-ui.test.mjs` 6 例 + `integration-http` roots 断言；五条修复逐条掐掉即变红 | 真机 desktop 截图报障；Vault 收编面板入口记为 task_3.12 |
| **0.9.0** | 晋级：**只改双清单版本 + CHANGELOG 措辞**，rebuild，`lib/` 与末个 rc 归一后逐字节一致 | **是**（latest 指针） | 全量回归 | 末个 rc | `check-release --promotion-of v0.9.0-rc.X` ⑤ 过 | `v0.9.0` → npm `--tag latest` → Release **不带** `--prerelease` + `gh release edit --latest` |

**rc 数是上限提案，不是配额**：某增量无法独立自证价值就合并，**严禁事后补假 tag**（CHANGELOG 已记 0.4.0–0.5.3 全 deprecate 的代价）。

---

## 2. 逐版范围（scope → 触碰文件 → 冻结点 → 红判据回退）

### R-1 · 补发 0.8.0 线两个 tag（前置，不含新代码）

- **动作**：`git push origin main`（含 e947010、98d4bc6）→ `git push origin v0.8.0-rc.0 v0.8.0-rc.1`
- **串起的三件套**：release.yml 对每个 tag 各跑一次 → npm 出现 `0.8.0-rc.0`/`0.8.0-rc.1`（`rc` dist-tag 终值 = `0.8.0-rc.1`）+ GitHub 两条 Pre-release
- **顺带补历史 Release**（缺口 B，非阻塞）：`gh release create v0.7.0 --target a59df0a`（正式版，补完再 `gh release edit v0.7.0 --latest`）—— 0.7.0 是 npm `latest`，Latest 徽标回到它是**修正**而非回移
- **判据**：`npm view dsh-skill-harbor@0.8.0-rc.1 version` 命中 + `gh release list` 出现两条
- **注意**：轻量 tag 不会被 `--follow-tags` 带上，必须显式推（RELEASE-PLAN §6 坑1）

### 0.9.0-rc.0 · 目录只读浏览（spec Phase 1 / tasks 1.1–1.5）

- **新增**：`src/market/adapter.js`（`MarketAdapter { id, list(source, deps), resolve(source, name, deps) }` + 注册表，内置 `github-repo`）、`src/market/catalog.js`（`normalizeEntries` + `aggregateCatalog`）、`src/market/catalog-cache.js`（`market/catalog-<sourceId>.json`）、`src/routes/market.js`（`catalog` + `item` handler）
- **改动**：`src/routes/index.js`（挂 `createMarketHandlers`，现有 4 个 `/market/*` 保持原样不动，避免 rc.0 掺入行为变更）、`src/client/market.js`（新，无顶层 import）、`src/client/panel.js`（新增 `['market', t.tabMarket]` tab）、`src/client/api.js`（`marketCatalog/marketItem`）、`src/client/locales.js`（10 语 × `tabMarket/marketSearch/marketSource/marketCacheAge/marketEmpty/marketNameInvalid`）
- **manifest 优先**：仓库根 `.dsh/skills.json` → 无则 `GET /repos/{o}/{r}/git/trees/{sha}?recursive=1` 扫 `SKILL.md`；抓取全走 `fetch.js` 的 host 白名单，**不新增 host**
- **冻结点**：`CatalogEntry` 字段形状（spec §接口）一旦进 rc.0 即只读区，rc.1 的 preview 直接消费不改形
- **测试**：`tests/market-catalog.test.mjs`（单技能/多技能/无 SKILL.md/非法名/两源同名取较新 sha）、`tests/market-cache.test.mjs`（伪造 mtime 过期 → 重拉；命中 → fetch 调用 0）、`tests/market-routes.test.mjs`（非法 `sourceId` 404 有 reason、缺 CSRF 头 403）
- **红判据**：cache 命中仍发网络请求 = 不放行；条目名不合规却在 catalog 里没标 `nameValid:false` = 不放行（`2026heshao/dsh-armory#22` 伪装的假成功）

### 0.9.0-rc.1 · preview / apply / 台账（spec Phase 2 / tasks 0.2 + 2.1–2.5）

- **新增**：`src/market/preview-skill-install.js`（`previewSkillInstall({ skills, roots, observations, targetSource }) → { skills, placement, warnings }`，**纯判定不写盘**）、`src/market/installs.js`
- **重构**：`src/routes/drop.js` 与 `src/routes/index.js` 的 `/import` 改调 `previewSkillInstall()` —— drop 与 market 各一个单测断言**同形返回**，杜绝两套放置口径分叉
- **新增路由**：`POST /market/install-preview`（返回 `previewToken` = `sha256(content)+sourceId`）、`POST /market/install-apply`、`GET /market/installs`
- **面板**：安装预览卡（名称合规/审计四步/目标根/遮蔽预告/体积/将写文件）+ 自绘确认（**不用 `window.confirm`**，端侧 WebView 不弹）
- **不变式**：安装成功**不写任何 enabled/disabled 记录**（`MichengAI#51` 权限扩张教训）
- **红判据**：preview 期间目标根或 `installs.json` mtime 变化 = 立即回退；token 过期/内容变未返回 409 `preview-stale` = 不放行

### 0.9.0-rc.2 · update-check / uninstall / job（spec Phase 3 / tasks 3.1–3.4）

- **新增**：`POST /market/update-check`（只读）、`POST /market/uninstall`（copy 按台账 `files[]` 逐条删，缺清单回落删目录；link 走 `removeLink`，目标零写入）、模块级 job 表 + `GET /market/jobs/<id>` / `POST /market/jobs/<id>/cancel`
- **联动**：卸载/更新/取消后 `invalidate()`；禁用态复用 rc.0 的 `.disabled/` 四键拦截（`name-disabled` 409）
- **红判据**：update-check 跑完 `sources.json`/技能目录/`installs.json` 任一 mtime 变化 = 破「只读」；取消后临时目录或台账残留 = 不放行

### 0.9.0-rc.3 · GUI 取证发现的界面文案修正（tasks 3.6）
- `src/client/market.js` `renderInstalls`：上膛态文案换键；`locales.js` 10 语补 `marketUninstallYes`
- 已装区行首 `displayName === name` 时去重
- 判据：无头 web 格重跑 `.tempscript/gui-rc3-arm.json`，上膛态必须读「确认卸载」；行首名字只出现一次
- 本版**不动任何后端/路由/数据面**，`check-release` 与 V1–V6 照走

### 0.9.0-rc.4（可选）· 第三方目录（spec Phase 4 / tasks 4.1–4.2）

- `src/market/registry.js` 适配器 + `marketExtraHosts`（默认空数组 → 非白名单 host 一律 403 带 reason）；**若 rc.2 收口时没有真实目录需求，整版跳过，不占号**


### 0.9.0-rc.5 · 内置源 + 首屏可用性（tasks 3.9）

- scope：`src/market/defaults.js`（内置表，唯一新增文件）+ `market/source.js`（`builtin` 透传）+ `market/catalog.js`（源内并发）+ `routes/index.js`（挂载点试种）+ `routes/market.js`（首屏预算 + `deferred`）+ client 三件（下拉先填 / 选源重拉 / 超时分级）+ 10 语 2 键。
- 冻结点：`sources.json` 的**权威地位不变** —— 内置只在文件不存在时种一次，不引入「虚拟源层」与两层合并；`FIRST_SCREEN_SOURCES=2`、`resolveConcurrency=4` 为常量（本版不做配置项）。
- 红判据回退：内置表任一条 sha 被改坏 → `loadSource` id 不自洽，读盘即丢并回报 `id-mismatch`（不是静默少一个源）；首屏预算若把用户刚加的源挤掉 → `sourceRank` 恒把自配源排前，测试钉住。
- 明确不做：「内置源开关」（volatile 假面，理由见 findings §10 追加四）、GitHub token、catalog in-flight 去重（→ task_3.10）。


### 0.9.0-rc.6 · 拖入区可见性与根清单（tasks 3.11）

- scope：`src/client/panel.js`（样式串 + `state.roots` + `setRoots` 接线）+ `src/client/dropzone.js`（初始禁用、`setRoots` 守卫）+ `src/routes/index.js`（`/list` 增 `roots` 字段）。数据面、安装面零改动。
- 冻结点：`/list` 的 `roots` 只回 `{source, path, rank, writable}`，不回绝对 allowlist（写路由仍只认服务端 `snapshot.allowlist`）。
- 红判据回退：若某服务端不返回 roots → `setRoots` 空数组直接返回，已填的下拉不被洗掉（测试钉住）。
- 记账未做：Vault 收编面板入口（task_3.12）、面板加源入口（task_3.7）。

### 0.9.0 · 晋级（tasks 4.3）

- 双清单 `0.9.0-rc.X` → `0.9.0` + CHANGELOG 去「预发」→ rebuild → `--promotion-of` 逐字节比对 → tag → `latest`

---

## 3. 逐版发布 pass（tag / GitHub Release / npm publish 三件套实例化）

> 真源节点序在 `docs/RELEASE.md` §2 + `.github/workflows/release.yml`。`<V>` 替换为具体版本号。
> 本仓走 **tag 触发 CI** 路线：节点 5–8 由 release.yml 自动串起来，本地只做 1–4 + 终态核对。

| # | 节点 | 命令 | 通过判据 |
|---|---|---|---|
| 1 | 双清单同号 | `package.json` + `dsh.plugin.json` 同改 `<V>` | V1 一致 |
| 2 | CHANGELOG 段 | 新增 `## <V> — <date> · …（预发）` | 段落存在且 ≥80 字符（CI ⑧ 正文来源） |
| 3 | 本地全闸 | `npm run build && npm test && node scripts/check-release.mjs --version <V>` | 测试 ≥262 全绿；check-release exit 0（含 ⑤ lib 已入库） |
| 4 | 提交 | `git add <仅相关路径> && git commit -m "feat(market): <V> — …"` | `git show --stat` 无夹带（不含 `dist/`、`.tempscript/`） |
| 5 | **本版 tag** | `git tag v<V> -m "dsh-skill-harbor <V>"`（annotated） | `git tag --points-at HEAD` == `v<V>` |
| 6 | push 主 + tag | `git push origin main`；`git push origin v<V>`（**逐个 tag 显式推**） | `git ls-remote --tags origin` 出现 `refs/tags/v<V>`（PowerShell 下以引用更新行为准，不看 exit code） |
| 7 | CI 发布 | `gh run list --workflow=release.yml --limit 1` → `gh run watch <id>` | run 成功；npm `PUT 202` 后按 8–12min 窗口复核 |
| 8 | **npm 终态** | `npm view dsh-skill-harbor@<V> version dist.shasum --registry=https://registry.npmjs.org`；`npm view dsh-skill-harbor dist-tags --registry=…` | 版本端点 200；rc → `rc=<V>` 且 **`latest` 不动**；正式版 → `latest=<V>` |
| 9 | **GitHub Release 终态** | `gh release view v<V> --repo drscrewdriver/dsh-skill-harbor` | Release 存在；rc → 状态 `Pre-release`；正式版 → 带 `Latest` 徽标；正文非空壳 |
| 10 | 产物一致性 | `npm pack` 解包比对 or `verify-package.mjs` V6a/V6b | tgz 内 `lib` 与本地 `lib` 逐字节一致；`lib` 不落后 `src` |
| 11 | 下一版 | 回到节点 1（下个 rc）；末 rc 后进 §3b | — |

### 3b. 正式版 0.9.0 的额外节点

| # | 节点 | 命令 | 判据 |
|---|---|---|---|
| P1 | 只改版本 | 双清单 + CHANGELOG 去「预发」 | `git show --stat` **无 `src/` 改动** |
| P2 | 晋级闸 | `node scripts/check-release.mjs --version 0.9.0 --promotion-of v0.9.0-rc.X` | exit 0（⑤ lib 归一后逐字节一致） |
| P3 | tag+push | `git tag v0.9.0 && git push origin main && git push origin v0.9.0` | CI 走 `DIST_TAG=latest` 分支 |
| P4 | 三件套终态 | `npm view … dist-tags` + `gh release view v0.9.0` | `latest=0.9.0`；Release 非 prerelease 且 `--latest` 已设 |
| P5 | dist-tag 卫生 | `npm dist-tag add dsh-skill-harbor@0.9.0-rc.X rc`（若 CI 未把 rc 指到末个 rc） | `rc` 指向末个 rc；`next` 不指旧坏版（本账号 `dist-tag rm` 403，用 `add` 覆盖） |
| P6 | 装机（可选） | desktop profile 钉版 → `pnpm install --registry=https://registry.npmjs.org` | **须用户先退出 DSH 桌面端**；三处 integrity 一致 |

---

## 4. 每版必查的发布纪律（V1–V6）

- **V1 双清单同号**：`package.json.version == dsh.plugin.json.version`，**逐版单列**，禁止跨 rc 复用旧号
- **V2/V4 tag 纪律**：版本号含 `-` → `publishConfig.tag` / `--tag` 不得 `latest`（release.yml ④.5 已自动判定，但节点 8 仍要回读 `dist-tags` 实证）
- **V3 peer 背书**：`@deepseek-ai/dsh-client-*` peers 保持 npm 官方 registry，新 rc 不改 range
- **V5 未重复发布**：发布前 `npm view dsh-skill-harbor versions --registry=…` 确认目标号未占
- **V6a/V6b**：先 `npm run build` 再 pack（`prepack` 已串 build）；tgz 内 `lib` 与本地逐字节一致
- **registry 钉死**：所有 view/publish 显式 `--registry https://registry.npmjs.org`（用户级 `~/.npmrc` 默认走 npmmirror 镜像，裸查会得陈旧值）
- **同 tag 批次串行发布**（rc.0 批次实测踩坑，见 §7b）：凡共享同一 dist-tag 的多个 publish **不得并发跑**，一条 run 终态确认后再推下一条 tag；批次结束以 `npm view dist-tags` 复核为终点，CI 全绿不等于 tag 指对
- **CDN/传播延迟属常态**：publish 返回 `PUT 202` 后 8–12min 版本端点才可见 —— 常规等待 + 复核，不作异常汇报；只有伴随明确失败信号（一直不出现 / shasum 不符）才展开诊断

---

## 5. 不可逆动作（跑到即停下请用户确认，不静默做）

1. **`git push origin` 带 tag**（节点 6/P3）：推出去即对外可见，rc 序列一旦推出不回收；且会**自动触发 npm publish + Release**（release.yml 由 tag 驱动，无需人工 publish，也就没有第二次反悔机会）。
2. **R-1 的补发**（推 `v0.8.0-rc.0/rc.1` + 补 `v0.7.0` Release 并 `--latest`）：把历史缺口一次性对外化，需用户点头。
3. **desktop profile pin + `pnpm install`**（P6）：桌面端运行期独占 profile 目录，必须用户先手动退出。
4. **真机 GUI 验证**（面板市场区 / 安装落盘 / 禁用联动）：需真人在真实 DSH 桌面端交互。

> 代码改动、单测、`npm run build`、`npm test`、`check-release`、`gh run watch`、本地 `npm pack` 核对 —— 这些**可逆**动作我直接跑。

---

## 6. 明确不做 / 防蔓延

- 出向发布（把本地技能上架/上传）→ 不做（spec 需求 6）
- 账号 / 评分 / 付费 / 自动升级 → 不做
- 第三方目录默认关闭，allowlist 为空（rc.3 可整版跳过）
- 雷达（`config.json` 的 `dsh-skill-harbor` 组）只读引用，不在本线改动

---

## 7. 实际执行记录（随版回填，空即未做）

| 版本 | commit | tag 推送 | npm | GitHub Release | 测试 | 备注 |
|---|---|---|---|---|---|---|
| R-1（0.8.0-rc.0/rc.1 补发） | `e947010` / `98d4bc6` | ✅ 已推 | ✅ 0.8.0-rc.0 / 0.8.0-rc.1 均上架（npmjs 实测） | ✅ 两条 Pre-release；另手工补 `v0.7.0` Release 并 `--latest`（徽标原滞留 v0.6.0） | 242 / 262（当时） | v0.8.0-rc.0 首次 CI run 被并发 cancelled（1s）→ `gh run rerun` 后成功；0.7.x 当年未触发任何 workflow run（历史缺口，本线不追） |
| 0.9.0-rc.0 | `91913ce` | ✅ 已推（`v0.9.0-rc.0`） | ✅ 上架，dist-tag `rc=0.9.0-rc.0`（需手工纠，见下） | ✅ Pre-release `v0.9.0-rc.0` | 262→**306 全绿** | `check-release --version 0.9.0-rc.0` ①–④ 全 PASS；`verify-package.mjs` V1–V6 ALL PASS（V5 未发属预期）；**真机联网冒烟**（`anthropics/skills`@`c82f95bc9d`，无 manifest → `via=tree` 20 条）：首请 23 次 fetch / 二请 **0 次 fetch** 命中缓存（`cacheAgeMs=29`）、`refresh=1` 必重拉、`/market/item` 200 且正文 2235B == `entry.bytes`；冒烟抓出并修回一处真 bug（`buildSourceCatalog` 未传 `fetchImpl` 时调用 undefined → 真机一律 `fetch-failed`，单测全注入桩故未盖到）；README/双清单/description 同步去「基础骨架」旧口径 |
| 0.9.0-rc.1 | `c03dd58` | ✅ 已推（`v0.9.0-rc.1`） | ✅ npm `0.9.0-rc.1` 上架，dist-tags `rc=0.9.0-rc.1`、`latest=0.7.0` 未动 | ✅ Pre-release `v0.9.0-rc.1`（github-actions 自动建，published 2026-12-05T20:20:53Z） | 306→**330 全绿** | preview/apply/installs + 台账 + 面板预览卡（自绘两步确认）。`check-release --version 0.9.0-rc.1` ①–④ PASS（③ lib-fresh 要求 **lib 已提交**：先 commit 再跑闸，不是先跑闸再 commit）；`verify-package.mjs <tgz> --offline --repo .` V1–V4 + V6a/V6b ALL PASS（V5 属离线跳过）；**真机联网冒烟**（`.tempscript/mkt-rt-rc1.mjs`，临时 dshHome/临时根）：catalog 20 条→preview 200（token 36、`warnings=[]`、盘上无变化）→apply 200 落 2 文件、`invalidate()`=1、台账逐文件 sha 与盘上一致（19100B）→同 token 重放 409→装完 catalog 带 `installed{stale:false}` 且 0 fetch→installs `orphan=false`。冒烟抓出第二处真 bug：列目录失败（GitHub 未认证 60 req/h 限流）被并进「manifest 无清单」分支 → **静默降级只装 SKILL.md**，同一仓库两次跑出不同 `willWrite`；已改为 list 失败/附属资源抓取失败一律拒预览（502 / `bundle-incomplete`），只 manifest 源才降级并说明 |
| 0.9.0-rc.2 | `2298e13` | ✅ 已推（`v0.9.0-rc.2`，单 tag 批次） | ✅ npm `0.9.0-rc.2` 上架，shasum `5a3651f2bf156c6f504584835773d36e1f638474`（与 CI 日志逐字符一致），dist-tags `rc=0.9.0-rc.2`、`latest=0.7.0` 未动 | ✅ Pre-release `v0.9.0-rc.2`（自动建，published 2026-12-05T20:55:53Z，正文 2833 字符非空壳） | 330→**352 全绿** | update-check / 按台账 uninstall / job+取消 / 面板已装区。`check-release --version 0.9.0-rc.2` ①–④ PASS（③ lib-fresh 同 rc.1：先 commit 再跑闸）；promotion 闸 SKIP（非晋级版）；`verify-package.mjs <tgz> --offline --repo .` V1–V4 + V6a/V6b ALL PASS（V5 离线跳过，tgz 已删）。**真机联网冒烟**（`.tempscript/mkt-rt-rc2.mjs` / `mkt-rt-rc2-nested.mjs`，复用 rc.1 的临时 dshHome，不碰真实 profile）：`update-check` 200、1 次 API 抓取、`invalidate=0`、三处 mtime 未变；`install-apply(async)` 202 拿 `jobId` → 立即取消 → job `canceled`、目标根无该条目、台账 0 条；同步安装 `algorithmic-art` 落 4 文件（含 `templates/` 两件套）→ `dryRun` 不动盘 → 真卸 `dirRemoved=true`、目标根清空、台账 0、`invalidate` 累计 2。冒烟又抓出两处真 bug（单测注入桩盖不到）：① 源钉缩写 sha（`c82f95bc9d`）与 GitHub 返的 40 位完整值直接串比 → **`stale` 误报**，新增 `sameCommitSha` 前缀判同（<7 位不放行）；② 带子目录附属资源的条目卸完留**空壳 `templates/`**，改为按台账相对路径自底向上清空目录，复测 `dirRemoved=true`。两条各补回归用例。
| 0.9.0-rc.3 | `9160940` | ✅ 已推（`v0.9.0-rc.3`，单 tag 批次） | ✅ npm `0.9.0-rc.3` 上架，shasum `e1e59d3fd39ee84e50d2f62e46aada66d42f4129`（与 CI 日志一致），dist-tags `rc=0.9.0-rc.3`、`latest=0.7.0` 未动 | ✅ Pre-release `v0.9.0-rc.3`（published 2026-12-05T22:02:43Z） | 352→**353 全绿** | 纯界面文案修正（卸载上膛态「确认卸载」+ 行首同名去重）。`check-release --version 0.9.0-rc.3` ①–④ PASS；`verify-package --offline --repo .` V1–V4 + V6a/V6b ALL PASS。**真机复核已完成**（装 `harbor-0.9.0-rc.3-gui.tgz` 进 0.2.2-rc.5 格并重启）：上膛态按钮 `text=确认卸载 / pass:true`，行首 `gui-label-probe @ anthropics/skills · user-dsh` 名字出现 1 次。复核时 `raw.githubusercontent.com` 对本机 ECONNRESET（`api.github.com` 正常），端到端安装装不出来 → 改用 `upsertInstall` 手工种一条台账（反篡改 id 合法）验 UI，验完由 `/market/uninstall` 清干净（`skills` 根空、台账 0）——**这条只算 UI 文案证据，不算端到端安装** |
| 0.9.0-rc.4 | `ad1e780` + `6152aea` | ✅ `v0.9.0-rc.4`（附注 tag） | ✅ 上架，shasum `1313c386b1b2d1ba9fec98337ae952d0af0b80c5` | ✅ Pre-release `v0.9.0-rc.4` | 353→**358 全绿**（+4 面板首屏、+1 产物冒烟） | 实际交付的不是计划里的「第三方目录」，而是 desktop 真机报障的**面板首屏死锁** + 本版内发现的**内联器丢 import 别名**（设置面白板的直接原因）。`check-release --version 0.9.0-rc.4` ①–④ PASS、`verify-package --offline` V1–V6 ALL PASS；**先装后发**：`file:...rc.4-r2.tgz` 已装进真实 desktop profile 并逐文件 sha256 对平（装机件里 `const defaultApi = api` 绑定行可指认）。tag 若放行应落 `6152aea`（该提交版本即 rc.4，逐版独立 tag 纪律未破） | 
| 0.9.0-rc.5 | 113f016 | ✅ `v0.9.0-rc.5` | ✅ 上架，shasum `8b31c1aafa69a43acd1836c4b47a787094b378ba` | ✅ Pre-release `v0.9.0-rc.5` | 358→**370 全绿**（+9 defaults、+3 面板） | **内置市场源**（5 个钉死 sha，适配器口径实测）+ **首屏联网预算 2 源** + **源内 4 路并发** + catalog 超时分级。第三方目录适配器（原计划 rc.4）仍未做，后置 | 
| 0.9.0-rc.6 | `7e94f26` | ✅ `v0.9.0-rc.6` | ✅ 上架，shasum `670679b57c4bd2c3350db579a397d0c52f0d3715`（与 CI publish 日志逐字符一致） | ✅ Pre-release `v0.9.0-rc.6` | 370→**376 全绿**（+6 dropzone-ui；integration 的 /list 用例内追加 roots 断言） | 拖入区三条独立缺陷（作者样式压过 UA `[hidden]` / `setRoots` 死 API + `/list` 无 roots / 无预览时按钮假面）。五条修复逐条掐掉做反证，各恰改变红。Vault 收编面板入口按用户指示只记 task_3.12。**装机**：desktop profile 已换 `harbor-0.9.0-rc.6.tgz`（256459 B），verify-package V1–V6 ALL PASS，装机件 7 文件与仓库 lib 逐字节一致 + 10 处标记可指认 → READY；`sources.json` 保留 rc.5 种入的 5 条内置源（未重置） | 
| 0.9.0-rc.7 | `e559d86` | ✅ `v0.9.0-rc.7` | ✅ 上架，shasum `bf647e542a37ab0d51572116b0ad778ff31fb61b` | ✅ Pre-release `v0.9.0-rc.7` | 376→**385 全绿**（+9 vault-panel） | **统筹 Vault 面板入口**（补 task_25 前端部分 + task_26 10 语 36 键）：第五个 tab 出 skill × agent 五态矩阵（Trae 分格 / tier / copy-only / 开关 / 遮蔽标记）+ 收编向导（preview → 两步上膛 apply → rollback，写盘后重扫）。顺带修总览对缺 `shadowedBy` 键的抛穿（真 `/list` 恒给 null 所以从未在真机炸过）。十条修复逐条掐掉做反证全咬住。vault Phase 3–4 余量（影子开关/漂移/影响对照/备份）仍未做，界面上只显不给按钮。**装机**：desktop profile 已换 `harbor-0.9.0-rc.7.tgz`（273178 B），verify-package V1–V6 ALL PASS，装机件 8 文件与仓库 lib 逐字节一致 + 13 处标记可指认（含 rc.4/5/6 修复仍在）→ READY；离线预演真机矩阵 = 10 列 / 55 行 / 可收编 35 条（34 条来自千问办公 T4 + 1 条 trae:user）。另记：本轮 rc.6 会话期间宿主自行把 `dsh-edge-office` 摘出 bundles（依赖与 node_modules 仍在），非装机动作所致 | 
| 0.9.0-rc.8 | `6216e10` | ✅ `v0.9.0-rc.8` | ✅ 上架，shasum `5a9ab38b6d4f28d9b4fd78c42e60507929ce8437` | ✅ Pre-release `v0.9.0-rc.8` | 385→**386 全绿**（+1 来源标记） | **统筹「来源没有标记」**（desktop 真机截图报障）：面板宽度装不下 10 列，未入库行的 occupied 格全在横向滚动区外 → 看上去「全列缺失却带勾选框」。行名后补来源芯片（主库 / agent·状态 + 路径 title），共享 direct 不冒充存放位置，状态行补列数。离线预演钉住真机事实：35 行未入主库、0 行全列缺失。七条掐掉反证全咬住（CSS 那条首跑 MISS，原因是断言只写类名被 `-label` 假满足）。**装机**：desktop profile 已换 `harbor-0.9.0-rc.8.tgz`（275189 B），装机件 8 文件与仓库 lib 逐字节一致 + 15 处标记可指认（rc.4/5/6/7 修复全在）→ READY；bundles 装前装后均 51、差集为空 | 
| `0.9.1-rc.0` | `350920e` | ✅ `v0.9.1-rc.0` | ✅ 上架（CI `npm publish --tag rc` success） | ✅ Pre-release `v0.9.1-rc.0` | 386→**388 全绿** | **浅色白衬底 + 设置节导航图标**：私有令牌层 `--dshh-*` 挂 `body`（真机实测宿主 `--dsw-alias-*` 定义在 body，挂 `:root` 会吃 html 空值兜底）；卡片补真衬底；图标 `style` 字符串改对象。*真机取证*（farm 0.2.2-rc.5 格 16 断言全 PASS，`.screenshots/vault-theme-icon-rc0.png`）：图标槽 12 个 svg 且**无 `data-icon`**（= 我们的罗盘，不是宿主回落齿轮）、`--dshh-bg-card = #fff`（接上宿主值而非写死 `#ffffff`）、来源芯片非透明衬底与边框、矩阵 2 行、空态消失；`check-release` ①–④ PASS（client 221107 B）。红绿反证三条全咬住（`.tempscript/redgreen-theme-icon.py`），顺带修好该脚本自身的缺陷：断在半途没 finally 恢复，把被掐源码留在盘上。**装机（2026-12-06）**：desktop profile 由 `file:…harbor-0.9.0-rc.8.tgz` **切成 npm 精确钉版 `0.9.1-rc.0`**（同构建已上 npm，摆脱本地 tgz 依赖）；装机件 4 个 lib 与仓库 sha256 逐字节一致（client `9614dca8…`）+ 标记齐（图标 style 对象 / 令牌挂 body / 暗色成对 / 白衬底 / CSS 区假令牌清零），bundles 仍 51、无 BOM/CRLF → READY。同轮一并更新：`dsh-prime-memory` 0.31.0→**0.31.2**；`dsh-brief-sidebar` 0.9.32 **已是最新不动**（三方审计脚本定案）。 |
| 0.9.0 | — | ☐ | ☐ | ☐ | — | 晋级 latest |

### 7b. 发布终态核对（2026-12-06 实机）

> **触发方式纠正（2026-12-06 两次实证）**：**单个** `git push origin v<版本>` 会正常触发 release run（`v0.9.0` → run 47637581516、`v0.9.1-rc.0` → run 47642526207，均 event=push）；而把 5 个 tag 作**一批**推送时没有生成任何 run（改用 `workflow_dispatch(inputs.tag + dry_run=false)` 补发）。判发布成败看 run 的步骤结论与 publish 步的 `+ <pkg>@<ver>` 行，不看「我推了 tag」。

> **发布批次终态（2026-12-06 实机复核）**：`v0.9.0-rc.4` … `v0.9.0-rc.8` 五个 tag 全部推送，npm 侧 `dist-tags = { latest: 0.7.0, rc: 0.9.0-rc.8, next: 0.6.0 }` —— **latest 与 Latest 徽标均未动**（徽标仍在 `v0.7.0`），五个版本 `version` 与 tarball 端点均 200。
> 通路注记：这次 **tag push 没有生成 release run**（`gh api` 复核：release 工作流最后一次 run 仍是 rc.3，Actions 状态 active、workflow 文件自 0.6.x 未变），改走该工作流自带的 `workflow_dispatch`（`inputs.tag` + `dry_run=false`）发布，五个 run 的 `npm publish` 步全 success。
> 两处需要记住的坑：① 并发组 `cancel-in-progress: false` **只保留一个排队位**，连发四个 dispatch 时 rc.6 的排队 run 被 `cancelled` —— 判 publish 成败必须看 run 的步骤结论与 `+ <pkg>@<ver>` 日志，不能只看「我推了 tag」；补发后 `rc` 线标签又被那次 publish 的迟到写入拽回 rc.6，重新 `npm dist-tag add …@0.9.0-rc.8 rc` 并连续四轮复核才稳。


- `gh release list`：`v0.9.0-rc.0`(Pre) / `v0.8.0-rc.1`(Pre) / `v0.8.0-rc.0`(Pre) / `v0.7.0`(**Latest**) —— 三件套齐。
- `npm view dsh-skill-harbor dist-tags --registry=https://registry.npmjs.org`：`latest=0.7.0`（未被 rc 拖动，符合预期）· `rc=0.9.0-rc.0` · `next=0.6.0`（历史遗留，本线不动它）。

**踩到的坑（写进纪律）：同一 dist-tag 并发 publish 会互相覆盖。**
R-1 与 rc.0 的三个 tag 一次性推出去 → 三条 workflow 并发跑，都 `npm publish --tag rc`。发布完成顺序（19:44:01 / 19:44:29 / 19:45:42）与 dist-tag 终态**不一致**：终值落在 `0.8.0-rc.0`，既不是时间最后一条也不是 semver 最新一条。也就是说 publish 输出全绿，`rc` 指向却是竞态结果。

处置：`npm dist-tag add dsh-skill-harbor@0.9.0-rc.0 rc`
- **rc.1 批次**（单 tag 单独触发，无 §7b 竞态）：`gh release view v0.9.0-rc.1` prerelease=true；`npm view dsh-skill-harbor@0.9.0-rc.1 version` = `0.9.0-rc.1`，`dist-tags` = `rc=0.9.0-rc.1` / `latest=0.7.0`。（读端有秒级缓存，须 `npm view` 复核，不看命令回显）。
**rc.2 批次补记（2026-12-06）**：单 tag 单独触发，未复现 §7b 的并发竞态 —— `npm view dist-tags` 一次读到位（`rc=0.9.0-rc.2`）。首查 404 是 registry 传播窗口（CI 日志原文「may take a few minutes to become available」），等 75s 复读即 200，**不属异常**。另记一条取证坑：PowerShell 里 `gh ... --json body | python` 会把 UTF-8 重编码成控制台码页，看着像正文乱码；改用 `python -c "subprocess.run(...)"` 直接取字节才判得准。

纪律补充（§4 追加一条）：**多 tag 批次里凡共享同一 dist-tag 的 publish，必须串行**（一条 run 终态确认后再推下一条 tag），或在 ladder 里给每条线独立 tag；每次批次结束一律以 `npm view dist-tags` 复核终态，不以 CI 绿为终点。

**2026-12-06 profile 三插件更新（同一轮，宿主 0 进程才动手）**：`dsh-skill-harbor` tgz:0.9.0-rc.8 → **npm:0.9.1-rc.0**、`dsh-prime-memory` 0.31.0 → **0.31.2**、`dsh-brief-sidebar` 0.9.32（**已是最新，不动**）。纪律：`profile-pin-apply --apply` 自动备份 `*.bak-20261206121747` 后 raw-text 单点替换、**只动 `dependencies`**；`pnpm install --registry=https://registry.npmjs.org`（两目标版本 npmjs/npmmirror 双源均已解析，未走逃生门）；核验脚本 `.tempscript/verify-three-pins.py` → READY。
**核验口径修正**：首版把 `--dsw-alias-surface` 当**全文件**禁词，撞上 `theme.js` 头部的说明性注释（我特意写了“原先写了什么”）→ 假红。**注释不是样式**，改为只扫面板 CSS 区（`style.textContent` 模板串）；仓库侧持久测试本来就是 CSS 区口径，无需改。
