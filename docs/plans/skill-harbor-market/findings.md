# Findings（市场线）

## 1. 生态先例（radar 组 `dsh-skill-harbor`，306 条 issue/PR 已读）

| 先例 | 做法 | 我们抄哪一半 |
|---|---|---|
| `omdsh-dev/dsh-mnemon` | 多 registry 聚合 + 目录 RPC + in-flight 去重（`.agents/findings/dsh-mnemon-skill-market.md`） | 抄「多源归一 + 同 key 并发去重」；不抄「发布页」 |
| `cxdyun/dsh-skills-marketplace` | 把技能当 plugin 装/升/卸 | 抄「台账 + 更新检查」；不抄「装成 npm 包」 |
| `cheshireez/dsh-skill-hub` | 仓库导入管线最深：ref 透传、占名、超时、临时目录（`#15`/`#3`/`#16`） | 抄 ref 全链路 + staging；**避开** 10s 硬超时与「已禁用也算占用」 |
| `2026heshao/dsh-armory` | 市场装完静默不可加载（`#22` 非 slug 名称） | preview 就用宿主正则拦截 |
| `MichengAI/dsh-skills-manager` | 安装流程顺手 `setSkillEnabled(true)`（`#51`） | 安装绝不写启停态 |
| `Bertli486/dsh-sync-updater` | 盘点已装技能 + 上游比对 | 更新检查的形态参照 |

## 2. 本仓现状（不是从零）

- 已有 `src/market/source.js`：`ref` 可读 + `commitSha` 钉死，`id = sha256(owner/repo@ref#sha)[:16]`，
  载入时重算 id 不符即丢弃 —— 天然防「状态文件被改」。
- 已有 `store.js`：`sources.json` 原子写、逐条 `loadSource` 校验、坏条目永久丢弃且回报 `rejected`。
- 已有 `fetch.js`：host 白名单（github/api/codeload/raw）、20s、8MB、只解包不执行。
- 已有 `zip.js` / `install.js` + `/import`：审计四步 + 放置判定链路已通。
- 缺：**目录聚合（catalog）**、**安装台账（installs）**、**条目详情/预览**、**更新与卸载路由**、**面板市场区**。

## 3. 关键决策依据

- **并入而非独立**：`collectRoots`+`SOURCE_RANK`+`decidePlacement`+`auditSkillText`+`disabled.json` 全部在 harbor 内，
  独立插件要重复实现并保持两套口径一致（遮蔽 rank 一旦分叉就是 P1 类 bug）。
- **默认 copy**：市场的身份是 `commitSha` 快照；link 到上游工作目录等于把「钉死的版本」换成「浮动 ref」，
  正是 `source.js` 注释里记的浮动 ref 事故。
- **预览 token**：`install-preview` 生成 token（内容 sha256 + 源 id），`install-apply` 校验；
  防「预览看到 A、应用时变了 B」（供应链 TOCTOU）。
- **更新只提示**：`MichengAI#51` 证明「流程替用户改状态」会权限扩张；更新同理必须逐条确认。
- **目录缓存落盘**：GitHub API 限流 + 离线可用；缓存带 `sourceId + commitSha`，源一变缓存自然失效。

## 4. 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| 第三方目录无稳定契约 | 条目字段缺失/名称非法 | 默认关闭第三方源；缺字段的条目直接不展示 |
| 目录缓存与真实上游漂移 | 显示已删条目 | TTL 24h + 手动刷新 + 安装前二次校验 sha |
| 大仓/多技能仓库 | 单次 import 超时 | copy 走 job + 取消；单技能上限沿用 8MB |
| 台账与磁盘不一致 | 幽灵已装项 | 每次 `installs` 读时用 snapshot 指纹反查，标 `orphan` |
| 与 drop 管线分叉 | 两套放置/审计口径 | 市场与 drop 共用 `previewSkillInstall()` 单一入口 |

## 5. 与 drop / 禁用线的关系

- drop（A/B/C/D 来源）与市场（GitHub 源 + 目录）最终都落到 `preview → apply`，**共用一套 handler 内核**。
- 禁用（`0.7.0-rc.0`）必须先在：市场装进来的是 copy 目录，禁用同样 move 进 `<root>/.disabled/<name>`（link/copy 统一），不再依赖 `disabled.json` 作主存。

## 6. 最佳做法裁决（2026-12-05，基于现有 market 模块复盘）

内核唯一、市场只是「索引层」：drop / import / market 三个入口共用
`previewSkillInstall() → installSkill()`；市场不新增第二套落盘逻辑，只新增「从哪找条目」。

| 层面 | 最佳做法 | 与现计划的差异 |
|---|---|---|
| 源 | **适配器注册表**：`MarketAdapter { id, list(), resolve(name), fetch(entry) }`；内置 `github-repo`，预留 `local-dir` / `url-manifest` | 原计划把 GitHub 写死在 `catalog.js`；改成接口后 vault 线（跨工具汇总）直接复用同一 catalog |
| 目录 | **manifest 优先**：仓库根 `.dsh/skills.json`（或 `skills.index.json`）声明条目；无 manifest 才 `git/trees?recursive=1` 扫 `SKILL.md` | 新增；省 API 配额，条目自带 license/version/tags |
| 抓取 | 单技能走 tree+raw（按技能算上限），整仓 zip 只在「一次装多个/无 tree 权限」时用；8MB 上限按技能而非整仓 | 原计划一律整仓 zip + 8MB，大仓（如 monorepo）直接超限 |
| 版本 | `ref` 可读 + `commitSha` 执行 + 条目 `sha256`；安装台账同时记 **`files[]` 清单与 sha256** | 原计划台账只有 sha；缺清单时卸载只能删目录，会误删用户手写文件 |
| 供应链 | 顺序固定：名字正则 → 审计四步 → 落点 rank → 体积/文件数 → `previewToken(sha256+sourceId)` → 用户确认 → apply 复验 token | 与原计划一致，补「fail 不渲染安装按钮」在前端也拦一道 |
| 冲突 | catalog 层：同名多源 → 按 stars/更新时间排序并标「多源 N」；安装时三选（替换 / 改名 slug / 放弃）；同根同名 409 | 原计划只说了 409；多源聚合的排序规则必须写死，否则 UI 分叉 |
| 更新 | 只读 diff（可看 SKILL.md 行级差异）+ 逐条确认；**更新也不写启停态** | 原计划只说「提示」；补 diff 视图，否则用户只能盲点 |
| 台账 | `installs.json` 是唯一真源：`installed/updated/orphan/disabled` + files[]；读时用 snapshot 指纹反查，缺文件标 `orphan` | 一致；补「卸载按 files[] 逐条删」 |
| 长任务 | 仅 copy + 远程下载走 job（带 `cancel`）；本地 link 同步 | 一致 |

### 落地顺序（不变，只调首版内容）

1. `0.9.0-rc.0`：`market/adapter.js` + `github-repo` 适配器 + manifest/tree 两种列表 + `/market/catalog`（只读，含 sha256 与 auditVerdict）。
2. `0.9.0-rc.1`：preview/apply + `installs.json`（含 files[]）+ 面板「已装/可更新」徽章。
3. `0.9.0-rc.2`：update diff + uninstall（按 files[]）+ job/cancel。
4. `0.9.0-rc.3`：第三方目录适配器（默认关闭，allowlist 白名单）。

---

## 7. 实现期勘误（`0.9.0-rc.0` 落地时回填，2026-12-06）

| 纸面说法 | 实现结论 | 理由 |
|---|---|---|
| 版本节点 `0.8.0-rc.1..4` | 市场线改为 **`0.9.0-rc.0..3` + `0.9.0`** | `0.8.0` minor 已被 vault-unified 线占号（rc.0/rc.1 已 tag、rc.2 影子开关 / rc.3 面板在册），共用 minor 则 tag 归属与逐版回滚无法判定 |
| 前置「必须先落 `0.7.0-rc.0` 禁用语义」 | 已解除，不再是阻塞项 | 随 0.7.0 主线晋级发布（npm `latest=0.7.0`），`.disabled/` 隔离区已在 |
| §6「冲突取较新 `commitSha`」 | 改为「较近 `fetchedAt` 胜，同值按 `sourceId` 字典序」 | sha 之间没有可比时间序，要判先后必须逐条再打一次 `commits/{sha}`；首版零额外请求优先，败者完整留在 `alsoFrom` 里不丢信息 |
| `CatalogEntry.auditVerdict: "pass\|warn\|fail"` | 沿用全插件四值 `ok\|warn\|fail\|unknown` | 与 drop/审计一条线共用 `auditSkillText` 输出，改档位词就是两套口径分叉（P1 类风险） |
| spec 「`/market/*` 四个 handler 迁入 `routes/market.js`」 | rc.0 只新增 `catalog`/`item`，旧四个暂留 `routes/index.js` | 本版要求「无行为变更」，搬迁会掺入无关 diff；rc.1 做 preview/apply 时一并迁 |

---

## 8. 实现期勘误（`0.9.0-rc.1` 落地时回填，2026-12-06）

| 纸面/首版做法 | 实现结论 | 证据与理由 |
|---|---|---|
| 首版实现（spec 未要求，属自加的宽松降级）：`install-preview` 抓不到附属清单时「跳过并警告」 | **只有 manifest 源才降级**；列目录失败或单个附属资源抓取失败一律拒预览（502 / `bundle-incomplete`） | 真机冒烟（`anthropics/skills`@`c82f95bc9d`，GitHub 未认证 60 req/h）同一条目两次跑出不同 `willWrite`（2 文件 / 1 文件），残缺模板包照样「安装成功」并记账。单测全注入桩，永远不触发该分支 —— 已补 2 条回归用例（`state.fail` 注 502） |
| 预览警告文案「安装将按 slug 落名」 | 改为「建议 slug」 | drop / import 传 `slug:false`，非合规名是**拒装**而不是改名；原措辞对这两条路是假承诺。市场路径的改名事实由 `entry.renamed`+`finalName` 单独上桌 |
| 面板：装过的条目仍给可点的预览按钮 | 台账命中即锁住按钮 + tooltip 说明 | apply 侧同名必 409（放置闸），可点即死路；「更新」属 rc.2 |
| `installed.stale=true` 是否可以自动改盘 | 只提示不改盘 | 更新需要用户确认（rc.2 的 update-check 才做），市场线不做静默写入 |

---

## 9. 实现期勘误（`0.9.0-rc.2` 落地时回填，2026-12-06）

| 纸面说法 | 实现结论 | 证据与理由 |
|---|---|---|
| spec 接口表：`GET /market/jobs/<jobId>` | 改 `GET /market/jobs?id=`（列表同一入口），取消 `POST /market/jobs/cancel {id}` | 宿主 `webServer.register` 按**绝对路径**去重、无参数段先例（本仓注释「同一路径只能注册一次」），路径段方案要么加前缀匹配要么改注册器；query 与既有 `/market/item?sourceId=` 同形，零新增机制 |
| tasks 3.3 验证：「取消 → 临时目录被清理」 | 断言改为「目标根无该条目 + 台账无残留」 | 市场安装路径不落临时目录（`zip.js` 只在归档导入线用；远程条目正文全程在内存，审计通过才写盘）。旧断言在测一个不存在的对象，新断言更严格 |
| checklist：「上游推进但 fingerprint 未变 → 标 up-to-date」 | 新鲜度判据是 **commitSha**（前缀比），`fingerprint`/`modified` 只表示**本地被编辑** | sha 是「上游有没有新提交」的唯一权威；frontmatter fingerprint 相同不代表 sha 相同（改别的文件也会推 sha）。真机实测：源钉 `c82f95bc9d`、API 返 `c82f95bc9d4671…`，串比误报「可更新」→ 新增 `sameCommitSha`（<7 位不放行） |
| 卸载 = 删目录 | 按台账 `files[]` 逐条删；被改过的默认保留；缺清单宁可不删 | 只有 sha 的台账无法区分「我们写的」与「用户手写的」，整目录删会带走用户文件（`installs.js` 头注的原始动机）。真机复测：带 `templates/` 的技能卸完留空壳 → 补「自底向上清空目录」，复测 `dirRemoved=true` |
| 禁用同闸只在 apply 生效 | `previewSkillInstall` 也查 `.disabled/` 四键 → 预览即 409 `name-disabled` | 让用户走完确认才收到拒答是假通过；闸提到预览期，apply 仍保留同一判（纵深防御不撤） |

---

## 10. 真机 GUI 取证（0.9.0-rc.2，2026-12-06，host-farm 无头 web 格 0.2.2-rc.5:3095）

取证通道：`_tools/browser-probe.mjs`（零依赖裸 CDP）+ `dsh-skill-harbor/.tempscript/gui-*.json` 断言集。
内置 Browser 子代理这次不可用（`Notification handler already registered … cdpProxy.event`，通道层故障），改走仓内探针，反而拿到可复跑的断言。

**逐条实测结论**（截图见 `e:/test/rewrite-agently/.screenshots/gui-rc2-*.png`）：

| 面 | 结果 |
|---|---|
| 面板挂载 | 插件详情页配置区一份实例（`.dshh-mount`=1），tab 条 `总览/审计/预算/市场` 齐全，console 无致命 |
| 目录 | 20 行，`详情` + `安装预览` 双按钮，状态行「条目: 20 · 来源: 1 · 缓存: 14m」 |
| 搜索 | 子串过滤生效（20 → 9，`pdf/xlsx` 因描述含 "charts" 命中，符合「搜名字或描述」口径） |
| 详情 | `academy-guide` 的 SKILL.md 正文渲染出来 |
| 预览 | 4 文件 + `warnings=[]` + `确认安装/取消`；**盘上前后零变化**（`skills` 目录都还没被创建）—— 零写盘铁律在真机成立 |
| 异步安装 | 进度行「安装进行中」与「取消安装」按钮都出现过；收尾后已装区 1 行 + 「安装完成」，目录行徽章 `ok/20KB/已安装` 且预览按钮**禁用** |
| 检查更新 | 按钮先变「检查中…」并禁用，徽章最终是 **`latest`**（不是「可更新到」）—— `sameCommitSha` 那条真机修正在 UI 上钉死 |
| 卸载 | 两步生效；盘上连 `templates/` 子目录一起删净（`skills` 根为空）、台账 `installs: []`；界面 **257ms** 收敛（已装区空 + 目录行预览按钮恢复可用） |

**GUI 独有的缺陷（单测/HTTP 冒烟都盖不到）**

1. **卸载上膛后按钮文案是「确认安装」**（`renderInstalls` 复用了 `marketConfirmYes`），tooltip 才是「再点一次确认卸载」。
   面板测试当初断言的就是「等于 `t.marketConfirmYes`」，所以测试是**把 bug 钉死了**（契约测试钉住缺陷的又一例）。
   修法：新增 `marketUninstallYes`（10 语）并把该处文案换掉；顺带把已装区行首 `displayName` 与 `name` 重复显示（「algorithmic-art algorithmic-art @ …」）一并收干净。
2. 取证环境注记：该保留格在取证期间被**另一个会话重启**（pid 53824 → 56404），`browser-probe --farm` 取 start.log 里**首个** token match，正好撞上日志被 `'w'` 截断的窗口 → 报「找不到 token URL」。
   绕过：`.tempscript/gui-run.mjs` 取**尾条**横幅并以绝对 URL 传入。另：web 端有长连接，默认 10s 的 `loadEventFired` 预算必然吃红，需 `--timeout 30000`。
3. 一次 20s 的「界面不收敛」观测（`gui-g1`）**不可复现**：同一操作重测 257ms 收敛，服务端逐端点计时全部 <30ms（uninstall 20ms / installs 20ms / catalog 6ms 命中）。
   该次红落在格子被外部重启的时间窗内，**判为取证污染，不记为产品缺陷**；若后续再见到，需要带着 `console` 与 `pid.json` 时间戳一起取证再下结论。

### §10 追加（rc.3 复核当日，2026-12-06）

- **`raw.githubusercontent.com` 对本机 ECONNRESET**（`api.github.com` 同期 200），市场线所有远程条目抓取因此 502 `fetch-failed` / `bundle-incomplete`。
  这是外部网络侧，不是插件缺陷；插件按 rc.1 的判定**拒绝残缺落盘**（同一仓库先后三次失败卡在不同文件，正是「不静默降级」该有的表现）。
- 文案复核因此改走**种台账**：`upsertInstall()` 造一条 `displayName === name`、带 `templates/note.txt` 的记录并落盘 → UI 读文案 → `/market/uninstall` 清干净。
  边界要写清：**这只能作证 UI 文案与行首渲染，不能作证端到端安装**（端到端证据在 rc.2 那轮已取，见上表）。
- 取证脚本沉淀在 `.tempscript/gui-*.json` / `gui-run.mjs`（取 start.log **尾条** token 横幅，绕开 `--farm` 取首条撞日志截断的坑）。

### §10 追加二（desktop profile 装机，2026-12-06）

- 装机 `0.9.0-rc.3` 到真实 desktop profile：手工 pnpm 链一次过，V6a 五个关键文件与本地构建逐字节一致，bundles/deps 各 51 项零增减（pnpm 报的 `-59` 是传递依赖剪枝，不是删插件）。
- **`--prefer-offline` 会拿陈旧 packument**：首次 install 直接 `ERR_PNPM_NO_MATCHING_VERSION`，并回说 `rc: 0.6.1-rc.9`（实际 npmjs 已是 `0.9.0-rc.3`）。这不是传播延迟，是本地缓存；去掉该标记即通。刚发版的 rc 装 desktop profile 时**不要带 `--prefer-offline`**。
- **缺口：面板没有加源入口**（详见 task_3.7）。两次取证（农场格 + desktop）都靠脚本写 `sources.json` 才让市场区有内容，属于我把缺口盖住了。
- **`raw.githubusercontent.com` 对本机间歇重置**（node 三次 1 成 2 败，curl 23s 超时），`api.github.com` 稳定。后果：目录浏览稳，**详情/预览/安装会随机 502**（`fetch-failed` / `bundle-incomplete`）。这是网络侧；插件按 rc.1 判定拒绝残缺落盘，行为正确。用户侧检查界面时要预期「预览多点几次才出」。

### §10 追加三（面板首屏死锁与工具链断裂，rc.4，2026-12-06）

- 症状「市场一直加载中 / 总览说没有技能但**不报错**」的根因不在后端：diag 有 `market-catalog ok:true`、宿主 3352 直连 `/dsh-skill-harbor/api/list` 200 带条目、渲染进程 DevTools 亲自 `fetch` 也是 `200 / 195ms`。**数据拿得到，是渲染侧把唯一一次机会用掉了**：`marketLoaded` 闸门写在 `await` 之前，而 `market.load()` 内部 try/catch 自吞异常从不抛出 → 抢跑失败一次即永久关闭。教训：**一次性闸门只能在「拿到事实」后置位**，被调方吞异常时 `await` 之后置位等于没闸门。
- 我先前两个判断都被证据推翻，记录以免复犯：① 「抓取无超时」错 —— `fetch.js` 一直有 `FETCH_TIMEOUT_MS = 20_000` + AbortController；慢是 `for` 里逐个 `await fetchJson`（23 次串行）。② 「渲染进程拿不到数据」错 —— DevTools 一行探针直接 200。
- **工具链断裂（本版最大收获）**：`scripts/build-client.mjs` 是「丢 import 行 + 按拓扑序拼模块体」的内联器，头注释声称支持 `import { a as b }`，实现只解析（记 `{imported, local}`）**从不发出 `const local = imported`** → 产物有使用无声明 → 装机即 `ReferenceError`，被 useEffect 吞掉表现为设置面白板。src 侧单测跑原生 ESM 原生认别名，`apply` 期契约测试又不调 `createPanel` → 358 全绿照炸。修了两层并做**双重置验证**（把别名发射与别名闸同时哑掉，产物冒烟仍报 `ReferenceError` 变红）。纪律：自研打包脚本的「声称支持」不算证据，**产物必须自己执行一次**。
- 宿主会在启动时重写 profile 的 `package.json` / `pnpm-lock.yaml`（CRLF→LF、体积变化）。比对装机状态时不能把这当成人为改动；本次装机后 `crlf=0` 即此现象。
- `pnpm install --prefer-offline` 会拿**陈旧 packument**（回说 `rc: 0.6.1-rc.9`）→ 刚发版必须去掉该标记。这不是 npm 传播延迟：有明确失败信号才展开诊断。

### §10 追加四（内置源盘点与首屏预算，rc.5，2026-12-06）

- 盘点口径：`api.github.com` 取 default branch 的 40 位 HEAD sha，再喂给**本插件自己的** `githubAdapter.list()`（manifest 优先、`git/trees?recursive=1` 回落）数条目。`ADAPTER_LIMITS.listEntries=200`、`manifestPaths=['.dsh/skills.json','skills.index.json']`；顶层裸 `SKILL.md` 与隐藏目录不算条目 —— 按这个筛，不按「有没有 README 说自己是 skill 仓」。
- 实测（sha 即内置表钉的值）：`anthropics/skills@c82f95bc9d46` 20 条（GitHub 未识别 SPDX）｜`obra/superpowers@22f0b463e7a5` 15 MIT｜`mattpocock/skills@f72828b19631` 40 MIT｜`addyosmani/agent-skills@57d90c8b288b` 26 MIT｜`JuliusBrussee/caveman@c1b12c1771c2` 28 Apache-2.0。排除：`Shubhamsaboo/awesome-llm-apps`（7 条，主体是应用示例）、`Graphify-Labs/graphify`（3 条，默认分支是 `v8`）。未认证配额当时剩 20/60 —— 盘点脚本必须封顶候选数，否则第二遍就只拿得到 403。
- 第一版盘点**十个树读取全 404 是我 URL 少了 `/repos` 前缀**，不是仓库不存在：把工具错误读成外部事实前，先跑一次已知能通的对照（这里用 rc.0 就钉过的 `anthropics/skills` 做基准，sha 回读一致才判其余有效）。
- 首屏提速的三条实测依据：单源强制刷新 **60.3s / 23 次抓取**，命中缓存 **11ms / 20 条**；`raw.githubusercontent.com` 对本机间歇 ECONNRESET（node 三次 1 成 2 败、curl 23.7s 超时），`api.github.com` 稳定。所以 ① 源内并发（4 路）② 首屏最多 2 个未缓存源 ③ 超时分级（首屏 30s / 刷新与单源 120s）都是必要的，缺一就退化成「永远加载中」。
- 种源挂载点选 `registerRoutes` 而不是 `apply()` 的实证理由：`provider-contract.test.mjs:318` 与 `phase5b-inject.test.mjs:41` 都拿**假 ctx 直调 `apply`**，config 缺 `dshHome` 时 `normalizeConfig` 会回落真实 `~/.dsh` → 跑一次 `npm test` 就把内置源写进开发机。跑完 rc.5 全量单测后复核：真实 `sources.json` 仍 1 条、mtime 未变。

### §10 追加五（拖入区空下拉的三条成因，rc.6，2026-12-06）

- **`hidden` 属性会被作者样式废掉**：`dropzone.js` 一直用 `node.hidden = true` 隐藏控件行，但同一个 style 标签里有 `.dshh-drop-row { display: flex; … }`。CSS 层叠里**作者样式表的 display 声明永远压过 UA 样式表的 `[hidden]{display:none}`**（与特异性无关），于是控件恒可见。真机表现就是用户截图那句「目标根 方式 空」。修法：`.dshh-root [hidden] { display: none !important; }`。纪律：凡用 `hidden` 控可见性，且该元素命中了带 `display` 的作者规则，就必须补 `[hidden]` 兜底。
- **`setRoots` 是死 API**：`createDropzone` 的 `deps.roots` 从未被传（`panel.js` 只传 `{api, t, refresh}`），导出的 `setRoots()` 全仓零调用，且 `/list` 回包压根没有 roots 字段 —— 三层同时断，所以「目标根」下拉只能靠预览结果的 `placement` 填，未预览前必然为空。现 `/list` 增返 `roots:[{source,path,rank,writable}]`（`snap.roots` 已在内存里，零额外 IO），`fetchOverview()` 里 `dropzone.setRoots(state.roots)`。
- **静默 return 的按钮 = 假面交互**：`doApply` 首行 `if (!state.preview) return` 让「应用」在没预览时可点而无任何反馈。现初始态与 `renderPreview` 都显式 `applyBtn.disabled`。同类的还有一条：输入框为空时点「解析」只写 `msg`（有反馈，保留）。
- 反证记录：五条修复逐条掐掉（CSS 规则 / setRoots 接线 / 初始禁用 / 空数组守卫 / /list roots 字段），对应测试各恰改变红；恢复后 `dropzone-ui` 6 例与 `integration-http` 全绿。
- Vault 线现状复核（只记账）：后端 `planAdopt/applyAdopt/rollback` + 4 条 `/vault/*` 路由齐全，`src/client/api.js` 有 4 个 `vault*` 方法，但 `src/client/**` 里**无任何调用方** → 面板无入口。与 task_3.7 同族。
