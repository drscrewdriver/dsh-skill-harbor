# Checklist（市场线）

> 勾选约定：完成时 `- [ ]`→`- [x]`，行尾追加 `✅ <证据/实测值>（YYYY-MM-DD）`；未过项保持原样，不得预勾。

## Must Pass

### 目录与条目（`0.9.0-rc.0`）
- [x] 聚合两个源时同名只出一条，冲突以胜者为准 ✅（实现改为「较近 `fetchedAt`，同值按 `sourceId` 字典序」——sha 无可比时间序，见 findings §7；`market-catalog` 2 例钉死，2026-12-06）
- [x] 目录缓存命中时不发网络请求（断言 fetch 调用次数 0），`refresh=1` 必然重拉 ✅（`market-routes` 以 `calls.length` 不变作断言；2026-12-06）
- [x] 源被删/篡改（`id-mismatch`）时缓存不再命中，且 `rejected` 在响应里可见 ✅（缓存文件名按 id 索引天然不命中；路由级 `rejected` 断言，2026-12-06）
- [x] 条目名称不合规（`文章转PPT底稿`）在 `catalog` 里就标 `nameValid:false`，不等到安装才炸 ✅（`normalizeEntries` + 面板徽章双重测试，附 `slug` 预计算，2026-12-06）
- [x] `GET /market/item` 返回 SKILL.md 正文与 `auditVerdict`，与 `auditSkillText` 四步一致 ✅（`market-routes` item 例直接比 `audit.verdict` 与 `entry.auditVerdict` 同源；正文逐字节相等，2026-12-06）

### 预览/安装（`0.9.0-rc.1`）
- [ ] `install-preview` 不写盘（断言目标根与 `installs.json` mtime 未变）
- [ ] 预览 / 应用之间内容变化 → `install-apply` 返回 409 `preview-stale`，不落盘
- [ ] 同名已存在 → 409 + 遮蔽预告（`shadowedBy` 指向更强根），无「静默替换」
- [ ] 审计 `verdict=fail` 的条目没有可用的 apply（接口 422，UI 无绿色按钮）
- [ ] 安装后**不写**任何 enabled/disabled 字段（断言 `disabled.json` 未变）
- [ ] 台账写入后 `installs` 能列出：`sourceId/commitSha/skillFingerprint/targetRoot/mode`
- [ ] 校验 `sha256` 与预览返回一致，不一致拒绝

### 更新 / 卸载 / 禁用联动（`0.9.0-rc.2`）
- [x] `update-check` 只读：跑完 `sources.json`、技能目录、`installs.json` 三者 mtime 均不变 ✅（`tests/market-ops.test.mjs` + 真机 mtime 对照，2026-12-06）
- [x] 上游推进但 fingerprint 未变 → 标 `up-to-date`，不误报 ✅（判据是 **sha 前缀**：短 sha 与 40 位完整值算同一个提交；`fingerprint` 只用来识别**本地被编辑**（`modified`），不参与「有没有新版本」，见 findings §9）
- [x] `uninstall` copy 项按台账 `files[]` 只删目标根内我们写过的路径（越界路径拒绝、被改过的默认保留）；link 项只 `removeLink`，目标目录零写入 ✅（2026-12-06）
- [ ] 市场装好的技能 `POST /link/disable` 后，宿主 `skills.list()` 里确实消失（P0 伪禁用回归）
- [x] 禁用后从市场再点安装同一条目 → 被 `.disabled/` 四键拦截（`name-disabled` 409）**并提到预览期**：不让用户确认完才吃拒 ✅（2026-12-06）

### 通用
- [x] 所有新路由相对路径注册，`/api` interceptor 未被占用 ✅（`/dsh-skill-harbor/api/market/{catalog,item}`，`integration-http` 前缀下实跑 200/404/405；2026-12-06）
- [x] 写方法缺 `x-dsh-skill-harbor` 头 → 403（既有 `guarded` 覆盖；`rc.2` 新增 `/market/jobs` 是 GET，三个写入口 `update-check`/`uninstall`/`jobs/cancel` 都是 POST，方法闸同 `guarded`）
- [x] `check-release.mjs` 五查通过；`scripts/build-client.mjs` 内联后行首 `import/export` = 0 ✅（①–④ 全 PASS，⑤ 仅晋级时需要；`client-bundle` 断言行首零 import；2026-12-06）
- [x] 10 语键齐全：rc.0 浏览类 12 + rc.1 安装类 12 + rc.2 台账/更新类 12（`marketInstalledTitle/marketCheckUpdates/marketUpdating/marketNoInstalls/marketUninstall/marketUninstallArm/marketUninstallDone/marketUninstallKept/marketJobRunning/marketJobCancel/marketJobCanceled/marketStaleTo`），三版共 36 键，10 语键集一致由 `phase3b-i18n` 钉——rc.0 已落 12 个浏览类键（`tabMarket/marketSearch/marketSourceAll/marketSource/marketRefresh/marketEntries/marketCacheAge/marketEmpty/marketNameInvalid/marketDetails/marketInstall/marketInstallSoon`，10 语键集一致由 `phase3b-i18n` 钉），`marketPreview/marketStale/marketUpToDate/marketUninstall/marketOrphan` 随 rc.1/rc.2 补

### 逐版发布三件套（每版各走一遍，详 `version-ladder.md` §3）
- [ ] 本版双清单与 tag 同号（`v<V>` == `package.json.version` == `dsh.plugin.json.version`）
- [ ] 本版 tag 已推到 origin（`git ls-remote --tags origin` 命中，轻量 tag 不靠 `--follow-tags`）
- [ ] npm 版本端点命中；rc 版 `rc=<V>` 且 **`latest` 未动**；正式版 `latest=<V>`
- [ ] GitHub Release 存在：rc 为 `Pre-release`；正式版带 Latest 徽标；正文非空壳（≥80 字符）
- [ ] `dist-tags` 回读无脏（`next` 不指旧坏版；`rc` 至少指到末个 rc）

## Should Pass
- [ ] 目录 100 条时 `/market/catalog` 响应 < 300ms（缓存命中）
- [x] 大仓走 job 并能在 3s 内取消 ✅（取消在抓取阶段之间生效，零字节落盘）；「临时目录被回收」这一句作废 —— 市场路径不落临时目录，见 findings §9
- [ ] `installs.json` 损坏后列表仍可用，条目标 `orphan` 而非整页 500
- [ ] 面板市场区在深色/半透明皮肤下用 `--dsw-alias-*` 令牌，无硬编码色值

- [x] 真机 GUI（宿主无头 web 格）看过市场 tab：目录、预览卡、已装区、异步进度与卸载 ✅ 2026-12-06 0.2.2-rc.5:3095 全链过（截图 `.screenshots/gui-rc2-*.png`，逐条结论见 `findings.md` §10）
      · 判据：截图能对上后端字段，不允许「接口绿、界面空」——已满足（预览零写盘、`latest` 徽章、卸载 257ms 收敛三处都是界面侧直接读数）
- [x] **已修（GUI 独有发现，`0.9.0-rc.3`）**：卸载上膛后按钮文案错显「确认安装」（`renderInstalls` 复用 `marketConfirmYes`），新增 `marketUninstallYes` 并换掉；顺带收干净已装区行首 `displayName`/`name` 重复显示 —— ✅ 2026-12-06 真机复核通过（上膛态读「确认卸载」，行首名字 1 次）

- [ ] **面板能自助加源**：全新 profile（`sources.json` 不存在）在「市场」里填 owner/repo/sha → 目录出条目；缺 sha 当场拒（`commit-sha-required`）且不发请求 —— ⚠️ 2026-12-06 desktop 装机实测发现**当前做不到**（无 UI 入口），记为 task_3.7
