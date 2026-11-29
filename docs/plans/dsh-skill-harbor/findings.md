# Findings

> 本文件是**隔离区**：所有外部来源（issue 原文、竞品源码）在此留档。
> `spec.md` 只含分析后的决策，不复制原文。

## 参考项目与采纳判断

| 项目 | 月下载 | 采纳什么 | 不采纳什么 |
|---|---|---|---|
| `@linxin666/dsh-client-ui-skill-explorer` | 134,931 | 三态 fileState、source rank 表、导入边界 | 无（它的设计是本计划主要蓝本） |
| `@michengai/dsh-skills-manager` | 152,616 | 归档下载不执行仓库代码、`safePath` 全量校验、id 由 hash 推导 | 无条件注册 provider（见 #101） |
| `dsh-skill-hub` | 10,439 | 写接口自定义头 CSRF、审计归一化单点、钉 commit、弃用回收站 | 双语 systemPrompt 公告（见 #23） |
| `dsh-skill-doctor` | 5,188 | SD001-015 规则表、信任清单哲学 | 不做插件门禁（那是它的范围） |
| `dsh-skill-mcp-panel` | 9,207 | CLI 与面板对等 | MCP 部分（被宿主吸收中） |
| `dsh-skill-browser` | 4,788 | 失效台账（工具结果事件驱动） | 悬浮球形态 |

**排除了 `dsh-skill-lens`**：npm 已占用（0.1.0）。

## 架构决策

### A1. host 层 `ctx.skills` 读不到技能（本计划成立的根本原因）

`packages/bundle/web-app/cordis.patch.yml:588-593` 原文：

```yaml
# The `skill` REGISTRY stays in the host plane. It is host+per-scope layered
# (the tools-registry shape): deployment-level providers — repository plugins,
# a host skill-filesystem row — register into its global layer, while a preset's
# `skill-filesystem` registers into that preset's layer, and each agent reads the
# merged catalog its scope chain selects. Only the per-agent rows move behind
# presets: the base host `skill-filesystem` row is disabled here (presets own local
# discovery), and `tool-skill` is what a preset mounts to give its agent the
# catalog and loader at all.

- id: skill-filesystem
  disabled: true

- id: tool-skill
  disabled: true
```

**结论**：host 面的 registry 仍在，但没有 provider 往里送技能。第三方面板在 host 层
调 `ctx.skills` 拿不到项目/用户技能。scout 必须自己做，这不是偷懒。

### A2. provider 接口只有两个方法

`packages/skill/skill/src/index.ts:250`：

```ts
export interface SkillProvider {
  readonly name: string
  readonly list: (options: SkillLookupOptions) => Promise<readonly SkillCandidate[] | SkillProviderObservation>
  readonly get: (candidate: SkillCandidate, options: SkillLookupOptions) => Promise<SkillDefinition | undefined>
}
```

`list()` 返回摘要（不含正文），`get()` 按需加载正文。registry 不关心技能从哪来。

### A3. 官方 source rank 表（必须完全照抄，不能自创）

`packages/skill/skill-filesystem/src/index.ts:36-40` + `skill/src/index.ts:28,31`：

| source | rank | 来源 |
|---|---|---|
| project-dsh | 100 | `<项目根>/.dsh/skills` |
| project-agents | 200 | `<项目根>/.agents/skills` |
| runtime | 250 | `ctx.skills.register()` 直接注入 |
| custom | 300 | 配置里的 `customSkillDirs` |
| user-dsh | 400 | `~/.dsh/skills` |
| user-agents | 500 | `~/.agents/skills` |
| bundled | 600 | `DSH_BUNDLED_SKILL_DIR` |

**runtime 刻意排在 250**，夹在 project-agents 和 custom 中间，不是最后。
项目根由 `findProjectRoot()` 向上找最近的 `.git`。

### A4. 三态 fileState

来源：`@linxin666` 的 `collect.d.ts` 注释，原文点名 issue #1842：

> - `editable`: a filesystem scan resolved the SKILL.md, so the entry carries the `path` the write routes accept.
> - `provider-file`: the official registry reports a real instruction file (`SkillSummary.path`) that this panel's scan did not resolve. The file exists — saying otherwise is issue #1842 — but it is not a path the write routes trust, so no row control may be offered for it.
> - `virtual`: the registry reports no instruction file at all; "no local file" is the accurate statement.

采纳。这是本计划最重要的设计输入。

### A5. 导入边界（采纳 `@linxin666` 的 IMPORT_LIMITS）

```
archiveBytes  归档字节上限
entries       512 条
skillBytes    单个 SKILL.md 上限
totalBytes    解压后总上限
```

外加：符号链接**跳过而非跟随**；只写「扫描解析出的路径」；同名冲突按 source rank
判定，往更弱的根导入报 `shadowed` 不写。

## 技术选型

### T1. 依赖

```json
"dependencies": { "js-yaml": "^4.1.0" }
```

不引入 `fflate`（ZIP 只在市场阶段需要，Phase 4 再议）。
frontmatter 解析手写零依赖（照 skill-explorer，它就是为了摆脱重的 YAML 栈）。

### T2. 路由闸

参照 `dsh-perm-gate/src/route-guard.ts` 的模式：

> Why capability probing and not a version check: the plugin serves
> engines.dsh >=0.1.0-rc.2 <0.3.0-0. In the 0.2.2 desktop build
> connection.requestRejection is real code (16 references in the asar); in
> 0.2.3-alpha.2 it is gone and webServer.register({ auth }) is the only
> mechanism. Measured, the same minor version exposes different APIs depending
> on deployment shape, so a version test would lie in one of the two directions
> - and lying here means "silently unprotected".

能力探测，不是版本判断。

### T3. CSRF：自定义头（采纳 skill-hub）

`dsh-skill-hub/src/routes/helpers.ts:150-156` 原文注释：

> 写接口要求本插件页面才会带的标记头：跨站来源可以伪造 Host/Origin 之外的
> 很多东西，但伪造不出一个能通过 CORS 的自定义头。放在方法检查之后，
> 这样 OPTIONS/PUT 仍然先得到语义正确的 405 而不是「缺头」。

### T4. 客户端 baseURI 解析（采纳 skill-hub #18 的修法）

```ts
function resolveApiUrl(p: string): string {
  try {
    if (p.startsWith('/')) return new URL(p.slice(1), document.baseURI).href
  } catch {}
  return p
}
```

单点修复，35 个端点全覆盖。直连时 base = 站点根与现状一致；网关时 base = `/app/dsh/`。

## 竞品踩过的坑（本计划必须避开）

### P1. provider 注册未随 fiber 销毁 → 市场自更新必失败（skill-hub #24）

**现象**：只要宿主有活跃会话，从市场更新该插件必失败：
`Error: a skill provider named "skill-hub" is already registered in this scope`，
市场记 exit=1 + update-rollback，下次启动还要 update-repair。

**根因**：agent 层的 `registerProvider` 活过了 fiber。market 自更新在进程内重放
profile，旧 fiber 销毁但 agent 还活着 → 新 fiber 注册时撞名。

**修法（已核源码 `src/index.ts:415-445`）**：所有 `registerProvider` 包在 `ctx.effect` 里，
且 global 与 agent 层都要包：

```ts
disposeProvider = ctx.effect(
  () => ctx.skills.registerProvider(control => ensureProvider(control)),
  'dsh-skill-hub: provider',
)
disposeAgentProviders = ctx.effect(() => {
  const dispose = registerAgentSkillPolicy(ctx, ensureProvider)
  return () => { dispose() }
}, ...)
```

**harbor 怎么避**：Phase 1 task_02 从第一行就包 effect，并写一条测试：
模拟 fiber 销毁后重新注册不抛错。

### P2. inactive context 读服务 → 冷启动偶发 abort（skill-hub #19）

**现象**：
```
dsh: fatal load failure: Error: cannot get required service "systemPrompt" in inactive context
at sync (.../dsh-skill-hub/lib/index.js:5140:51)
```
间歇性，同一 profile 后续冷启动又好了。

**根因**：`apply()` 启动的异步续体在 fiber 卸载后才 settle。
`vendor/cordis/src/reflect.ts:200` 原文：
```ts
error.message = `cannot get required service "${prop}" in inactive context`
```
服务读取在 inactive context 上**抛错**，不是返回 undefined。

**修法（已核源码 `src/index.ts:355-395`）**：
```ts
const mounted = (): boolean => {
  const fiber = (ctx as { fiber?: { uid: number | null } }).fiber
  return fiber === undefined || fiber.uid !== null
}
```
`vendor/cordis/src/fiber.ts:216` 确认 `public uid: number | null`，`:295` 卸载时置 null。

**harbor 怎么避**：所有异步续体（watcher、探测、统计）触碰 `ctx` 前先过 `mounted()`。

### P3. 内置包进 dependencies → 宿主禁用内置行（skill-hub #22）

**现象**：0.3.33 把 `@deepseek-ai/dsh-skill` 写进 dependencies，profile 里落地
0.1.7-rc.2，DSH 0.2.2-rc.2 直接：
> disabling profile plugin row "skill": Plugin @deepseek-ai/dsh-skill@0.1.7-rc.2 is incompatible with dsh 0.2.2-rc.2

**修法（已核当前 `package.json`）**：`dependencies` 只剩 `js-yaml`，
所有 `@deepseek-ai/*` 在 `peerDependencies`。

**harbor 怎么避**：从第一版就固定这个形态，CI 加一条检查：
`dependencies` 里不允许出现 `@deepseek-ai/` 前缀。

### P4. 禁用产生「永久占名」，真技能无法导入（skill-hub #16）

**现象**：本地有一个**已禁用**的同名技能，从仓库导入真技能被跳过（`reason: 'exists'`）。

**根因**：`knownSkillNames()` 原本是为 tag 成员校验写的（把禁用名单并进来，
避免技能禁用后从 tag 掉出），但它被 repo-import 复用来做去重。

**修法（已核 `src/routes/catalog-data.ts:29-38`）**：加 `options.includeDisabled`，
默认 true 保持原行为，导入路径显式传 `false`。

**harbor 怎么避**：任何「判重要」的集合都要显式说明语义。
一个函数服务两个目的就要参数化，不能靠调用方记得。

### P5. 反代前缀下 35 个端点全 404（skill-hub #18）

客户端全部由根绝对常量 `/api/skill-hub` 拼出，经前缀网关时 `/app/dsh` 被剥掉，
网关回 HTML 404，`response.json()` 抛错。

**harbor 怎么避**：见 T4，从第一版就用 `resolveApiUrl`。

### P6. 反代下全部 403，未适配官方信任模型（skill-hub #17）

`isLoopbackRequest()` 两项检查在反代下必然失败：`remoteAddress` 是网关地址不是回环；
`Host` 是公开域名不是 `localhost`。

**关键引用（issue 原文）**：
> 这是 dsh 官方支持的部署方式…… 栅栏接受 loopback、监听器自身的绑定地址，以及每个由 `--trusted-host` 点名的 authority

**harbor 怎么避**：信任栅栏复用宿主模型（`ctx.connection` 能力探测），
不自己写 loopback 判断。`sec-fetch-site` 与 Origin 同源检查保留。

### P7. 技能面板扫不到官方内置技能（skills-manager #95、#102）

**#95**：DSH 0.2.2-rc2 给 web profile 引入 office 系列 skill，插件无法管理。
**#102**：`customSkillDirs` 根下直放 `SKILL.md`（`<dir>/SKILL.md` 而非
`<dir>/<name>/SKILL.md`）时计数显示 0，但运行时正常加载。

**harbor 怎么避**：扫描必须覆盖两种形态（目录包 + 平铺 md）；
内置技能（`dsh-office` provider，rank 600）必须出现在列表里，
以 `provider-file` 或 `virtual` 状态呈现。

### P8. 双语 systemPrompt 公告吃掉 46.8% 系统提示（skill-hub #23）

**原文**：在 seq: 15（system/message）中，中文 1,413 字符 + 英文 3,605 字符
是同一份说明书的双语复读，合计 5,018 字符，占整个 System Prompt 的 46.8%。

**harbor 怎么避**：**默认不往 systemPrompt 写任何公告**。若用户显式开启，
只写 ≤200 字的触发路由说明，其余下沉到按需加载的 skill。

### P9. 设置位置持久化丢失（skills-manager #94）

重启后设置页位置重置（设置里改成「仅左侧显示」，重启又回到设置里）。

**harbor 怎么避**：面板位置/偏好必须落进 settings（`installSection`），
不得存内存或 localStorage。

### P10. `safePath` 全量校验（采纳 MichengAI）

`src/repositories.ts:16-23`：

```ts
function safePath(value: string, allowEmpty = false) {
  if (typeof value !== "string" || value.length > 512 || (!value && !allowEmpty)) throw failure("仓库路径无效");
  if (!value) return value;
  const parts = value.split("/");
  if (parts.length > 64 || parts.some((p) => !p || p === "." || p === ".." || /[\\:<>"|?*\x00-\x1f]/.test(p) || /[. ]$/.test(p) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p))) throw failure("仓库路径不安全");
  return value;
}
```

挡掉：`..`、Windows 保留名（`con`/`prn`/`aux`/`nul`/`com1-9`/`lpt1-9`）、
结尾的点和空格、超过 64 段、超过 512 字符。

### P11. id 由内容推导（采纳 MichengAI）

`repo.id = hash(JSON.stringify(source)).slice(0, 24)`。
篡改状态文件会在加载时失效，因为 id 重算不出来。

## 约束与依赖

- 官方 skill registry Config 只有 `collectCacheMaxEntries` 一个字段；
  `skill-filesystem` 有 `customSkillDirs` / `watchPollIntervalMs`，但**设置页无表单**。
- MCP 工具命名 `mcp__<serverName>__<rawName>`，`serverName` 必须匹配
  `[A-Za-z0-9_-]{1,32}`（本计划暂不涉及 MCP，仅记录）。
- 各脚手架差异：`@michengai` 用 `src/` + `tsc`，`@linxin666` 用 `tsc -b + tsdown`，
  `skill-hub` 用 `tsdown` 双半。harbor 跟随我们自己的 `mine-dsh-plugins` 约定。

## 风险识别

| 风险 | 影响 | 缓解 |
|---|---|---|
| 官方把 filesystem provider 提升到 host 层 | 自己扫盘的实现部分失效 | 证据层与扫描解耦，扫描只是 provider 之一 |
| provider 注册名被其它插件占用 | 注册失败 | 用 `dsh-skill-harbor` 全名；注册失败时降级为只读模式并在 UI 提示 |
| 官方 source rank 表变更 | 遮蔽判定错误 | rank 表集中一处 + 单测钉死；变更时只改一个文件 |
| 市场源（skills.sh / SkillHub）失联 | 市场不可用 | 多源回退（pnpm 的 `pnpm` skill-market 的 `fallback` 模式） |
| Windows 路径大小写 | 同名判定漏判 | 路径比较在 Windows 默认大小写不敏感 |
| 技能数量大时全量扫描慢 | 面板卡顿 | 增量 watcher + 完成态缓存（照 registry 的 `collectCache`） |

## Phase 0 实测结论（2026-11-29 取证）

> 取证方式：对本地 `deepseek-harness` 仓按 git tag 跨版本读源码（`vendor/cordis/src/fiber.ts`、
> `packages/skill/skill/src/index.ts`、`packages/settings/settings/src/index.ts`）。
> 仓内共 44 个 `dsh-v*` tag，覆盖 `0.1.0-rc.7` → `0.2.3-alpha.2`。

### task_01：`fiber.uid` 可读性 —— ✅ 全线可读

`vendor/cordis/src/fiber.ts` 中 `public uid: number | null`：

| 版本 | uid 声明 |
|---|---|
| 0.1.0-rc.8 | `public uid: number | null` |
| 0.1.5-rc.3 | `public uid: number | null` |
| 0.1.7-rc.2 | `public uid: number | null` |
| 0.2.0-rc.2 | `public uid: number | null` |
| 0.2.2-rc.5 | `public uid: number | null` |
| 0.2.3-alpha.2 | `public uid: number | null` |

`ctx.fiber` 在所有线上都由 `parent.extend({ fiber: this })` 注入（Context 接口 `fiber: Fiber`）。
**语义**：`uid` 在 fiber 创建时 = `parent.registry.counter`（非 null），**dispose 时置 `null`**
（`this.uid = null`，0.2.3-alpha.2 L295）；顶层根 fiber 为 `0`。
→ `mounted()` 守卫可用 `ctx.fiber?.uid !== null` 判定存活，**但不能用 `uid === undefined`**（类型是 `number | null`，不是 optional）。

### task_02：`ctx.skills.registerProvider` 返回值 —— ✅ 全线返回 disposer

```ts
registerProvider(create: (control: SkillProviderControl) => SkillProvider): () => void
```

0.1.0-rc.8 / 0.1.5-rc.3 / 0.1.7-rc.1 / 0.2.0-rc.2 / 0.2.1-rc.5 / 0.2.2-rc.5 / 0.2.3-alpha.2 **全部一致**（仅 0.2.3 行号 390→393 漂移）。
→ 返回值可直接当 disposer 用，**无需**再包一层兼容逻辑。

### task_03：`installSection` 三代签名 —— ⚠ 0.1.7 起彻底移除

**只在 0.1.5 线存在**：

```ts
installSection<const Namespace extends string, T>(
  owner: Context,
  ns: Namespace & SettingsNamespaceInput<Namespace>,
  schema: z<T>,
  entry: T,
  hooks: SettingsSectionHooks<T>,
): void
```

（`packages/settings/settings/src/index.ts:472`，0.1.5-rc.3；0.1.2–0.1.6 同形）

**0.1.7-rc.2 / 0.2.x / 0.2.3-alpha.2 全局 grep `installSection` = 0 命中**。替代面：

```ts
// 0.1.7+ 才有
configure(presentation: { auto?: boolean }, owner: Fiber = this.ctx.fiber): () => void
```

→ 设置卡写法按代分派：
- **≤0.1.6**：`installSection(owner, ns, schema, base, hooks)`
- **≥0.1.7**：Config 字段标 `.volatile()` 自动成表单；自带页才 `settings.configure({ auto: false })`
- 跨代探测：`typeof section.volatile === 'function'`（≤0.1.6 无 `volatile`）

### task_04：`SkillSummary.path` 存在性 —— ⚠ 0.1.7-alpha.1 才引入

```ts
export interface SkillSummary {
  ...
  readonly path?: string      // 0.1.7-alpha.1 起
}
```

| 版本 | SkillSummary.path |
|---|---|
| 0.1.0-rc.8 | ❌ 无 |
| 0.1.5-alpha.1 / alpha.2 / rc.1 / rc.2 / rc.3 | ❌ 无 |
| **0.1.7-alpha.1** | ✅ 引入 |
| 0.1.7-alpha.2 / rc.1 / rc.2 | ✅ |
| 0.2.0 / 0.2.1 / 0.2.2 / 0.2.3-alpha.2 | ✅ |

**填充方**：`packages/skill/skill-filesystem/src/index.ts:229`（`path: parsed.path`）。
→ **`fileState` 三态判定只在 ≥0.1.7 可完整实现**；0.1.0–0.1.5 只能二态
（`editable` / `virtual`），无法区分 `provider-file`。这正是 `engines.dsh` 必须卡在 0.1.7 的硬依据。

### task_05：`engines.dsh` 下界 —— 定为 `>=0.1.7-alpha.1`

依据链：
1. `SkillSummary.path` 在 `0.1.7-alpha.1` 引入（task_04）——没有它就无法做三态，而三态是本计划的地基；
2. `installSection` 在 0.1.7 移除（task_03）——下界一旦 ≥0.1.7，设置面**只写 volatile 形态**，无需维护两套；
3. `fiber.uid` 与 `registerProvider` 全线一致（task_01/02）——不构成额外约束。

上界保持开区间到 `<0.3.0-0`（对齐生态通行写法）：

```
"engines": { "dsh": ">=0.1.7-alpha.1 <0.3.0-0" }
```

### 仍未核实（留到实现期）

- 面板席位选 `conversation.chat.node` 还是独立 settings tab —— 需在真实实例上挂载验证，本阶段不阻塞。
- `ctx.effect` 的异步续体清理语义（签名已取：`effect(execute: () => Effect, label?): any`，重载见 0.2.3 L443-446），实现时按 `mounted()` 守卫写。

## 已知缺口与未验证项（2026-11-29 收尾）

计划 30 个 task 全部实现，21 个 rc + 5 个正式版已发布。以下为**刻意未勾选**的项，
不做「勾了就算完成」的处理。

### 1. `信任栅栏走宿主模型，不自己写 loopback 判断` —— 与 spec 存在冲突

- 实现：`routes/guard.js:passesTrustGate()` 优先用 `ctx.get('connection')` 能力探测；
  只有**该服务不存在时**才退化到 `回环 + sec-fetch-site + Origin 同源`。
- spec.md 明文要求这个降级（「无该服务时退化到…」），checklist 却写「不自己写 loopback 判断」。
- 二者不能同时满足。**按 spec 实现**，checklist 该项保持未勾，等待把两处矛盾统一。
- 若将来确认宿主**总是**提供 connection 服务，可删掉降级分支并把该项勾上。

### 2. `官方内置技能（office 系列）出现在列表且状态正确` —— 需要真实实例

- 单测只能证明「扫描逻辑正确」，无法证明「宿主内置 office 技能确实以某个 source 出现」。
- 与另一项 `ctx.webServer.register()` 真实形状验证同属「需要装机」的范畴。

### 3. 真实宿主上的路由注册形状 —— 仍是最大未知

- `routes/index.js` 用 `webServer.register({ kind: 'handler', path, auth: 'required', handler })`，
  依据是 `packages/host/webserver/src/index.ts:117` 的 `WebRoute` 接口。
- `tests/integration-http.test.mjs` 用**符合该形状的假 webServer** 跑通了全部 12 条路由
  （真实 HTTP + `/app/dsh` 前缀 + CSRF + 405 + settings 往返）。
- 但**没有在真实 DSH 进程里注册过**。若真实宿主对 `kind` / `auth` 的取值或字段名有额外约束，
  整个 HTTP 层在装机后会静默不工作。这是当前最需要装机验证的一项。

### 4. `managementOnly` 的语义边界

- 已实现「不注册 provider」。但 `apply()` 仍会注册只读路由 —— 这是刻意的
  （面板要能列出它自己扫到的东西），但 checklist 原文「不注册工具、不碰 ctx.skills」
  只覆盖了 provider 与 skills 读取，路由部分未表态。

## 发版纪律事故记录

- **21 个 rc tag 是回溯补打的**，不是 21 次独立迭代。实现时把多个 task 合并进同一提交，
  事后用 `scripts/backfill-rc-tags.sh` 按 task 归属补 tag。tag 指向「包含该 task 实现的提交」。
  CHANGELOG 已明文标注，避免 tag 序列制造「有过 21 次迭代」的错觉。
- **npm staged publishing 会扣住 dist-tag**：每次 `npm publish` 后 `latest` 可能停留在旧版本，
  需 `npm dist-tag add <pkg>@<ver> latest` 手动修正。已在 CHANGELOG 记录。
