# 发布手册（RELEASE）

> 这份文件回答一件事：**哪个节点提交、哪个节点打 tag、哪个节点发 npm、坏了怎么处置**。
> 它和 `.github/workflows/release.yml` 是一体两面：前者是给人看的判定，后者是机器执行。
> 工作流由 `_tools/release-matrix.json` 渲染，**禁止手改**（会判漂移）。

## 1. 版本阶梯

```
修复/特性完成
   │
   ├─(需要预发验证)──► X.Y.Z-rc.N ──► 打 tag vX.Y.Z-rc.N ──► npm publish --tag rc
   │                        │
   │                        └─ 验证通过 ─┐
   │                                      ▼
   └─(改动小 / 已在本地验透)──────────► X.Y.Z ──► 打 tag vX.Y.Z ──► npm publish --tag latest
```

| 里程碑 | 版本形态 | dist-tag | 何时走这条 |
|---|---|---|---|
| 预发 | `X.Y.Z-rc.N` | `rc` | 要别人一起验、或改动触及发布产物（打包/构建链） |
| 正式 | `X.Y.Z` | `latest` | rc 验过后的晋级，或改动小且本地门禁全绿 |

**晋级规则**：`X.Y.Z` 必须与最后一个 `X.Y.Z-rc.N` 的 `lib/` 逐字节一致，唯一允许的差异是
CHANGELOG 增删「预发」字样与 `package.json` 版本号。**不允许在晋级 commit 里夹带代码改动** ——
夹带了就等于正式版没被 rc 验过。

**已知偏离（2026-12-02）**：0.5.4 是**直发正式版**，没有 rc。理由是它修的是发布链本身
（`prepack` + `build-client`），本地已用 `npm pack` 解包逐字节核对；代价是它没走预发验证，
所以发布后必须补做第 5 节的发布后验证。

## 2. 节点表（按顺序，不可跳步）

| # | 节点 | 动作 | 判定「过了」的证据 |
|---|---|---|---|
| 1 | 改动完成 | 改 `src/`，**不手改 `lib/`** | `npm run build` 能重新生成 `lib/` |
| 2 | 门禁 | `npm run build && npm test` | 全绿，记下条数（当前 158） |
| 3 | 产物自检 | 解包核对 `lib/client.js` | `new vm.Script()` 通过、`grep -c '^import ' = 0`、字节数与本地一致 |
| 4 | 版本号 | `package.json` + `dsh.plugin.json` 同步改 | 两处版本字符串一致 |
| 5 | CHANGELOG | 新增 `## X.Y.Z — 日期 · 标题` 段 | 段落含事故面 / 修复点 / 测试条数变化 |
| 6 | **提交** | `fix|feat|chore(release): …`，只 add 相关文件 | `git status --porcelain` 只剩无关脏改动 |
| 7 | 构建一致性 | `npm run build && git diff --exit-code -- lib` | 无 diff（否则 CI 的 `git diff --exit-code -- lib` 会红） |
| 8 | **打 tag** | `git tag vX.Y.Z[-rc.N]`（annotated 亦可） | `git tag --list 'vX.Y.Z'` 命中，且指向第 6 步的 commit |
| 9 | **推送** | `git push origin main --follow-tags` | `git status -sb` 显示与 `origin/main` 同步 |
| 10 | **npm publish** | 由 tag push 触发 CI（正常路径）；或本地应急（见 §3） | registry 上出现该版本号 |
| 11 | 发布后验证 | 见 §5 | 见 §5 的五项 |

**tag 形态**：`v` + 版本号，与 `package.json` 的 version 严格对应；rc 也打 tag（`v0.5.3-rc.1`）。
**commit 形态**：正式版 `chore(release): X.Y.Z …`；修复类 `fix(scope): …`；rc `chore(release): X.Y.Z-rc.N — …`。

## 3. npm publish 的两种路径

### 3.1 正常路径：CI（推荐）

```
git push origin vX.Y.Z        # 触发 release.yml（on.push.tags: v*）
```

工作流做的事：先查 registry 上该版本是否已存在（存在则跳过 publish）→ 跑门禁 →
`npm pack --dry-run` → `npm publish --access public --tag "$DIST_TAG"` →
`PRERELEASE=false` 才建 GitHub Release。

### 3.2 应急路径：本地发（只在 CI 不可用时）

```
npm publish --access public --tag latest --registry https://registry.npmjs.org
```

两个坑（都实际踩过）：

1. **必须显式 `--registry`**。本机 `npm` 默认 registry 指向镜像时，发布报 `ENEEDAUTH`，
   而凭据本身是好的 —— 看起来像没登录，实则是打到了镜像。
2. **`npm pack` 只触发 `prepack`，不触发 `prepublishOnly`**。所以打包链必须挂在
   `prepack` 上；只写 `prepublishOnly` 的仓，从干净克隆或 CI 打包时产物不会生成。
   0.4.0–0.5.3 全线的 client 半失活就是踩这个洞（当时连 `prepack` 都没有）。

## 4. 坏版本处置阶梯

按**能不能改**分三档，优先级从上到下：

| 档 | 条件 | 动作 | 可逆性 |
|---|---|---|---|
| A | 发布未满 72h、且无下游依赖 | `npm unpublish <pkg>@<ver>` | 不可逆，且该版本号 24h 内不能复用 |
| B | 超 72h / 已被依赖 / 拿不准 | `npm deprecate <pkg>@<ver> "<人话原因 + 升级到哪个版本>"` | 可逆（`npm deprecate <pkg>@<ver> ""`） |
| C | 只是文档/元信息错 | 发新 patch 版本 | — |

**默认选 B**。收回是不可逆操作，除非确认「没有下游、且错得会让人装坏东西」，否则只做 deprecate：
`npm install` 时会给警告、registry 页面会挂红条，但历史构建仍可复现。

**deprecate 文案模板**（与本次一致）：

```
<一句话说清坏了什么>：<受影响的文件/行为>。请升级到 <目标版本> 以上。
```

**别忘 dist-tag**：`deprecate` 不会改 `latest`。若坏版本还占着 `rc`/`next` 之类的 tag，
要么把它挪到新版本（`npm dist-tag add <pkg>@<ver> rc`），要么删掉（`npm dist-tag rm <pkg> rc`）——
留着等于给「装 rc」的人发一个已知坏的包。

## 5. 发布后验证（每次必做，五项）

```
# 1. 版本真的在 registry 上
npm view <pkg> versions --json --registry https://registry.npmjs.org | tail

# 2. dist-tag 指向对
npm view <pkg> dist-tags --json --registry https://registry.npmjs.org

# 3. 解包核对发布产物（不看本地、看 registry）
cd "$(mktemp -d)" && npm pack <pkg>@<ver> --registry https://registry.npmjs.org
tar -xzf *.tgz && ls -l package/lib/client.js

# 4. 产物是 classic script（不是 ESM 源码拷贝）
node -e "new (require('vm').Script)(require('fs').readFileSync('package/lib/client.js','utf8'))" && echo PARSE_OK
grep -cE "^\s*(import|export) " package/lib/client.js   # 必须是 0

# 5. 宿主半契约
node -e "import('./package/lib/index.js').then(m=>console.log(Object.keys(m)))"
```

第 3 步是唯一能证伪「本地是好的、发出去是坏的」的检查 —— 0.4.0–0.5.3 的故障正是本地
`lib/client.js` 看着正常、registry 上那份是 736B 的源码拷贝。

## 6. 本次 0.5.4 的实际落点（样例）

| 节点 | 值 |
|---|---|
| commit | `59d6678 fix(client): 把 client 半内联成 classic script 并补 prepack 闸 (0.5.4)` |
| tag | `v0.5.4` |
| 发布 | `dsh-skill-harbor@0.5.4`，`dist-tags.latest = 0.5.4`，2026-12-02T09:22:43Z |
| 产物 | `lib/client.js` 69,276 B，2 模块校验通过（`vm.Script` + 行首 import = 0） |
| 坏版本 | 0.4.0 / 0.5.0 / 0.5.1 / 0.5.2 / 0.5.3 / 0.5.3-rc.1 / 0.4.0-rc.4 全部 **deprecate**（不收回） |
| 遗留 | `dist-tags.rc` 仍是 `0.5.3-rc.1`（已 deprecate），`next` 仍是 `0.4.0-rc.4` —— 建议下次发版顺手挪或删 |
## 7. 与 `RELEASE-PLAN.md` 的分工

| 维度 | 本文件（RELEASE.md） | `docs/RELEASE-PLAN.md` |
|---|---|---|
| 回答什么 | 谁在什么条件下做什么（版本阶梯 / 11 节点 / 坏版本处置 / 发布后五项） | **这一版**包含哪些改动、各自属于哪个版本、本次节点的实际落点 |
| 变不变 | 不随版本变 | 每版新建或重写（发布后把实际值回填进节点表） |
| 真源 | 节点顺序、处置阶梯 | 版本归属、实际值、已发布记账 |

写里程碑时不要再塞进 `.agents/plans/<plan>/tasks.md` 的尾巴 —— 那是执行记录，不是规划产物。
