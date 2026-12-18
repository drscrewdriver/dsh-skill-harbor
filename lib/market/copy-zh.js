/**
 * Bundled Chinese copy for the five built-in market sources (0.9.99 slice).
 *
 * The upstream catalogs are English-only. This table ships a curated Chinese
 * description for each built-in entry, keyed by `<owner>/<repo>/<name>` and
 * pinned to the sha256 prefix of the English description it was written for.
 * When upstream rewrites a description the digest no longer matches, so the
 * entry falls back to the original English text instead of showing stale copy.
 * An upstream-provided `i18n.zh` always wins over this bundled table.
 */
import { createHash } from 'node:crypto'

/** Hex prefix of sha256(description) stored with every bundled translation. */
export const BUNDLED_COPY_DIGEST_LENGTH = 16

/** `<owner>/<repo>/<name>` → [description digest, Chinese description]. */
export const BUNDLED_ZH_COPY = Object.freeze({
  "JuliusBrussee/caveman/cavecrew": ["d6aebdafbae14128", "决定何时把工作委派给 cavecrew-investigator（定位代码）、cavecrew-builder（1-2 个文件的小改动）或 cavecrew-reviewer（评审 diff），而不是自己内联完成或使用 Explore；输出经过压缩，主上下文更省。"],
  "JuliusBrussee/caveman/caveman": ["39ebfc9caff9fd87", "极简穴居人腔：先给答案，去掉废话，技术事实一个不少。用于 /caveman、“caveman mode”“说得简短些”“省点 token”；说“stop caveman”或“normal mode”退出。"],
  "JuliusBrussee/caveman/caveman-commit": ["f1ef7711b854c6d8", "写只保留意图的压缩版 Conventional Commits 提交信息；用于“写个提交”、/commit 或 /caveman-commit。"],
  "JuliusBrussee/caveman/caveman-compress": ["46d7c9c51ba89a73", "把 CLAUDE.md 或待办清单等记忆文件压缩成 caveman 格式以省输入 token，并保留可读备份；文件文本会发给配置的模型提供商。触发词 /caveman-compress。"],
  "JuliusBrussee/caveman/caveman-discover": ["4acdfdf1ac5a0371", "找出并标注仓库里的每个 LLM 工作流，让 Caveman Cloud 能按工作流而不是单一桶统计开销；用于“discover workflows”或按工作流拆分 LLM 支出。"],
  "JuliusBrussee/caveman/caveman-evidence-review": ["2b8f70b33b0d1508", "对 Caveman Cloud 证据做只读评审：成本、Cave Score、工作流、追踪、延迟、错误、路由与节省；用于询问 Caveman 发现了什么或 LLM 花费去向。"],
  "JuliusBrussee/caveman/caveman-explore": ["ce2e61358ef7cded", "只读的仓库探索器：冷启动熟悉代码、跨文件大范围定位，或直接搜索失败时使用；已明确文件或符号时跳过。只返回 path:line 引用，读取不占主上下文。"],
  "JuliusBrussee/caveman/caveman-help": ["86c404feb867cc8b", "三个 caveman 技能及命令的速查卡；触发词 /caveman-help 或 “caveman help”。"],
  "JuliusBrussee/caveman/caveman-learn": ["306d50df807d4293", "按 Caveman learn 报告行动：审阅排名的 token 消耗点，在逐次同意下应用降本修复并报告收益；用于降低代理 token 成本、查看 caveman 省了多少、精简臃肿的 CLAUDE.md 或把重复粘贴的上下文转存 cavemem。"],
  "JuliusBrussee/caveman/caveman-manage": ["630db158610477ec", "检查 Caveman Cloud 的实验生命周期并阻止不安全的执行；用于启动、批准、取消、晋升或回滚 Caveman 实验。"],
  "JuliusBrussee/caveman/caveman-optimize": ["32b7bebb9fc6443c", "把 Caveman 优化观察转成由操作者挑选的候选方案，并做配对的基线评估；用于查看或评估优化报告，需要明确批准。"],
  "JuliusBrussee/caveman/caveman-review": ["471e34dc9eac64e2", "压缩版代码评审：每个发现一行，包含位置、问题与修复；用于 /caveman-review、“review this PR”或“review the diff”。"],
  "JuliusBrussee/caveman/caveman-setup": ["62aae67cbd7d00ca", "通过 Caveman Cloud 网关接入仓库，让每次 LLM 请求都被计量且不改变行为；用于“set up caveman”或添加 LLM 花费可观测性。"],
  "JuliusBrussee/caveman/caveman-stats": ["3989134eb76bf7a3", "显示当前 Claude Code 会话已记录的输出与缓存读取 token 用量及模式归属，或定位宿主自带的用量报告；触发词 /caveman-stats。"],
  "JuliusBrussee/caveman/investigate-first": ["d12409717e43bdde", "在动手修改前诊断不明确的故障：原因未知、间歇性问题、性能回归，或需要按证据排名的假设做调查时使用。"],
  "JuliusBrussee/caveman/lean-build": ["43a4f800ee1c69a7", "在过度构建风险较高时做功能开发：新行为、产品切片或集成，需要复用仓库、严格限定范围并明确停止条件。"],
  "JuliusBrussee/caveman/megacave": ["46e80f39088cf2fe", "文言文版穴居人：用文言文语体，字数大幅减少，技术术语原样保留；仅用 /megacave 或 /caveman wenyan 调用，“stop caveman”或“normal mode”退出。"],
  "JuliusBrussee/caveman/migration": ["6353e0491f4c5c94", "实施可回滚、兼容性安全的迁移：数据库结构、数据、API、协议、配置或依赖迁移，需要回滚与保留证明。"],
  "JuliusBrussee/caveman/safe-refactor": ["a695844cac9f2237", "在不改变行为的前提下重构代码：提取、合并、所有权移动或清理，结构改动前后都要有验证。"],
  "JuliusBrussee/caveman/surgical-patch": ["0536208b98ec34c5", "在最小责任层修复缺陷或做小的行为改动：需要回归证明、保持周边行为、运行与任务相关的测试时使用。"],
  "JuliusBrussee/caveman/ultracave": ["0cf948bbc2c31c90", "最大压缩的穴居人模式：碎片化表达，一个词够用就一个词，每个事实只说一次；仅用 /ultracave 或 /caveman ultra 调用。"],
  "JuliusBrussee/caveman/verify-and-stop": ["a46213eb38b1af9f", "在不扩大范围的前提下证明现有工作满足验收条件：只做验证、完成度检查、聚焦的门禁运行与最后一公里证明。"],
  "addyosmani/agent-skills/accessibility-engineering": ["f2d07ce4bf41d5d9", "按 WCAG 2.2 AA 审计现有界面并修复发现的问题：axe-core/pa11y 检查、无障碍违规分诊、读屏与对比度问题。"],
  "addyosmani/agent-skills/api-and-interface-design": ["b40013cf371733ce", "设计稳定的 API 与接口：REST/GraphQL 端点、模块边界、类型契约、前后端分界。"],
  "addyosmani/agent-skills/browser-testing-with-devtools": ["438f98eb99afa0dc", "通过 Chrome DevTools MCP 在真实浏览器中测试与调试：检查 DOM、控制台错误、网络请求、性能分析与视觉结果验证（需要 chrome-devtools MCP）。"],
  "addyosmani/agent-skills/ci-cd-and-automation": ["81b2d48abf2882d1", "搭建或修改 CI/CD 流水线：自动化质量门禁、在 CI 中配置测试运行器、制定部署策略。"],
  "addyosmani/agent-skills/code-review-and-quality": ["458eb64ca27fc55d", "多维度代码评审：合并任何改动之前，评审自己、其他代理或人的代码，检查代码质量并评审 diff/PR。"],
  "addyosmani/agent-skills/code-simplification": ["edb3a1b9cb69c894", "在不改变行为的前提下重构代码以提升可读性：消除不必要的复杂度，简化、清理、缩短冗余代码。"],
  "addyosmani/agent-skills/constraint-driven-development": ["1ad18de0c3d4d21d", "把项目质量底线写成书面契约（CONSTRAINTS.md），防止代理悄悄降低标准：访谈用户、给出默认阈值，并监视 diff 中新增的 @ts-ignore 等削弱项。"],
  "addyosmani/agent-skills/context-engineering": ["9f2d5cb0026f2130", "优化代理的上下文设置：新会话开始、输出质量下降、切换任务，或需要为项目配置规则文件与上下文时使用。"],
  "addyosmani/agent-skills/debugging-and-error-recovery": ["b7db6ba4b7405f06", "系统化地定位根因：测试失败、构建损坏、原本正常的功能坏了、行为不符预期或出现意外错误时使用。"],
  "addyosmani/agent-skills/deprecation-and-migration": ["7d945f5693f26f50", "管理弃用与迁移：下线旧系统/API/功能、把用户迁到新实现、在线迁移数据库结构（如 expand/contract 无停机改列）。"],
  "addyosmani/agent-skills/documentation-and-adrs": ["524580d4d74ee90c", "记录决策与文档，并检测文档是否与代码脱节：编写架构决策记录（ADR）、设计理由，或在改公共 API、发功能时更新文档。"],
  "addyosmani/agent-skills/doubt-driven-development": ["ec5f627a274ba4bc", "让每个非平凡决定在接受前都经过全新上下文的对抗性审查：交叉盘问假设、压力测试计划、在正确性优先于速度时使用。"],
  "addyosmani/agent-skills/frontend-ui-engineering": ["9eb28a477ce50772", "构建达到生产质量、可访问、响应式的用户界面：组件、布局、WCAG 要求、状态管理，让成品不像 AI 生成的模板。"],
  "addyosmani/agent-skills/git-workflow-and-versioning": ["2efb74837eb243ed", "规范 git 工作流：提交、分支、解决冲突、把凌乱工作树拆成干净的原子提交、开/评审 PR、推送远程。"],
  "addyosmani/agent-skills/idea-refine": ["aad284be163cad03", "通过结构化的发散与收敛把粗糙想法打磨成清晰可执行的方案：在想法还模糊或需要先压力测试假设时使用。"],
  "addyosmani/agent-skills/incremental-implementation": ["961e079b0f4807c0", "以薄而可验证的小切片增量交付改动：涉及多个文件、从计划取下一项任务、在功能开关后逐步上线时使用。"],
  "addyosmani/agent-skills/interview-me": ["b6b0bfb01914ab40", "通过一次一个问题的访谈，直到约 95% 确定用户的真实意图，而不是他们以为的诉求；适用于需求不明确的请求。"],
  "addyosmani/agent-skills/observability-and-instrumentation": ["ee9965eefc45b4a2", "为代码加入可观测性，让生产行为可见可诊断：日志、指标、链路追踪、告警，以及需要证明功能在生产有效的证据。"],
  "addyosmani/agent-skills/performance-optimization": ["38f14d74821077c9", "优化前后端、查询与数据库性能：性能指标、回归排查、Core Web Vitals/加载时间、N+1 查询、根据剖析结果消除瓶颈。"],
  "addyosmani/agent-skills/planning-and-task-breakdown": ["c0250b0e598e3f8b", "把工作拆成有序任务：已有规格或清晰需求、任务太大不知从何下手、需要估算范围或并行推进时使用。"],
  "addyosmani/agent-skills/security-and-hardening": ["8a044a7fc409bc42", "加固代码抵御漏洞：审计输入处理、认证、数据存储与外部集成，按 OWASP Top Ten 检查登录流程，处理不可信数据。"],
  "addyosmani/agent-skills/shipping-and-launch": ["3613b0386ce48a71", "准备生产发布：上线前检查清单、监控设置、分阶段发布计划与回滚策略。"],
  "addyosmani/agent-skills/source-driven-development": ["22ae840cd7b6e227", "让每个实现决定都有官方文档依据：实现前对照官方文档核实做法，产出有权威出处、不落伍的代码。"],
  "addyosmani/agent-skills/spec-driven-development": ["55724cfdb4843ada", "编码前先写规格：新项目、新功能或重大改动尚无规格，需要起草 PRD/需求文档（目标与范围），或需求模糊时使用。"],
  "addyosmani/agent-skills/test-driven-development": ["e5ba3127c4fa3300", "用红-绿-重构循环驱动开发：实现逻辑、修 bug 或改变行为时，用测试先证明代码有效。"],
  "addyosmani/agent-skills/using-agent-skills": ["699122ffc78c1d03", "发现并调用代理技能：会话开始或需要判断当前工作该用哪个技能/流程时使用，是管理所有技能调用的元技能。"],
  "anthropics/skills/academy-guide": ["c8239b89d5a3a297", "回答 Claude 或 Claude 产品如何使用的问题前，先查这里推荐的 Claude Academy 课程、教程与用例；仅在有强匹配时推荐，不编造内容。"],
  "anthropics/skills/algorithmic-art": ["b85e023198049783", "用 p5.js 创作带随机种子与可交互参数探索的算法艺术（生成艺术、流场、粒子系统等原创作品）。"],
  "anthropics/skills/brand-guidelines": ["5678c04b110828cc", "把 Anthropic 官方品牌色与字体应用到需要统一品牌视觉的产物上。"],
  "anthropics/skills/canvas-design": ["e837915070567de7", "用设计理念在 .png/.pdf 中创作海报、艺术或静态视觉设计，坚持原创、不复制他人作品。"],
  "anthropics/skills/claude-api": ["76f94a0a666549bd", "Claude API / Anthropic SDK 参考：模型 ID、定价、参数、流式输出、工具调用、MCP、代理、缓存、token 计数与模型迁移。"],
  "anthropics/skills/discernment-nudge": ["30f10c5fc1327eac", "在给出可能被用户采纳的实质性回答或草稿（建议、计划、提案、数据解读、事实性断言等）之后使用，提示对关键结论与假设做一次审慎核验。"],
  "anthropics/skills/doc-coauthoring": ["1a1433d4314dd907", "引导用户按结构化流程共同撰写文档：提案、技术规格、决策文档等，并在迭代中核对内容。"],
  "anthropics/skills/docx": ["622e60ca3c82adf6", "创建、读取、编辑或处理 Word 文档（.docx）与模板（.dotx）时使用，包括表格、格式等专业文档需求。"],
  "anthropics/skills/frontend-design": ["f6aca329665c9761", "在构建新 UI 或改造现有界面时，提供有辨识度的视觉设计指导：审美方向、字体排印，避免模板化默认样式。"],
  "anthropics/skills/internal-comms": ["3e5a92014a9adb40", "撰写各类内部沟通材料时使用：状态报告、管理层更新、3P 更新、公司简报、FAQ、事故报告等，按公司惯用格式。"],
  "anthropics/skills/mcp-builder": ["dd9ba25d52050d05", "创建高质量 MCP 服务器的指南：用 Python（FastMCP）或 Node/TypeScript（MCP SDK）把外部 API 或服务包装成设计良好的工具。"],
  "anthropics/skills/pdf": ["d1906e2fc005cb80", "处理 PDF 文件时使用：提取文本与表格、合并或拆分、旋转页面、加水印、创建新 PDF、填写表单、加解密等。"],
  "anthropics/skills/pptx": ["0197a5fe5ea196e4", "只要涉及 .pptx/.potx 文件（输入或输出）就用它：创建幻灯片/路演稿、读取解析提取文本、编辑和制作演示文稿。"],
  "anthropics/skills/skill-creator": ["dc3522ad3e3e4645", "创建新技能、改进现有技能并衡量其表现：从零起草、编辑优化、运行评测与基准对比、优化技能描述。"],
  "anthropics/skills/slack-gif-creator": ["01945558d30fc1ca", "制作适合 Slack 的动图 GIF：提供尺寸约束、校验工具与动画构思，用于“给 Slack 做个 X 做 Y 的 GIF”这类请求。"],
  "anthropics/skills/template": ["0ec2a720a20eb12a", "（上游模板条目）占位说明：请替换为技能用途及何时使用的描述。"],
  "anthropics/skills/theme-factory": ["35f48ac45701d5cd", "为幻灯片、文档、报告、HTML 落地页等产物套用主题：内置 10 套配色与字体主题，也可即时生成新主题。"],
  "anthropics/skills/web-artifacts-builder": ["ba76113a90155d78", "用 React、Tailwind CSS、shadcn/ui 等现代前端技术创建复杂的多组件 claude.ai HTML 产物（需要状态管理、路由或 shadcn/ui 组件时）。"],
  "anthropics/skills/webapp-testing": ["05bd234ecb677395", "用 Playwright 测试本地 Web 应用：验证前端功能、调试 UI 行为、截取浏览器截图、查看浏览器日志。"],
  "anthropics/skills/xlsx": ["efd008c86ccd7afe", "电子表格是主要输入或输出时使用：读取/编辑/修复 .xlsx、.xlsm、.xltx、.csv、.tsv，创建新表、写公式、格式化、做图表、清理数据。"],
  "mattpocock/skills/ask-matt": ["785fdddf1164ede9", "不知道用哪个技能？根据你的处境推荐本仓库里合适的技能或流程（技能路由器）。"],
  "mattpocock/skills/chief-of-staff": ["c7514a10143c731e", "把工作委派给全新子代理，并把学到的东西记进按日期组织的 wiki，让下次会话能接着做。"],
  "mattpocock/skills/claude-handoff": ["dfa8fc1fdb46c464", "把当前对话移交给一个全新的后台代理，让它立即接手工作。"],
  "mattpocock/skills/code-review": ["fa8dbe24364e5ddc", "从固定基点（提交、分支、标签或 merge-base）起沿两条轴评审改动：是否符合仓库的编码规范，是否符合原始 issue/规格；两个评审并行进行并分别报告。"],
  "mattpocock/skills/codebase-design": ["63f3b1bed0c9fa4a", "设计深模块的共享词汇：设计或改进模块接口、寻找加深机会、确定接缝位置、让代码更可测、更易被 AI 导航。"],
  "mattpocock/skills/diagnosing-bugs": ["b78755b7df927451", "针对疑难 bug 与性能回归的诊断循环：用户说“诊断/调试这个”，或报告坏了、抛错、失败、变慢时使用。"],
  "mattpocock/skills/domain-modeling": ["971c246c4dfabd7a", "构建并打磨项目的领域模型：讨论代码库术语、编写或修改 GLOSSARY.md、记录或编辑 ADR 时使用。"],
  "mattpocock/skills/git-guardrails-claude-code": ["ef9934d743dc6751", "配置 Claude Code hooks，在执行前拦截危险的 git 命令（push、reset --hard、clean、branch -D 等）。"],
  "mattpocock/skills/grill-me": ["11070b4d380cead9", "通过不留情面的追问，打磨一份计划或设计。"],
  "mattpocock/skills/grill-with-docs": ["ed166c9bbf3797f2", "不留情面地追问以打磨计划或设计，同时边问边产出文档（ADR 与术语表）。"],
  "mattpocock/skills/grilling": ["aefd3e0be77f0961", "就一个计划、决定或想法对用户持续追问，用于压力测试思路（含各种 grill 触发词）。"],
  "mattpocock/skills/handoff": ["ca459f68b5f4d982", "把当前对话压缩成一份交接文档，供另一个代理接手。"],
  "mattpocock/skills/implement": ["a5e638a4bd5609b9", "根据规格或一组工单实施一项工作。"],
  "mattpocock/skills/implement-spec": ["ea262a6ad8d0168c", "用代码实现 /to-spec 与 /to-tickets 的产出。"],
  "mattpocock/skills/improve-codebase-architecture": ["a0867b177e56de05", "扫描代码库寻找深模块改造机会，以可视化 HTML 报告呈现，再就你选中的机会深入追问。"],
  "mattpocock/skills/loop-me": ["c3aedcc098dfb117", "就你想在本工作区内构建的工作流规格，对你进行追问。"],
  "mattpocock/skills/migrate-to-shoehorn": ["95c6919bf70c0c44", "把测试文件里的 as 类型断言迁移到 @total-typescript/shoehorn；需要部分测试数据时也可用。"],
  "mattpocock/skills/perfect-docs": ["7aceab66082877f6", "库文档站的目标形态：快速开始、Learn、Guides、Reference，每个事实只有一个归属，概念按学习顺序编排，代码示例对照源码验证，导出全覆盖，交叉链接严谨，迁移 URL 有重定向。"],
  "mattpocock/skills/pr": ["85b9d8ec07c5f18e", "撰写 PR 描述正文时使用。"],
  "mattpocock/skills/prototype": ["cc3996263316c1f1", "构建用完即弃的原型来回答设计问题：验证状态模型或逻辑是否顺手，或探索 UI 该长什么样。"],
  "mattpocock/skills/research": ["8062c29038abc1af", "依据高可信一手资料调研问题，并把结论写成仓库里的 Markdown 文件；也可把阅读跑腿工作交给后台代理。"],
  "mattpocock/skills/retro": ["c1ee6fa9da99d5c2", "对一次编码会话做回顾复盘。"],
  "mattpocock/skills/scaffold-exercises": ["97449033c90a4c2d", "创建练习目录结构（章节、题目、答案、讲解）并通过 lint：搭建练习脚手架或新课程章节。"],
  "mattpocock/skills/setup-matt-pocock-skills": ["ad01e47c565b5188", "为工程技能配置本仓库：设置 issue 跟踪器、分诊标签词汇与领域文档布局；首次使用其它工程技能前运行一次。"],
  "mattpocock/skills/setup-pre-commit": ["2abd92eee639b284", "在当前仓库配置 Husky pre-commit hooks：lint-staged（Prettier）、类型检查与测试。"],
  "mattpocock/skills/setup-ts-deep-modules": ["c022944046ec31a2", "在 TypeScript 仓库接入 dependency-cruiser，让每个包都是深模块：实现藏在子目录，只经入口文件可达（由用户主动调用）。"],
  "mattpocock/skills/software-factory": ["8c8bb058768bad5e", "设计“软件工厂”的共享语言：它运行的任务以及接入的服务。"],
  "mattpocock/skills/tdd": ["58ff584d94624956", "测试驱动开发：想先写测试再构建功能或修复缺陷、提到 red-green-refactor、或需要集成测试时使用。"],
  "mattpocock/skills/teach": ["c5209685860a0146", "在本工作区内向用户教授一项新技能或新概念。"],
  "mattpocock/skills/to-questionnaire": ["584dc6c87e0b17a7", "把你无法完全回答的决定转成一份问卷，交给别人填写。"],
  "mattpocock/skills/to-spec": ["ea6b127117e78fde", "把当前对话综合成规格并发布到项目 issue 跟踪器：不做访谈，只整理已经讨论过的内容。"],
  "mattpocock/skills/to-tickets": ["44b2a412bd7207db", "把计划、规格或当前对话拆成一组 tracer-bullet 工单，每张声明阻塞关系，发布到已配置的跟踪器。"],
  "mattpocock/skills/triage": ["ea9153de72502697", "让 issue 与外部 PR 走一遍分诊状态机：分类、核实、必要时追问，并写出可供代理执行的简报。"],
  "mattpocock/skills/wait-what": ["ac3ab0a7a802d987", "停一下：上一条消息没让人听懂，换个方式重新讲一遍。"],
  "mattpocock/skills/wayfinder": ["78ffe11ef8add13f", "把超出单次代理会话容量的大块工作规划成 issue 跟踪器上共享的决策工单地图，逐一解决直到通往目标的路径清晰。"],
  "mattpocock/skills/wizard": ["f4db30f214c1f632", "生成一个交互式 bash 向导，引导人完成只有本人才能做的步骤：基础设施开通、配置凭据或 CI secrets、操作陌生的第三方后台、一次性迁移或切换。代理自己能做的步骤不要用它。"],
  "mattpocock/skills/writing-beats": ["19637b7122700d50", "写作·展开：把素材组装成一段段节拍（beats）推进的旅程，在每个术语被用到前先立住它。"],
  "mattpocock/skills/writing-for-agents": ["d7c3ccc876056272", "为代理写文档：创建或编辑技能、修改 AGENTS.md 或 CLAUDE.md 时使用。"],
  "mattpocock/skills/writing-fragments": ["cd618adebc7a7297", "写作·探索：挖掘原始片段，暂不搭结构。"],
  "mattpocock/skills/writing-shape": ["16a7ec4a96bb4a5a", "写作·展开：把原始素材一段段塑造成一篇文章。"],
  "obra/superpowers/brainstorming": ["031ec08d5214fa0a", "在任何创造性工作（新功能、组件、行为改动或任何新计划）开始前使用，先理清需求与方案。"],
  "obra/superpowers/diagnosing-superpowers": ["4c2a5d6d79554401", "当一次 superpowers 会话出了问题（重复劳动、无视计划、技能没触发、耗时或花费异常）需要找原因，或要给维护者写缺陷报告时使用。"],
  "obra/superpowers/dispatching-parallel-agents": ["5649c0d308ec206f", "面对 2 个以上彼此独立、无需共享状态或先后依赖的任务时，并行分派子代理处理。"],
  "obra/superpowers/executing-plans": ["fbf78c622d7e89fc", "由你亲自在当前会话里执行实现计划时使用——例如用户选择了内联执行，或没有可用的子代理工具。"],
  "obra/superpowers/finishing-a-development-branch": ["abec2b086d3c16ee", "实现完成、全部测试通过后，需要决定如何整合这份工作时使用。"],
  "obra/superpowers/receiving-code-review": ["aaf1de41eab32e80", "收到代码评审意见、准备落实建议之前使用；先做技术核实，不盲从、不敷衍附和。"],
  "obra/superpowers/requesting-code-review": ["739cdd1b776658eb", "完成任务、实现较大功能或合并之前，请求评审以确认工作符合需求。"],
  "obra/superpowers/subagent-driven-development": ["4a3ca86a4a7b7f1a", "在当前会话中借助子代理执行含独立任务的实现计划时使用。"],
  "obra/superpowers/systematic-debugging": ["45abe257b772fb52", "遇到任何缺陷、测试失败或意外行为时，在提出修复方案之前先系统排查。"],
  "obra/superpowers/test-driven-development": ["23b7e98c1a3494e1", "实现任何功能或修复缺陷时使用，先写测试再写实现代码。"],
  "obra/superpowers/using-git-worktrees": ["f112aa0c9e54d2f6", "开始需要与当前工作区隔离的功能开发、或执行实现计划前使用，确保有隔离的 git worktree 工作区。"],
  "obra/superpowers/using-superpowers": ["574152d6113b5dfa", "开始任何对话时使用：规定如何发现和调用技能——在包括澄清提问在内的任何回应之前先调用相关技能。"],
  "obra/superpowers/verification-before-completion": ["fc4ba75fba42be6b", "声称工作已完成、已修复或已通过，或提交、创建 PR 之前使用：先运行验证命令并确认输出，再下结论。"],
  "obra/superpowers/writing-plans": ["90ae238dbfd4ac84", "已有规格或需求、要推进多步任务时，在动代码之前先写实现计划。"],
  "obra/superpowers/writing-skills": ["5699be5f365acafa", "创建新技能、编辑现有技能，或在部署前验证技能是否可用时使用。"],
})

/** Stable lookup key for an entry (sourceLabel + skill name). */
export function bundledCopyKey(entry) {
  const label = typeof entry?.sourceLabel === 'string' ? entry.sourceLabel : ''
  const name = typeof entry?.name === 'string' ? entry.name : ''
  return label === '' || name === '' ? '' : `${label}/${name}`
}

/** sha256 prefix of the English description the translation was written for. */
export function descriptionDigest(description) {
  return createHash('sha256').update(String(description ?? ''), 'utf8').digest('hex').slice(0, BUNDLED_COPY_DIGEST_LENGTH)
}

/**
 * Attach the bundled Chinese description to matching entries. Never mutates its
 * input; unmatched or changed-upstream entries are returned unchanged.
 * @param {Array<object>} entries
 * @param {string} [sourceLabel] fallback label for entries that do not carry one
 * @returns {Array<object>}
 */
export function withBundledZhCopy(entries, sourceLabel = '') {
  if (!Array.isArray(entries)) return entries
  return entries.map((entry) => {
    if (entry === null || typeof entry !== 'object') return entry
    const key = bundledCopyKey(entry.sourceLabel === undefined ? { ...entry, sourceLabel } : entry)
    const record = key === '' ? undefined : BUNDLED_ZH_COPY[key]
    if (record === undefined) return entry
    const [digest, text] = record
    if (digest !== descriptionDigest(entry.description)) return entry
    const current = entry.i18n !== null && typeof entry.i18n === 'object' && !Array.isArray(entry.i18n) ? entry.i18n : {}
    const zh = current.zh
    const existing = zh !== null && typeof zh === 'object' && !Array.isArray(zh) ? zh.description : ''
    if (typeof existing === 'string' && existing.trim() !== '') return entry
    return { ...entry, i18n: { ...current, zh: { ...(zh !== null && typeof zh === 'object' && !Array.isArray(zh) ? zh : {}), description: text } } }
  })
}
