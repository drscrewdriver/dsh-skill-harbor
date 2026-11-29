# Changelog

## 0.0.1 — 2026-11-29

首个发布版本：**基础骨架**（不含技能发现/管理业务逻辑）。

- 宿主半 `src/index.js`：`apply(ctx, config)` 空壳，导出 `name`
- 客户端半 `src/client.js`：以包名 `dsh-skill-harbor` 注册 `__ModuleLoader__`
- 清单：`package.json`（`dsh.bundle.patch` / `dsh.client`）、`dsh.plugin.json`、`cordis.patch.yml`
- 零依赖构建 `scripts/build.mjs`（`npm run build` → 复制到 `lib/`）
- 规划文档镜像于 `docs/plans/dsh-skill-harbor/`（spec / tasks / checklist / findings）

> 注：npm 首次发布经 staged publishing 审核，先落 `0.0.0-stage` 占位后再放行 `0.0.1`。
