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

## 3. 0.6.0 节点表（执行期回填「实际值」）

| # | 节点 | 命令 | 通过判据 | 实际值 |
|---|---|---|---|---|
| 1 | rc 版本号 | 改 `package.json` + `dsh.plugin.json` 为 `0.6.0-rc.1` | 两处一致 | 待回填 |
| 2 | CHANGELOG | 新增 `## 0.6.0-rc.1` 段（标「预发」） | 段落存在 | 待回填 |
| 3 | 本地闸 | `npm run build && npm test && node scripts/check-release.mjs` | 全绿，测试条数记下 | 待回填 |
| 4 | rc 提交 | `chore(release): 0.6.0-rc.1 — …` | `git show --stat` 无 `lib/` 外产物 | 待回填 |
| 5 | rc tag + push | `git tag v0.6.0-rc.1 && git push origin main --follow-tags` | tag 指向该 commit | 待回填 |
| 6 | rc 发布 | CI `release.yml`（版本含 `-rc` → `--tag rc`） | `dist-tags.rc = 0.6.0-rc.1` 且 `latest` 仍 0.5.4 | 待回填 |
| 7 | rc 产物核对 | registry 解包：`vm.Script` + 行首 import = 0 | 与本地字节数一致 | 待回填 |
| 8 | 晋级 | 只改两处版本 + CHANGELOG 措辞，rebuild | `git show --stat` 无 `src/` 改动 | 待回填 |
| 9 | 晋级闸 | `node scripts/check-release.mjs --version 0.6.0 --promotion-of v0.6.0-rc.1` | exit 0 | 待回填 |
| 10 | 正式 tag + push | `git tag v0.6.0 && git push origin main --follow-tags` | tag 指向晋级 commit | 待回填 |
| 11 | 正式发布 | CI `--tag latest` | registry `latest = 0.6.0` | 待回填 |
| 12 | 发布后五项 | `docs/RELEASE.md` §5 | 五项输出见备注 | 待回填 |
| 13 | dist-tag 卫生 | `npm dist-tag add ... rc` / `npm dist-tag rm next` | `rc=0.6.0-rc.1`、`next` 已删 | 待回填 |

## 4. 与 `docs/RELEASE.md` 的分工

| 维度 | `docs/RELEASE.md` | 本文件（`docs/RELEASE-PLAN.md`） |
|---|---|---|
| 回答什么 | 谁在什么条件下做什么（版本阶梯、11 节点、坏版本处置、发布后五项验证） | **这一版**包含哪些改动、各自属于哪个版本、本次节点实际落点 |
| 变不变 | 不随版本变（改了就说明流程变了） | 每版新建/重写（发布后归档第 1 表） |
| 写在哪 | 仓内长期文档 | 本文件；下一版开工时先复制成新版骨架 |
| 真源 | 节点顺序 / 处置阶梯 | 版本归属 / 实际值 |

**防混淆**：里程碑不要再写进 `.agents/plans/<plan>/tasks.md` 的尾巴 —— 那是执行记录，不是规划产物。
