# Changelog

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
