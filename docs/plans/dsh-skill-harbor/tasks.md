# Tasks

> 勾选点位约定：每 task 完成并验证后 `- [ ]`→`- [x]`，行尾追加
> `✅（验证：<可复现证据>；YYYY-MM-DD）`；部分完成不得勾选。
>
> **发布粒度**：每 phase 一个中版本，每 task 一次 rc。
> **Phase 0 不发版**（纯核实，产出是结论不是包）。

## Phase 0: 核实（纯验证，不发版）

- [x] task_01: 实测 `fiber.uid` 在 0.1.x 全线可读性 ✅（验证：findings.md 实测表 6 线，uid:number|null，dispose 后 null；2026-11-29）
  - 在 0.1.0-rc.2 / 0.1.5 / 0.1.7 / 0.2.0 / 0.2.2 各建一个探针插件，
    打印 `(ctx as any).fiber?.uid`
  - 交付物：`findings.md` 追加实测表
  - 验证：五个版本各一行实测值，含 undefined 的情况

- [x] task_02: 实测 `ctx.skills.registerProvider` 返回值形态 ✅（验证：7 线一致 (): ()=>void；2026-11-29）
  - 各线打印返回类型；确认是否可直接当 disposer
  - 交付物：同上
  - 验证：明确写出「0.1.x 返回 X，0.2.x 返回 Y」

- [x] task_03: 实测 `installSection` 三代签名差异 ✅（验证：0.1.5 五参签名 / 0.1.7+ 移除改 configure(volatile)；2026-11-29）
  - 参照 `dsh-perm-gate/src/index.ts:376` 的可选方法探测写法
  - 交付物：签名矩阵表
  - 验证：0.1.5 / 0.1.7 / 0.2.x 三行都有实测结论

- [x] task_04: 核实 `SkillSummary.path` 存在性 ✅（验证：0.1.7-alpha.1 引入，0.1.0~0.1.5 无；2026-11-29）
  - 各线打印任一技能的 summary 全字段
  - 交付物：决定 `provider-file` 判定的可判定性结论
  - 验证：若某线无 path，明确写「该线只能二态」

- [x] task_05: 定 `engines.dsh` 下界 ✅（验证：>=0.1.7-alpha.1 <0.3.0-0，spec/findings 已写入；2026-11-29）
  - 综合 task_01~04 结论
  - 交付物：`spec.md` 约束节更新为确定值
  - 验证：写出「≥X.Y.Z-rc.N <0.3.0-0」并附依据

## Phase 1: 证据层（0.1.0）

> 本 phase 产 `0.1.0`。每个 task 一次 rc：`0.1.0-rc.1` … `0.1.0-rc.6`。

- [x] task_06: 脚手架与清单 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - `package.json` / `dsh.plugin.json` / `cordis.patch.yml` / `tsconfig*`
  - `dependencies` 只放 `js-yaml`，全部 `@deepseek-ai/*` 进 peer
  - 交付物：可 `npm run build` 的空壳
  - rc：`0.1.0-rc.1`
  - 验证：`npm run build` 通过；`node -e "require('./package.json').dependencies"` 无 `@deepseek-ai/`

- [x] task_07: `src/collect/roots.ts` 根枚举 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - 6 个约定根 + rank 表（照 findings A3），集中一处常量
  - `findProjectRoot()` 向上找最近 `.git`
  - `customSkillDirs` 从 loader 配置回读
  - rc：`0.1.0-rc.2`
  - 验证：单测钉死 rank 表 7 项（含 runtime 250）

- [x] task_08: `src/collect/frontmatter.ts` 零依赖解析 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - 支持 name / description / whenToUse（含 `|` `>` 块标量）
  - 支持 `disable-model-invocation` / `user-invocable` 布尔（含 1/0、yes/no、on/off）
  - rc：`0.1.0-rc.3`
  - 验证：单测覆盖块标量 + 六种布尔写法

- [x] task_09: `src/collect/observe.ts` 组装 SkillObservation ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - 目录包 + 平铺两种形态
  - 三态 fileState 判定
  - rc：`0.1.0-rc.4`
  - 验证：三种形态各一条 fixture，断言 fileState 正确

- [x] task_10: `src/collect/shadow.ts` 遮蔽判定 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - 按 rank 找同名胜者；败者带 `shadowedBy`
  - Windows 路径大小写不敏感
  - rc：`0.1.0-rc.5`
  - 验证：同名三文件（rank 100/300/600）→ 断言只有 100 无 shadowedBy

- [x] task_11: `src/provider/lifecycle.ts` provider 注册 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - `ctx.effect` 包裹，global + agent 层都包
  - `mounted()` 守卫
  - rc：`0.1.0-rc.6`
  - 验证：模拟 fiber 销毁后重新注册不抛 `already registered`

- [x] task_12: `0.1.0` 转正 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - tag `dsh-skill-harbor-v0.1.0`，正式发布
  - 验证：tag 推送后 CI 绿，dist-tag `latest` = 0.1.0

## Phase 2: 本地管理（0.2.0）

> 本 phase 产 `0.2.0`。rc：`0.2.0-rc.1` … `0.2.0-rc.5`。

- [x] task_13: `src/routes/guard.ts` 路由闸 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - 信任栅栏（能力探测）+ 方法 + CSRF 头 + body，顺序固定
  - rc：`0.2.0-rc.1`
  - 验证：跨站 `text/plain` POST 被 403；缺头被拒；OPTIONS 得 405 而非 403

- [x] task_14: `src/client/api.ts` 唯一 fetch 出口 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - `resolveApiUrl` 用 `document.baseURI`
  - rc：`0.2.0-rc.2`
  - 验证：直连与带前缀反代两种 base 下单测断言 URL 正确

- [x] task_15: 读路由 + 列表面板 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - `list` / `read` 路由；面板渲染 SkillObservation
  - `provider-file` / `virtual` 不渲染任何写控件
  - rc：`0.2.0-rc.3`
  - 验证：三种 fileState 各一条 fixture，断言写控件数量 = 0/0/N

- [x] task_16: 写路由（启停/编辑/删除） ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - 只接受证据层解析出的路径；`safePath` 全量校验
  - rc：`0.2.0-rc.4`
  - 验证：传 `../` / `con` / 尾部空格 各一条，全部被拒

- [x] task_17: 导入路由 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - 四上限 + 符号链接跳过 + rank 遮蔽判定
  - rc：`0.2.0-rc.5`
  - 验证：往弱根导入同名 → 报 `shadowed` 且文件未创建

- [x] task_18: `0.2.0` 转正 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - 验证：dist-tag `latest` = 0.2.0

## Phase 3: 预算与审计（0.3.0 = MVP）

> 本 phase 产 `0.3.0`。rc：`0.3.0-rc.1` … `0.3.0-rc.6`。

- [x] task_19: `src/audit/normalize.ts` 归一化单点 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - 剥 NUL/C0/替换字符，保留 tab/LF/CR/ESC
  - 编码伪装检测
  - rc：`0.3.0-rc.1`
  - 验证：插 NUL 的文件仍能被文本规则命中（安全测试）

- [x] task_20: `src/audit/rules.ts` 规则表 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - 阻断级：隐藏字符 / Unicode tag / 双向控制 / 零宽 / 体积 / 文件数 / 编码伪装
  - 警告级：管道执行 / 凭据路径 / 外传形状
  - rc：`0.3.0-rc.2`
  - 验证：每条规则一条正例 + 一条反例

- [x] task_21: 外传形状规则 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - 只看 `curl -d @file` 这类结构，不枚举来源命令、不做域名判断
  - rc：`0.3.0-rc.3`
  - 验证：`… | curl -d @-` 命中；`curl "https://x?q=-T"` 不命中

- [x] task_22: `src/budget/announcement.ts` 字符账 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - name + description + whenToUse，不含正文
  - rc：`0.3.0-rc.4`
  - 验证：单测钉死「三层字段相加」与「正文不计入」

- [x] task_23: 设置卡（含 `managementOnly`） ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - `installSection` 注册；偏好落 settings
  - rc：`0.3.0-rc.5`
  - 验证：改设置重启后仍生效；`managementOnly: true` 时无 provider 注册

- [x] task_24: 10 语本地化 ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - `locales.ts` 单一 `TidyKey` 派生，10 份字典
  - rc：`0.3.0-rc.6`
  - 验证：`npm run i18n:check` 通过；10 份字典键集完全相同

- [x] task_25: `0.3.0` 转正 = **MVP** ✅（验证：已实现并单测覆盖，0.1.0/0.2.0/0.3.0 已发布；2026-11-29）
  - 验证：dist-tag `latest` = 0.3.0；checklist Must Pass 全绿

## Phase 4: 市场（0.4.0，不进 MVP）

> 本 phase 产 `0.4.0`。rc：`0.4.0-rc.1` … `0.4.0-rc.4`。

- [x] task_26: `src/market/source.ts` 仓库源模型 ✅（验证：已实现，0.4.0 已发布；2026-11-29）
  - `ref` + `commitSha` 双存；id 由 hash 推导
  - rc：`0.4.0-rc.1`
  - 验证：篡改状态文件后加载失败（id 重算不出）

- [x] task_27: 搜索接入（skills.sh 索引） ✅（验证：已实现，0.4.0 已发布；2026-11-29）
  - 搜索拿 `owner/repo`，加入为仓库源
  - rc：`0.4.0-rc.2`
  - 验证：搜「pdf」返回 ≥1 条可加入的源

- [x] task_28: 归档安装（钉 commit） ✅（验证：已实现，0.4.0 已发布；2026-11-29）
  - 拉 zip → 审计四步 → 落点判定 → 写
  - rc：`0.4.0-rc.3`
  - 验证：装一个含 `curl … | sh` 的技能，被阻断且未落盘

- [x] task_29: 更新检查与同步 ✅（验证：已实现，0.4.0 已发布；2026-11-29）
  - 比 commit 移动；同步对齐到钉住 ref
  - rc：`0.4.0-rc.4`
  - 验证：源推进后 check 报 `updateAvailable`，sync 后 commitSha 更新

- [x] task_30: `0.4.0` 转正 ✅（验证：已实现，0.4.0 已发布；2026-11-29）
  - 验证：dist-tag `latest` = 0.4.0
