# Tasks（市场线）

> 勾选约定：完成并验证后 `- [ ]`→`- [x]`，行尾 `✅（验证：<证据>；YYYY-MM-DD）`；部分完成不勾。
> **每版一个独立发布单元**：每个 Phase 收口必须跑完它自己的 tag + GitHub Release + npm publish
> 11 节点 pass（命令与判据见 `version-ladder.md` §3），未完成 1–5 节点不得进下一 Phase。
> 2026-12-06 改线：0.8.0 minor 已归 vault-unified 线，本版线号 = `0.9.0-rc.0..rc.3` + `0.9.0`。

## Phase 0: 前置
- [x] task_0.1: 落 `0.7.0-rc.0` 禁用语义（drop spec §3.2b）—— 市场装完要能真禁用
      · 验证：随 0.7.0 主线晋级（入口 move 进 `<root>/.disabled/`，宿主 `skills.list()` 不加载隐藏目录）✅（已发布 npm 0.7.0 / tag v0.7.0；2026-12-06 核对）
- [x] task_0.2: 抽出 `src/market/preview-skill-install.js`：把 `audit → decidePlacement → 目标根` 收成一个函数
      · 已落（随 `0.9.0-rc.1`）：`routes/drop.js` 删掉本地 `auditEntry`/`placementsFor`，`/import` 循环同改；两条路各自保留 `slug:false`（不替用户改名）
      · 验证：`tests/market-install.test.mjs`「内核同形」例钉 `{skills, placement, warnings}` 键序与 `skills[0]` 形状；`tests/drop-*.test.mjs` 全绿证明收敛没改判定结果 ✅
- [ ] task_0.3（R-1 补发）: 推 `v0.8.0-rc.0` / `v0.8.0-rc.1`（已 tag 未推）+ 补 `v0.7.0` Release
      · 验证：`npm view dsh-skill-harbor@0.8.0-rc.1 version` 命中 + `gh release list` 出现两条
      · ⚠ 不可逆（tag 一推即自动 npm publish），需用户在场确认

## Phase 1: 目录（`0.9.0-rc.0`，原 `0.8.0-rc.1`）
- [x] task_1.1: `src/market/catalog.js` — `normalizeEntries(source, files)`，输出 `CatalogEntry[]`
      · 验证：单测覆盖 1 技能 / 多技能 / 无 SKILL.md / 非法名 四类 ✅（`tests/market-catalog.test.mjs` normalize 四例 + tree 无条目例；2026-12-06）
- [x] task_1.2: `src/market/catalog-cache.js` — 读写 `market/catalog-<sourceId>.json`，24h TTL，`cacheAge` 回报
      · 验证：伪造过期 → 触发重拉；命中 → 网络调用 0 ✅（TTL 用 `fetchedAt` 作判据（非 mtime，免文件系统精度干扰）；`tests/market-cache.test.mjs` + 路由级「命中时 fetch 计数不变」）
- [x] task_1.3: `src/market/catalog.js` 聚合去重（同名跨源唯一）
      · 勘误：key = 技能名（含 `sourceId+name` 同串去重），冲突取**较近 `fetchedAt`**而非「较新 commitSha」（sha 无可比时间序，见 findings §7）
      · 验证：两源同名只出一条，`sourceLabel` 指向胜者，败者进 `alsoFrom`+`multiSource` ✅
- [x] task_1.4: `src/routes/market.js` — `GET /market/catalog`、`GET /market/item`
      · 验证：非法 `sourceId` 返回 404 且有 reason ✅（`tests/market-routes.test.mjs` 10 例 + `integration-http` 前缀下真 HTTP 200/404/405 各一）
- [x] task_1.5: 面板市场区骨架（列表 + 搜索框 + 来源筛选 + 缓存年龄）
      · 验证：`build-client.mjs` 内联后契约测试通过、无顶层 import ✅（`client-bundle` 新增内联断言；`market.js` 入 11 个内联模块；安装按钮本期 disabled）
- [ ] task_1.6: 收口 `0.9.0-rc.0`：双清单版本号 + CHANGELOG 段 + `check-release` + commit + `git tag v0.9.0-rc.0`
      · 已完成：commit tag 所在提交，双清单=0.9.0-rc.0，`check-release` ①–④ 全 PASS，306 绿，本地 tag 已打
      · 待做（不可逆，需用户确认）：`git push origin main` → `git push origin v0.9.0-rc.0` → CI 自动 npm `--tag rc` + `gh release create --prerelease`
      · 验证：`npm view dsh-skill-harbor dist-tags --registry=https://registry.npmjs.org` 中 `rc=0.9.0-rc.0` 且 `latest` 不动；Release 列表有该条

## Phase 2: 预览 / 安装 / 台账（`0.9.0-rc.1`）
- [x] task_2.1: `src/market/installs.js` — `installs.json` 原子写 + 逐条校验 + `orphan` 反查
      · 验证：损坏文件 → 空表 + `rejected:['unreadable']`，列表 200 不 500；改 `name` 不重算 id → 整条丢弃 `id-mismatch`；`files[]` 逐文件 sha256 支撑 `modified` 反查 ✅
- [x] task_2.2: `POST /market/install-preview`（含 `previewToken`），不写盘
      · 验证：目标根 `readdir` 与预览前一致 + `installs.json` 不存在；审计 fail 不发 token；link → 422 `mode-unsupported`；内置根 → 403 ✅
      · 真机冒烟另抓出一处降级 bug（列目录失败被当「manifest 无清单」→ 只装 SKILL.md），已改为拒预览，见 CHANGELOG
- [x] task_2.3: `POST /market/install-apply` — 校验 token、sha256、名称、审计门、放置门
      · 验证：未知/过期/重放 token → 409 `preview-stale`；预览与落盘之间正文被改 → 409 且盘面零写入；warn 无 confirm → 422；成功即 `invalidate()`（计数 1）✅
- [x] task_2.4: 安装成功写台账（`mode/sha/fingerprint/targetRoot`），**不写启停态**
      · 验证：`disabled.json` / `stateFile` / `<root>/.disabled/` 三处安装后仍不存在；`GET /market/installs` 有该条，`/market/catalog` 合并出 `installed{stale:false}` ✅
- [x] task_2.5: 面板安装预览卡（名称/审计/目标根/将写文件/警告）+ 二次确认
      · 验证：`src/client/market.js` 无 `confirm(` 调用；warn 档第一次点击只置 `armed`（按钮文案换「确认安装」），第二次才带 `confirm:true`；`tests/market-panel.test.mjs` 3 例钉这三条 ✅
- [ ] task_2.6: 收口 `0.9.0-rc.1`：版本 + CHANGELOG + `check-release` + tag `v0.9.0-rc.1` + push 触发发布
      · 验证：npm `rc=0.9.0-rc.1`；`gh release view v0.9.0-rc.1` 为 Pre-release 且正文非空壳

## Phase 3: 更新 / 卸载 / 长任务（`0.9.0-rc.2`）
- [x] task_3.1: `POST /market/update-check` — 只读 `ref→sha`，批量返回 `{name, stale, latestSha}`
      · 验证：三文件 mtime 不变 ✅（单测 `mtimes()` 对照 + 真机 `update-check 200 / fetches=1 / 三处 mtime 未变 / invalidate=0`；ref 是 40 位 sha 时 `pinned` 且零网络）
      · 真机另抓出「缩写 sha vs 40 位完整值」串比误报 stale → 新增 `sameCommitSha` 前缀判同，见 findings §9
- [x] task_3.2: `POST /market/uninstall` — copy 按台账 `files[]` 逐条删 / link `removeLink`，目标零写入
      · 验证：link 卸载后目标 `SKILL.md` 逐字节仍可读 ✅；被改过的文件默认 `kept` 且台账不清（`force` 才删净）；缺 `files[]` 的旧台账 + 目录有额外文件 → 409 `ledger-incomplete` 零删除；真机带 `templates/` 子目录的条目卸完 `dirRemoved=true` 不留空壳
- [x] task_3.3: job 表 + `GET /market/jobs?id=`、`POST /market/jobs/cancel`（仅 copy/远程使用）
      · 验证：取消后目标根无该条目 + 台账零残留 ✅（市场路径不落临时目录，取消发生在抓取阶段之间 → 零字节写盘，见 findings §9 的路径与措辞调整）；槽位满 429 `too-many-jobs` 且不半开任务
- [x] task_3.4: 卸载/异步安装收尾后 `invalidate()` + 面板刷新（`update-check` 只读，**不** invalidate）
      · 验证：单测计 `invalidate()` 次数（安装 1 / 卸载 1 / 取消 0）；面板卸载与安装收尾都 `await load()` 重拉目录 + 台账两侧；真机 `invalidate` 累计 2
- [x] task_3.5: 收口 `0.9.0-rc.2`：版本 + CHANGELOG + `check-release` + tag `v0.9.0-rc.2` + push（已推，三件套终态见 `version-ladder.md` §7）
      · 验证：npm `rc=0.9.0-rc.2` ✅；Release Pre-release ✅；三件套终态已写回 `version-ladder.md` §7（2026-12-06 实机复读）

- [x] task_3.6: **GUI 取证后续** → 已单独占号发成 `0.9.0-rc.3`
      · `src/client/market.js` `renderInstalls`：卸载上膛后的按钮文案从 `marketConfirmYes` 换成新键 `marketUninstallYes`（10 语补齐），并把 `tests/market-panel.test.mjs` 里钉住旧文案的断言一起改
      · 已装区行首 `displayName` 与 `name` 相同时只显示一次（现在读成「algorithmic-art algorithmic-art @ …」）
      · 验证：无头 web 格重跑，上膛态读 `text=确认卸载 / pass:true`，行首名字出现 1 次 ✅（2026-12-06；复核当日 `raw.githubusercontent.com` 对本机 ECONNRESET，端到端安装装不出来，改用 `upsertInstall` 种台账验 UI，验完 `/market/uninstall` 清干净——见 `version-ladder.md` §7 rc.3 行）

- [ ] task_3.7: **面板「添加仓库源」入口**（desktop 装机实测暴露的缺口，rc.4 或 0.9.0 前必须补）
      · 现状：`POST /market/add-source` 路由存在，但 `src/client/**` 全文无任何调用（`addSource`/`add-source` 零命中）→ 真实用户打开「市场」只会看到「没有匹配的条目，或尚未添加仓库源」，**且没有任何办法在界面里加源**
      · 我在农场格与 desktop profile 两次取证都是靠脚本直接打路由 / 调 `saveSource()` 写 `sources.json` 才让界面有内容，这掩盖了缺口，不能当成已交付
      · 要做：市场工具条加「添加源」（owner / repo / 钉死 sha 三输入 + 两步确认），复用既有 `commit-sha-required` 拒浮动 ref 的判据；10 语新键；面板测试补「未填 sha 当场拒，不落请求」
      · 判据：全新 profile（无 `sources.json`）在界面里加源 → 目录出条目，全程不碰脚本

## Phase 4: 第三方目录（可选，`0.9.0-rc.4`；无真实需求则整版跳过不占号）
- [ ] task_4.1: `src/market/registry.js` — 第三方目录适配器（SkillHub/ClawHub/ModelScope），字段缺失即丢
      · 验证：mock 三个目录响应，缺字段条目不出现在 catalog
- [ ] task_4.2: host allowlist 扩展（可配置 `marketExtraHosts`），默认为空
      · 验证：未配置时请求第三方 host → 403 有 reason
- [ ] task_4.3: 发布前扫一遍：`check-release` 五查 + 真机禁用回归
      · 验证：产物 4 条证据落到 `docs/RELEASE-PLAN.md`
- [ ] task_4.4: 收口 `0.9.0-rc.3`（本版存在时才做）：版本 + CHANGELOG + tag `v0.9.0-rc.3` + push
      · 验证：npm `rc=0.9.0-rc.3`；Pre-release

## Phase 5: 晋级 `0.9.0`
- [ ] task_5.1: 只改双清单版本 + CHANGELOG 去「预发」→ rebuild → `check-release --promotion-of v0.9.0-rc.X`（⑤ lib 逐字节一致）
- [ ] task_5.2: `git tag v0.9.0` → `git push origin main` → `git push origin v0.9.0` → CI `--tag latest` + Release 非 prerelease + `gh release edit v0.9.0 --latest`
      · 验证：`npm view dsh-skill-harbor dist-tags` → `latest=0.9.0`；`rc` 指末个 rc；`next` 不指旧坏版
- [ ] task_5.3: desktop profile 钉版（**需用户先退出桌面端**）→ `pnpm install --registry=https://registry.npmjs.org` → 三处 integrity 一致
