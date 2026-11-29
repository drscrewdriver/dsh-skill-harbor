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

- [ ] 6 个约定根全部枚举到，rank 与官方表逐项一致
- [ ] 目录包 `<root>/<name>/SKILL.md` 与平铺 `<root>/<name>.md` 两种形态都能扫到
- [ ] 三态 fileState 判定正确：扫到的 → `editable`；registry 报有但扫不到 → `provider-file`；registry 报无 → `virtual`
- [ ] 同名遮蔽判定按 rank 正确，`shadowedBy` 指向真正的胜者
- [ ] `provider-file` 与 `virtual` 条目**没有任何写操作入口**（UI 层断言）
- [ ] `mounted()` 守卫覆盖全部异步续体
- [ ] `registerProvider` 全部包在 `ctx.effect` 内
- [ ] 模拟 fiber 销毁后重新注册不抛 `already registered in this scope`
- [ ] `provider-file` 状态下不暴露路径给写路由

## Must Pass — Phase 2（本地管理，0.2.0）

- [ ] 启停通过 `disable-model-invocation` frontmatter 实现，热生效
- [ ] 编辑/删除只接受证据层解析出的路径，拒绝任意路径
- [ ] 路径校验挡掉 `..`、Windows 保留名、结尾点/空格、超 64 段
- [ ] 符号链接跳过而非跟随
- [ ] 导入四上限生效：归档字节 / 512 条目 / 单技能字节 / 总字节
- [ ] 往更弱的根导入报 `shadowed` 且**不写文件**

## Must Pass — Phase 3（预算与审计，0.3.0 = MVP）

- [ ] 渐进披露第一层字符账准确（name + description + whenToUse，不含正文）
- [ ] 预算阈值可配，超限在 UI 显式提示
- [ ] 归一化函数单点：所有入口共用，无「含 NUL 跳过」旁路
- [ ] 插入 NUL 不能绕过文本规则（安全测试）
- [ ] UTF-16 文件不能绕过文本规则（安全测试）
- [ ] 阻断级规则命中即拒绝，理由在 error 文本里
- [ ] 警告级规则展示但不阻断
- [ ] 外传规则只看结构形状，不做域名信任判断
- [ ] 默认不往 systemPrompt 写公告；开启时 ≤200 字

## Must Pass — 通用工程

- [ ] `dependencies` 无 `@deepseek-ai/` 前缀（CI 断言）
- [ ] 所有路由经唯一 `guardedRegister()`，无裸 `ctx.webServer.register`
- [ ] 写接口要求自定义头 `x-dsh-skill-harbor: 1`
- [ ] 方法检查在 CSRF 头检查**之前**
- [ ] 客户端唯一 fetch 出口用 `resolveApiUrl`（baseURI 解析）
- [ ] 反代带前缀部署下全部端点正常（实测，非推断）
- [ ] 信任栅栏走宿主模型，不自己写 loopback 判断
- [ ] 面板偏好落 settings，重启后不丢
- [ ] 10 语本地化字典齐全
- [ ] `managementOnly: true` 时不注册 provider、不注册工具、不碰 `ctx.skills`

## Should Pass

- [ ] 技能数量 >200 时面板首屏 <500ms
- [ ] watcher 增量更新不触发全量重扫
- [ ] 官方内置技能（office 系列）出现在列表且状态正确
- [ ] 遮蔽关系可视化（树状：谁的 rank 高、谁被压住）
- [ ] 导出的规则包可回灌（为 Phase 4 铺路）

## Must NOT

- [ ] 不改动任何竞品仓库（只读参考）
- [ ] 不自建 registry
- [ ] 不创建第 7 个技能根
- [ ] 不在 Phase 3 之前写代码
- [ ] 不把 `@deepseek-ai/*` 放进 dependencies
- [ ] 不静默降级：任何「判定不了」的情况必须显式告知，不得当作 allow
