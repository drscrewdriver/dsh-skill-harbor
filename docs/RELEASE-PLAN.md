# 版本矩阵（RELEASE-PLAN）

> 这份文件回答一件事：**这一版包含哪些改动、每条改动属于哪个版本、这一版按什么节点发**。
> 它和 `docs/RELEASE.md` 的分工见 §4：RELEASE.md 是**流程手册**（不随版本变），本文件是**每版矩阵**（每版都变）。
> 节点顺序的真源在 `docs/RELEASE.md` §2；本文件只做「本版实例化」并回填实际值。

## 0. 基线快照（取证 2026-12-02）

| 项 | 值 |
|---|---|
| HEAD | `544d0e3 docs(release): 固化版本阶梯 / commit-tag 节点 / npm publish 与坏版本处置` |
| 本地 vs origin | 一致（`main...origin/main`，工作树干净） |
| 最新 tag | `v0.5.4` |
| `package.json` / `dsh.plugin.json` | 均 `0.5.4` |
| 测试条数 | 158 |

### R5 前值：dist-tag 快照（2026-12-02，`--registry https://registry.npmjs.org`）

```json
{
  "latest": "0.5.4",
  "rc": "0.5.3-rc.1",
  "next": "0.4.0-rc.4"
}
```

两个坏指针：`rc = 0.5.3-rc.1`（已 deprecate）、`next = 0.4.0-rc.4`（已 deprecate）。
留着等于给「装 rc / 装 next 的人」发已知坏的包 —— 本版必须挪走 / 删除。

## 1. 已发布记账（结论 + 证据，不复述过程）

| 版本 | 发布日 | tag | 交付一句话 | registry 现状 | 证据 |
|---|---|---|---|---|---|
| 0.4.0-rc.1 | 2026-11-29 | `v0.4.0-rc.1` | 市场源 | deprecate（客户端半未打包） | `npm view ...@0.4.0-rc.1 deprecated` |
| 0.4.0 | 2026-11-29 | `v0.4.0` | 市场（不进 MVP） | deprecate | 同上 |
| 0.4.0-rc.2 | 2026-11-29 | `v0.4.0-rc.2` | 回溯打标（同实现） | 从未发布到 npm | `npm view versions` 无此号 |
| 0.4.0-rc.3 | 2026-11-29 | `v0.4.0-rc.3` | 回溯打标（同实现） | 从未发布 | 同上 |
| 0.4.0-rc.4 | 2026-11-29 | `v0.4.0-rc.4` | 回溯打标（同实现） | deprecate | `dist-tags.next` 仍指着它 |
| 0.5.0 | 2026-11-29 | `v0.5.0` | watcher 增量 / 偏好持久化 / 规则包回灌 | deprecate | `npm view ...@0.5.0 deprecated` |
| 0.5.1-rc.1/2/3 | 2026-11-29 | 同名 tag | star 面板 v1→v3 迭代 | deprecate | — |
| 0.5.1 | 2026-11-29 | `v0.5.1` | star 面板 v3 收口（内联） | deprecate | — |
| 0.5.2 | 2026-12-02 | `v0.5.2` | webServer 改动态注入，修 0.5.1 `without inject` 崩溃 | deprecate | — |
| 0.5.3-rc.1 | 2026-12-02 | `v0.5.3-rc.1` | star 面板 v4 三动作描边胶囊 | deprecate；**仍占 `rc`** | `dist-tags.rc` |
| 0.5.3 | 2026-12-02 | `v0.5.3` | 面板 v4 收口 + client 半改 classic script + 补 Config | deprecate | — |
| 0.5.4 | 2026-12-02 | `v0.5.4` | **修发布件本身**：client 半内联成 classic script + `prepack` 闸 | **当前 `latest`，未 deprecate** | `npm view ...@0.5.4 deprecated` 为空 |

**结论**：0.4.0–0.5.3 全部因「client 半从未被打包」deprecate（升级指引 0.5.4+），不收回。
代码层面的修复在 0.5.4 已经发完 —— 0.6.0 **不能再把这些当新交付讲**。

## 2. 未落地改动 → 版本归属

| # | 来源 | 改动 | 用户可见 | 归属版本 | 走 rc |
|---|---|---|---|---|---|
| 1 | 0.5.4 遗留 | 真机启用 + 设置面三页签验证（desktop profile） | 否（验证动作） | 不单独占版本号，随 0.6.0 收口 | — |
| 2 | findings §2 | dist-tag 卫生：`rc` 挪到 0.6.0-rc.1、`next` 删除 | 否（装 rc 的人才受影响） | 0.6.0 发布后动作 | — |
| 3 | R3 / findings §4 | `.github/workflows/ci.yml`：push/PR 跑 build+test+lib diff+check-release | 否 | 0.6.0 | 是 |
| 4 | R2 | `scripts/check-release.mjs` 五查 | 否 | 0.6.0 | 是 |
| 5 | R1 | `docs/RELEASE-PLAN.md`（本文件） | 否 | 0.6.0 | 是 |
| 6 | R6 | `_tools/release-matrix.json` 本仓条目同步 | 否 | 0.6.0 | 是 |
| 7 | Should Pass | `docs/RELEASE.md` 增「与 RELEASE-PLAN.md 的分工」 | 否 | 0.6.0 | 是 |

**0.6.0 的定位**：发布工程版 —— 运行期行为无变化，只加发版闸门与版本矩阵。
CHANGELOG 首句必须写明这一点，否则升级者会当成「没生效」。

## 3. 0.6.0 节点表（已回填实际值，2026-12-02）

| # | 节点 | 命令 | 通过判据 | 实际值 |
|---|---|---|---|---|
| 1 | rc 版本号 | 改 `package.json` + `dsh.plugin.json` 为 `0.6.0-rc.1` | 两处一致 | `0.6.0-rc.1 / 0.6.0-rc.1` |
| 2 | CHANGELOG | 新增 `## 0.6.0-rc.1` 段（标「预发」） | 段落存在 | 已加，标题含「预发」 |
| 3 | 本地闸 | `npm run build && npm test && node scripts/check-release.mjs --version 0.6.0-rc.1` | 全绿 | 158/158 通过；check-release exit 0 |
| 4 | rc 提交 | `chore(release): 0.6.0-rc.1 — …` | 只含相关文件 | `a5e38cd`（6 文件 / +358 −2） |
| 5 | rc tag + push | `git tag v0.6.0-rc.1 && git push origin main && git push origin v0.6.0-rc.1` | tag 指向该 commit | `v0.6.0-rc.1 → a5e38cd`（**`--follow-tags` 不推轻量 tag**，见 §6） |
| 6 | rc 发布 | CI `release.yml`（含 `-rc` → `--tag rc`） | `rc=0.6.0-rc.1` 且 `latest` 仍 0.5.4 | run `46855772015` success；09:54:59Z 发布 |
| 7 | rc 产物核对 | registry 解包 | `vm.Script` 通过 + 行首 import = 0 | 69,276 B；`PARSE_OK`；`top_import=0`；sha256 `5c5b0b16…`（与本地同） |
| 8 | 晋级 | 只改两处版本 + CHANGELOG 措辞，rebuild | `git show --stat` 无 `src/` 改动 | `6d2041e`（3 文件 / +3 −3，仅 CHANGELOG + 两清单） |
| 9 | 晋级闸 | `node scripts/check-release.mjs --version 0.6.0 --promotion-of v0.6.0-rc.1` | exit 0 | exit 0；`lib/` 24 文件与 rc **逐字节一致**（版本字符串归一后） |
| 10 | 正式 tag + push | `git tag v0.6.0 && git push origin main && git push origin v0.6.0` | tag 指向晋级 commit | `v0.6.0 → 6d2041e` |
| 11 | 正式发布 | CI `--tag latest` | `latest = 0.6.0` | run `46856193637` success；09:57:26Z 发布；registry 约 5 分钟后可见 |
| 12 | 发布后五项 | `docs/RELEASE.md` §5 | 五项输出 | 见 §5 |
| 13 | dist-tag 卫生 | `npm dist-tag add ... rc` / `... next` | `rc=0.6.0-rc.1`、`next` 不指旧版 | `latest=0.6.0`、`rc=0.6.0-rc.1`、`next=0.6.0` |

## 5. 0.6.0 发布后五项验证（2026-12-02 实测）

| # | 检查 | 实际输出 |
|---|---|---|
| 1 | 版本在 registry 上 | `0.6.0` 命中（`GET /dsh-skill-harbor/0.6.0` → 200） |
| 2 | dist-tags | `{"latest":"0.6.0","rc":"0.6.0-rc.1","next":"0.6.0"}` |
| 3 | 解包核对产物 | tgz 85,526 B / 60 文件；`package/lib/client.js` = **69,276 B**，sha256 `5c5b0b165e7da86c60fea4b7a7e7dd13bcf1b0b1a0eb4363a52baea3881d7771`（= 本地） |
| 4 | classic script | `vm.Script` 解析通过；行首 `import/export` = 0；含 `__ModuleLoader__.load({ id: 'dsh-skill-harbor'`；tgz sha1 `5bfb97d5fcbef66ee3230510248928c92f87d8ad`（= CI 打印值） |
| 5 | 宿主半契约 | `import lib/index.js` → `EXPORTS Config,apply,inject,name` |

**加测（Should Pass）**：本地 `npm pack` 与 registry 解包逐文件比对 —— 60/60 文件齐全、无多余；
`lib/` **0 处差异**（发布件主体逐字节一致）；25 个非 `lib` 文件（`src/`、LICENSE、README、cordis.patch.yml）
仅 CRLF/LF 差异（本地 Windows 工作树 autocrlf vs CI 检出），按内容归一后 0 真差异。

## 6. 本次落地暴露的三个操作坑（写进纪律）

1. **轻量 tag 不会被 `git push --follow-tags` 推上去**。它只推 annotated tag；本次 `v0.6.0-rc.1`
   是轻量 tag，push 后远端没有该 tag、`release.yml` 没被触发（run 列表里只有 CI）。
   正确做法：`git push origin vX.Y.Z`（或打 annotated tag）。**rc 与正式两次都必须显式推 tag**。
2. **npm 发布后有约 5 分钟的 registry 传播窗口**。CI 在 09:57:26Z 就打印 `+ dsh-skill-harbor@0.6.0`，
   但直到 10:02Z 左右 `/dsh-skill-harbor/0.6.0` 与 tarball 仍是 404、`latest` 还是 0.5.4；
   这期间本地 `npm publish` 会报 `E409 Cannot publish over previously staged version`（不是失败，是已 staged）。
   **判定方式**：`curl -o /dev/null -w '%{http_code}' .../dsh-skill-harbor/0.6.0` 返回 200 才算落地，
   不要用本地 `npm view` 的缓存回答「没发上去」。
3. **`npm dist-tag rm` 在本账号返回 403**（`forbidden by your security policy`），但
   `npm dist-tag add <pkg>@<ver> next` 可用 → 坏指针优先「覆盖到新版本」，删不掉不要硬刚。

## 4. 与 `docs/RELEASE.md` 的分工

| 维度 | `docs/RELEASE.md` | 本文件（`docs/RELEASE-PLAN.md`） |
|---|---|---|
| 回答什么 | 谁在什么条件下做什么（版本阶梯、11 节点、坏版本处置、发布后五项验证） | **这一版**包含哪些改动、各自属于哪个版本、本次节点实际落点 |
| 变不变 | 不随版本变（改了就说明流程变了） | 每版新建/重写（发布后归档第 1 表） |
| 写在哪 | 仓内长期文档 | 本文件；下一版开工时先复制成新版骨架 |
| 真源 | 节点顺序 / 处置阶梯 | 版本归属 / 实际值 |

**防混淆**：里程碑不要再写进 `.agents/plans/<plan>/tasks.md` 的尾巴 —— 那是执行记录，不是规划产物。