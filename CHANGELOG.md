# Changelog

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
