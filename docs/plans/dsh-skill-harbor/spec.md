# Spec: dsh-skill-harbor（技能港湾）

> **规划版本 单节点 / 1** ｜ 计划 `dsh-skill-harbor`
> **包名**：`dsh-skill-harbor`（npm 已验未占用，2026-11-28）
> **发布粒度**：每个 phase 一个中版本，每个 task 一次 rc。
> **版本线**：`0.0.0` → `0.1.0`（Phase 1）→ `0.2.0`（Phase 2）→ `0.3.0`（Phase 3 = MVP）→ `0.4.0`（Phase 4 = 市场）。
> **本计划不改动任何其它计划。**

## 需求

DSH 官方没有技能管理界面。`packages/skill/` 五个包全部是 host 侧，无 client 半，
唯一带 UI 的 `dsh-client-ui-skill` 只是 `/` 手势的补全源与调用卡片。

结构性根因（已核 `packages/bundle/web-app/cordis.patch.yml:588-593`）：

```yaml
- id: skill-filesystem
  disabled: true      # host 层关掉
- id: tool-skill
  disabled: true
```

技能发现被下放到 preset（agent scope）层，**host 面的 `ctx.skills` 读不到项目/用户技能**。
这不是设计偏好，是所有第三方面板必须自己扫盘的唯一原因。

本插件要回答一个别人没有正面回答的问题：

> **这个技能到底在哪、谁在遮蔽谁、模型收没收到？**

四类需求：

1. **证据层（P0）** — 任意技能可回答：物理路径、来源层级、rank、
   文件状态三态、是否被同名更高 rank 遮蔽、占多少字符预算。
2. **本地管理（P1）** — 启停、编辑、删除、导入。所有写操作只能落在证据层
   解析出的真实路径上，拒绝任意路径。
3. **预算与审计（P2）** — 渐进披露第一层（name + description + whenToUse）
   的字符账；安装前隐藏字符/管道执行检测。
4. **市场（P3）** — 钉 commit 的仓库源安装，装之前就知道会落到哪层。

## 技术方案

### 分层

```
src/
  collect/
    roots.ts        根目录枚举（6 个约定根，含 rank 表）
    frontmatter.ts  零依赖 frontmatter 解析
    observe.ts      SkillObservation 组装（证据层的核心）
    shadow.ts       同名遮蔽判定
  provider/
    harbor.ts       ctx.skills.registerProvider 实现（list + get）
    lifecycle.ts    fiber 绑定与销毁（防 #24）
  routes/
    guard.ts        统一路由闸（全插件唯一入口）
    list.ts / read.ts / set-enabled.ts / create.ts / update.ts / delete.ts / import.ts
  audit/
    normalize.ts    唯一文本归一化函数（所有入口共用）
    rules.ts        阻断级 + 警告级规则
  budget/
    announcement.ts 字符预算计算
  market/
    source.ts       仓库源模型（ref + commitSha）
    fetch.ts /
    install.ts
```

### 证据层数据结构（本计划的地基）

```ts
export type SkillFileState = 'editable' | 'provider-file' | 'virtual'

export interface SkillObservation {
  name: string
  description: string
  whenToUse?: string
  /** 来源层级：project-dsh / project-agents / custom / user-dsh / user-agents / bundled / runtime */
  source: string
  /** 官方优先级，数字小者胜 */
  rank: number
  /** 物理路径，仅 editable 有 */
  path?: string
  fileState: SkillFileState
  /** 被同名的哪个 source 遮蔽了；undefined = 未被遮蔽 */
  shadowedBy?: { source: string; rank: number }
  /** 是否真能被模型看见 */
  modelInvocable: boolean
  /** 渐进披露第一层的字符数 */
  announcementChars: number
}
```

**三态定义（照抄 skill-explorer 的正确做法，不照抄它的名字）**：

| 状态 | 含义 | 允许的操作 |
|---|---|---|
| `editable` | 自己扫到了 SKILL.md | 读/写/删/启停全开 |
| `provider-file` | registry 报有文件但自己扫不到 | **只读**，不给任何写按钮 |
| `virtual` | registry 报根本没有文件 | 只读，「无本地文件」是准确陈述 |

**为什么要三态而不是二态**：二态会逼你在「文件存在但不可写」时二选一，
两种选择都是错的——说「没有文件」是撒谎，给写按钮是漏洞。

### 路由闸（全插件唯一入口）

所有路由经 `guardedRegister()`，顺序固定：

1. **信任栅栏** — 复用宿主 `/api` 的信任模型（`ctx.connection` 能力探测），
   无该服务时退化到「回环 + `sec-fetch-site` + Origin 同源」
2. **方法检查**（在 CSRF 头之前，让 OPTIONS/PUT 得到语义正确的 405）
3. **CSRF 头** — 写接口要求 `x-dsh-skill-harbor: 1`。跨站表单可用
   `text/plain` 发 POST 绕过预检，但**设不了自定义头**
4. **JSON body**

### 客户端 API 出口

唯一 `fetch` 出口，且必须按页面 base 解析：

```ts
function resolveApiUrl(p: string): string {
  try {
    if (p.startsWith('/')) return new URL(p.slice(1), document.baseURI).href
  } catch {}
  return p
}
```

直连时 base = 站点根，与现状一致；带路径前缀的反代下 base = `/app/dsh/`，
请求保留前缀，网关剥前缀后应用照常收到 `/api/...`。

### provider 生命周期（防 #24）

```ts
// 所有 registerProvider 必须包在 ctx.effect 里
disposeProvider = ctx.effect(
  () => ctx.skills.registerProvider(control => ensureProvider(control)),
  'dsh-skill-harbor: provider',
)
```

**为什么**：market 自更新会在进程内重放 profile，旧 fiber 被销毁但 agent 还活着。
若 agent 层的注册活过了 fiber，新 fiber 注册时抛
`a skill provider named "..." is already registered in this scope`，更新随即回滚。

### inactive context 防御（防 #19）

```ts
const mounted = (): boolean => {
  const fiber = (ctx as { fiber?: { uid: number | null } }).fiber
  return fiber === undefined || fiber.uid !== null
}
```

所有从 `apply()` 启动的异步续体（定时器、探测、统计）在触碰 `ctx` 前必须
先过 `mounted()`。服务读取在 inactive context 上**抛错而非返回 undefined**。

### 依赖声明（防 #22）

```json
"peerDependencies": { "@deepseek-ai/dsh-skill": "...", "@deepseek-ai/dsh-host-webserver": "..." },
"dependencies": { "js-yaml": "^4.1.0" }
```

**宿主内置包一律 peerDependencies，绝不进 dependencies**。0.3.33 把
`@deepseek-ai/dsh-skill` 写进 dependencies，导致 profile 里落地 0.1.7-rc.2，
DSH 0.2.2-rc.2 直接禁用内置 skill 行。

### managementOnly 开关（采纳 #101）

```ts
/** true = 只保留管理面板，不注册 provider、不注册任何工具、不碰 ctx.skills 目录 */
managementOnly: z.boolean().default(false)
```

已有用户用宿主原生目录或第三方路由插件管理技能，只想留个本地管理界面。
默认 `false` 保持向后兼容。

### 市场

**不自建 registry。** 三个源各有性质：

| 源 | 性质 | 接入 | 风险 |
|---|---|---|---|
| skills.sh | 索引，`source` 是 `owner/repo` | 搜索拿 owner/repo，加入为仓库源 | 低 |
| SkillHub (`api.skillhub.cn`) | 技能库，有下载量/star | 直接 API | 依赖对方 |
| GitHub 仓库 | 归档 | 拉 zip，**commit 钉住** | 最高 |

**钉 commit 而非 tag 或分支**。源记录同时存 `ref` 与 `commitSha`：
更新检查比 commit 是否移动，同步是把仓库对齐到钉住的 ref。

### 市场安装审计顺序（固定不可调换）

1. **归一化** — 所有入口共用同一个函数。禁止「含 NUL 或解出 U+FFFD 就跳过文本规则」，
   那等于插一个 NUL 就能绕过全部规则
2. **阻断级** — 隐藏字符/编码伪装/体积超限，命中即拒绝
3. **警告级** — 管道执行/凭据路径/外传形状，展示不阻断
4. **落点判定** — 按 rank 判断会不会遮蔽；会遮蔽则报 `shadowed` 且**不写**

外传规则只看**结构形状**，不看域名：`curl -d @file` 是形状，`curl https://x` 不是。
枚举「可信来源命令」就是变相的 allowlist。

## 决策记录

| 选项 | 选择 | 理由 |
|---|---|---|
| 写 provider vs 自己扫盘 | **两者都做** | provider 管「我自己的」，registry 管「别人的」，合并才有完整视图 |
| 三态 vs 二态 fileState | 三态 | 二态在「有文件不可写」时两种答案都错 |
| 先市场 vs 先证据层 | 先证据层 | 没有落点判定，市场会装出「同名遮蔽但用户不知道」 |
| 自建 registry vs 聚合 | 聚合 | 三家都在做 registry，竞争无意义 |
| 钉 commit vs 钉 tag | commit | tag 可被移动，commit 不可 |
| 内置包依赖形态 | peer | #22 实证 |

## 约束

- **不改任何竞品仓库**，只读参考。
- 技能根的 6 个约定由宿主决定，不自创第 7 个。
- provider 注册名必须与其它插件不同（registry 全局唯一）。
- `engines.dsh` = **`>=0.1.7-alpha.1 <0.3.0-0`**（Phase 0 已核实，依据见 `findings.md`）：
  `SkillSummary.path` 在 0.1.7-alpha.1 引入（三态判定的地基），`installSection` 同版本移除。
- 设置面**只写 0.1.7+ 的 volatile 形态**，不为 ≤0.1.6 维护第二套（下界已排除老线）。
- Phase 3 之前不写任何代码。
- **MVP 边界 = Phase 0~3**。Phase 4（市场）不进 MVP。
