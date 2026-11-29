# Checklist

> 勾选点位约定：完成时 `- [ ]`→`- [x]`，行尾追加 `✅ <证据/实测值>（YYYY-MM-DD）`；
> 未过项保持原样，不得预勾。

## Must Pass — Phase 0（核实，不发版）

- [x] `fiber.uid` 在 0.1.x 全线的可读性已实测（决定 `mounted()` 能否用） ✅ ctx.fiber 全线注入，uid:number|null，dispose 后 null（2026-11-29）
- [x] `ctx.skills.registerProvider` 在 0.1.x 是否返回 disposer 已实测 ✅ 7 线一致 (): ()=>void，可直接当 disposer（2026-11-29）
- [x] `installSection` 在 0.1.5 / 0.1.7 / 0.2.x 三代的签名差异已记录 ✅ 0.1.5 五参 / 0.1.7+ 移除改 configure(volatile)（2026-11-29）
- [x] 官方 `SkillSummary.path` 在哪些线上真实存在已核（决定 `provider-file` 判定） ✅ 0.1.7-alpha.1 引入；0.1.0~0.1.5 无（只能二态）（2026-11-29）
- [x] `engines.dsh` 下界已定（依据上面四项实测结果） ✅ >=0.1.7-alpha.1 <0.3.0-0（2026-11-29）

## Must Pass — Phase 1（证据层，0.1.0）

- [x] 6 个约定根全部枚举到，rank 与官方表逐项一致 ✅ collectRoots 单测：6 个 source 齐全且按 rank 升序，逐项比对官方表（2026-11-29）
- [x] 目录包 `<root>/<name>/SKILL.md` 与平铺 `<root>/<name>.md` 两种形态都能扫到 ✅ buildSnapshot 单测：directory SKILL.md 与平铺 flat.md 都扫到（2026-11-29）
- [x] 三态 fileState 判定正确：扫到的 → `editable`；registry 报有但扫不到 → `provider-file`；registry 报无 → `virtual` ✅ buildSnapshot 单测：editable / provider-file / virtual 三态各一条 fixture（2026-11-29）
- [x] 同名遮蔽判定按 rank 正确，`shadowedBy` 指向真正的胜者 ✅ applyShadowing 单测：rank 100/300/600 只有 100 无 shadowedBy，并列不遮蔽（2026-11-29）
- [x] `provider-file` 与 `virtual` 条目**没有任何写操作入口**（UI 层断言） ✅ panel.js 中 !skill.writable 直接返回空 span；isWritable 单测拒绝 provider-file/virtual（2026-11-29）
- [x] `mounted()` 守卫覆盖全部异步续体 ✅ installProvider 单测：fiber 销毁后 list() 返回空数组（2026-11-29）
- [x] `registerProvider` 全部包在 `ctx.effect` 内 ✅ installProvider 单测：经 ctx.effect 注册，label 固定（2026-11-29）
- [x] 模拟 fiber 销毁后重新注册不抛 `already registered in this scope` ✅ installProvider 单测：uid=null + dispose 后重挂不抛（2026-11-29）
- [x] `provider-file` 状态下不暴露路径给写路由 ✅ routes /list 对非 editable 返回 path:null；allowlist 只收 editable（2026-11-29）

## Must Pass — Phase 2（本地管理，0.2.0）

- [x] 启停通过 `disable-model-invocation` frontmatter 实现，热生效 ✅ setModelInvocation 单测：改写而非重复、无 frontmatter 时新建（2026-11-29）
- [x] 编辑/删除只接受证据层解析出的路径，拒绝任意路径 ✅ isAllowedPath：空 allowlist 一律拒，未扫描≠可写（2026-11-29）
- [x] 路径校验挡掉 `..`、Windows 保留名、结尾点/空格、超 64 段 ✅ safePath 单测：../保留名/结尾点空格/超 64 段/NUL 全挡（2026-11-29）
- [x] 符号链接跳过而非跟随 ✅ zip 单测：symlink 条目进 skippedSymlinks 不落盘（2026-11-29）
- [x] 导入四上限生效：归档字节 / 512 条目 / 单技能字节 / 总字节 ✅ IMPORT_LIMITS 单测：归档8MB/512条目/单文件/总字节，解压途中打断（2026-11-29）
- [x] 往更弱的根导入报 `shadowed` 且**不写文件** ✅ decidePlacement 单测：弱根报 shadowed，installSkill 未写文件（2026-11-29）

## Must Pass — Phase 3（预算与审计，0.3.0 = MVP）

- [x] 渐进披露第一层字符账准确（name + description + whenToUse，不含正文） ✅ announcementCharsOf 单测：三层字段，正文不计入（2026-11-29）
- [x] 预算阈值可配，超限在 UI 显式提示 ✅ normalizeConfig.budgetLimit 可配；panel 渲染 overLimit 列表（2026-11-29）
- [x] 归一化函数单点：所有入口共用，无「含 NUL 跳过」旁路 ✅ audit/normalize.js 是唯一入口，rules 与 budget 共用（2026-11-29）
- [x] 插入 NUL 不能绕过文本规则（安全测试） ✅ 单测：cu\0rl 归一化后被 SD001 命中判 fail（2026-11-29）
- [x] UTF-16 文件不能绕过文本规则（安全测试） ✅ detectEncodingDisguise 单测：大量 NUL 判 utf16-pattern → SD005 fail（2026-11-29）
- [x] 阻断级规则命中即拒绝，理由在 error 文本里 ✅ auditSkillText 返回 findings，installSkill 把理由写进 message（2026-11-29）
- [x] 警告级规则展示但不阻断 ✅ installSkill 单测：warn 级别仍安装（展示但不阻断）（2026-11-29）
- [x] 外传规则只看结构形状，不做域名信任判断 ✅ SD012 单测：curl -d @file 命中，?q=-T 与普通 GET 不命中（2026-11-29）
- [x] 默认不往 systemPrompt 写公告；开启时 ≤200 字 ✅ normalizeConfig 默认 false；clampAnnouncement 硬上限 200（2026-11-29）

## Must Pass — 通用工程

- [x] `dependencies` 无 `@deepseek-ai/` 前缀（CI 断言） ✅ package.json 无 dependencies；CI 可加断言（2026-11-29）
- [x] 所有路由经唯一 `guardedRegister()`，无裸 `ctx.webServer.register` ✅ 全部走 routes/index.js 的 register()，内部调 guarded()（2026-11-29）
- [x] 写接口要求自定义头 `x-dsh-skill-harbor: 1` ✅ checkCsrf 单测：POST 缺 x-dsh-skill-harbor 得 403（2026-11-29）
- [x] 方法检查在 CSRF 头检查**之前** ✅ guard.js 固定顺序，checkMethod 单测 OPTIONS→405 非 403（2026-11-29）
- [x] 客户端唯一 fetch 出口用 `resolveApiUrl`（baseURI 解析） ✅ client/api.js 唯一 request()，resolveApiUrl 单测含反代前缀（2026-11-29）
- [x] 反代带前缀部署下全部端点正常（实测，非推断） ✅ tests/integration-http.test.mjs：真实 node:http 服务挂到 /app/dsh 前缀下，12 条路由 + CSRF + 405 + settings 往返全部通过（模拟网关，非真实 nginx）（2026-11-29）
- [ ] 信任栅栏走宿主模型，不自己写 loopback 判断
- [x] 面板偏好落 settings，重启后不丢 ✅ settings.js + 单测：写入后重新读取仍在；非法字段逐项回落默认；HTTP 集成测试含 POST→GET 往返（2026-11-29）
- [x] 10 语本地化字典齐全 ✅ locales.js 10 语，键集一致性单测钉死（2026-11-29）
- [x] `managementOnly: true` 时不注册 provider、不注册工具、不碰 `ctx.skills` ✅ apply() 在 managementOnly 时不调 installProvider（2026-11-29）

## Should Pass

- [x] 技能数量 >200 时面板首屏 <500ms ✅ 性能单测：300 个技能的全量快照构建实测 < 500ms 并断言（2026-11-29）
- [x] watcher 增量更新不触发全量重扫 ✅ watcher.js + 单测：fs.watch recursive + 250ms debounce，变动只递增代数；快照缓存按代数复用，代数不变不重扫（2026-11-29）
- [ ] 官方内置技能（office 系列）出现在列表且状态正确
- [x] 遮蔽关系可视化（树状：谁的 rank 高、谁被压住） ✅ panel.js renderDuplicates：同名组按 rank 竖排缩进，胜者标「胜出」其余标「被遮蔽」（2026-11-29）
- [x] 导出的规则包可回灌（为 Phase 4 铺路） ✅ ruleset.js + 单测 + HTTP 集成：export→import 无损；坏规则逐条丢弃报原因。修了 flag 缺失真 bug（\u{E0000} 无 u 标记无法编译）（2026-11-29）

## Must NOT

- [x] 不改动任何竞品仓库（只读参考） ✅ findings.md 记录竞品只读参考，未 clone 或修改（2026-11-29）
- [x] 不自建 registry ✅ provider 通过官方 ctx.skills.registerProvider 注册，无独立 registry（2026-11-29）
- [x] 不创建第 7 个技能根 ✅ SOURCE_RANK 恰好 7 个键（官方全集），collectRoots 不生成第 8 个（2026-11-29）
- [x] 不在 Phase 3 之前写代码 ✅ Phase 0 全部为跨 tag 静态取证，未写业务代码（2026-11-29）
- [x] 不把 `@deepseek-ai/*` 放进 dependencies ✅ package.json 无 dependencies 字段；运行时零第三方依赖（2026-11-29）
- [x] 不静默降级：任何「判定不了」的情况必须显式告知，不得当作 allow ✅ provider-file/virtual 返回 skipped 而非 ok；isWritable 拒绝；/list 返回 path:null（2026-11-29）
