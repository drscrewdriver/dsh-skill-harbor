/**
 * 跨工具技能目录表（0.8.0 vault 线）—— 首期以 findings §6 **支持级分析**已验证的
 * 10 家为准（源码 / asar / 运行态一手取证），不是第三方目录表的照抄。
 *
 * tier 语义（决定收编后动作与影子形态）：
 * - `T1` 原生共享级：natively 读 `~/.agents/skills`（SSOT）→ 收编后**免影子**
 * - `T2` 条件支持级：仅项目级读 `.agents/skills` 且要开关/信任前置 → 用户级必须影子
 * - `T3` 影子必需级：完全不读共享 → 收编后必须回留 link 影子（失败降级 copy）
 * - `T4` 仅副本级：内核硬拒链接目录 → **只能 copy**，`linkable:false` 是铁律
 *
 * 取证纪律（findings §6 约束 6）：国产闭源工具以 asar 内核扫描/真机实测为准；
 * 未经内核验证的条目一律标 `unverified:true` 且不得参与免影子判定。
 */
import { statSync } from 'node:fs'
import { join } from 'node:path'

/** 共享 SSOT 的相对路径（用户级相对 home，项目级相对 projectRoot）。 */
export const SHARED_REL = '.agents/skills'

/**
 * 首期 10 家。字段：
 * - `user`    用户级私有技能目录（相对 home）；无已知私有目录为 null
 * - `project` 项目级私有技能目录（相对 projectRoot）；无则为 null
 * - `shared`  用户级是否原生读 `~/.agents/skills`（T1 免影子的判据）
 * - `sharedProject` 项目级是否读 `<projectRoot>/.agents/skills`（T2 的 Trae：读但带开关）
 * - `switchKey` 读共享前置的宿主开关（仅 T2 有）
 * - `linkable`  该工具目录能否放 junction/symlink 影子（T4 必 false）
 * - `splitCells` 矩阵是否 project/user 分格不合并（Trae 唯一）
 */
export const AGENT_DIRS = Object.freeze([
  // ---- T1 原生共享级：收编进 SSOT 即共享，免影子 ----
  Object.freeze({
    id: 'codex', label: 'Codex', tier: 'T1',
    user: '.codex/skills', project: null,
    shared: true, sharedProject: true, linkable: true, splitCells: false,
    note: 'host_roots.rs: AGENTS_DIR_NAME=".agents" 为主路径；$CODEX_HOME/skills 是遗留兼容位',
  }),
  Object.freeze({
    id: 'opencode', label: 'OpenCode', tier: 'T1',
    user: '.config/opencode/skills', project: '.opencode/skills',
    shared: true, sharedProject: true, linkable: true, splitCells: false,
    note: '官方 skills.mdx：Global agent-compatible 含 ~/.agents/skills；另读 ~/.claude/skills',
  }),
  Object.freeze({
    id: 'qwen-code', label: 'Qwen Code', tier: 'T1',
    user: '.qwen/skills', project: '.qwen/skills',
    shared: true, sharedProject: true, linkable: true, splitCells: false,
    note: 'storage.ts: SKILL_PROVIDER_CONFIG_DIRS=[.qwen,.agents]',
  }),
  Object.freeze({
    id: 'openclaw', label: 'OpenClaw', tier: 'T1',
    user: '.openclaw/skills', project: null,
    shared: true, sharedProject: false, linkable: true, splitCells: false,
    // 仅 isDefaultStateDir() 时挂载 personal 层；自定义 state 目录实际退化为 T3。
    conditional: 'isDefaultStateDir',
    note: 'workspace-skill-sources.ts: agents-skills-personal；state 目录非默认时按 T3 处理',
  }),
  Object.freeze({
    id: 'qoder', label: 'Qoder', tier: 'T1',
    user: '.qoder/skills', project: '.qoder/skills',
    shared: true, sharedProject: true, linkable: true, splitCells: false,
    note: '运行态实证读 ~/.agents/skills（agent-reach 从该目录加载）；官方文档只写 .qoder 系，滞后于实现',
  }),

  // ---- T2 条件支持级：项目级认 .agents 但要开关；用户级必须影子 ----
  Object.freeze({
    id: 'trae', label: 'Trae', tier: 'T2',
    // 目录名是 trae-cn 不是 trae（Windows: %userprofile%/.trae-cn/skills），本机实测存在。
    user: '.trae-cn/skills', project: '.trae/skills',
    shared: false, sharedProject: true, linkable: true, splitCells: true,
    switchKey: 'AI.skills.enableAgentsDir',
    note: '官方 docs.trae.cn/ide_skills：全局只认 ~/.trae-cn/skills；项目级 .agents/skills 需开「启用 .agents 技能目录」+目录信任；同名时 .trae/skills 优先',
  }),

  // ---- T3 影子必需级：不读共享，收编后回留 link 影子 ----
  Object.freeze({
    id: 'claude', label: 'Claude Code', tier: 'T3',
    user: '.claude/skills', project: '.claude/skills',
    shared: false, sharedProject: false, linkable: true, splitCells: false,
    note: '诉求 issue #31005 仍 open；已知 #109687 软链 skills 目录重复加载，真机验收需盯',
  }),
  Object.freeze({
    id: 'workbuddy', label: 'WorkBuddy', tier: 'T3',
    user: '.workbuddy/skills', project: null,
    shared: false, sharedProject: false, linkable: true, splitCells: false,
    note: '本机 app.asar(165MB) 扫描：createSkillsDomainService 只解析 ~/.workbuddy/skills；.agents 唯一命中在沙箱白名单（白名单≠扫描）',
  }),
  Object.freeze({
    id: 'codebuddy', label: 'CodeBuddy', tier: 'T3',
    user: '.codebuddy/skills', project: '.codebuddy/skills',
    shared: false, sharedProject: false, linkable: true, splitCells: false,
    note: '与 WorkBuddy 同内核；官方只列 .codebuddy 三级',
  }),

  // ---- T4 仅副本级：拒链接，copy 是唯一分发形态 ----
  Object.freeze({
    id: 'qwenwork', label: '千问办公', tier: 'T4',
    user: '.qwenworkcn/skills', project: null,
    shared: false, sharedProject: false, linkable: false, splitCells: false,
    note: '本机 asar(278MB) 扫描 .agents/skills 零命中；内核硬断言 "Linked Skill directories are not supported"',
  }),
])

/*
 * 扩展位（findings §1，noteflowai/dsh-skills-anywhere 的 60+ 目录表）——
 * 这些条目来自第三方文档口径，**未经内核/真机验证，一律不得进首期 AGENT_DIRS 参与判定**。
 * 0.9.0 逐家验证后摘 `unverified` 转正：
 *   cursor(.cursor/skills) / gemini(.gemini + .gemini/skills) / github-copilot(.github|.copilot)
 *   windsurf(.codeium/windsurf/skills) / kimi(.config/agents/skills) / hermes / zed / amp / goose
 *   cline / Roo / kiro / zcode …（同名 `.<id>/skills` 模式）
 */

/** 按 id 取条目；不存在返回 undefined。 */
export function findAgent(id) {
  return AGENT_DIRS.find(agent => agent.id === id)
}

/** home 推导：USERPROFILE（Windows）优先，其次 HOME。取不到返回 null。 */
export function resolveHome() {
  return process.env.USERPROFILE ?? process.env.HOME ?? null
}

function isDirectory(path) {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

/**
 * 把目录表解析成**磁盘上真实存在**的扫描单元（矩阵的列来源）。
 * 本机常态缺 `.openclaw`/`.qwen`/`.config/agents`——缺失目录不出单元，不报错。
 *
 * @param {object} options
 * @param {string|null} options.home          用户目录（相对 `user` 的锚点）
 * @param {string|null} [options.projectRoot] 项目根（相对 `project` 的锚点）；null 则不出项目级单元
 * @param {boolean} [options.existingOnly=true] 只返回真实存在的目录
 * @param {(path:string)=>boolean} [options.isDirectory] 注入点（单测免真盘）
 * @returns {Array<{agent:string,label:string,tier:string,scope:'user'|'project',kind:'private'|'shared',path:string,linkable:boolean,switchKey?:string,splitCells:boolean,conditional?:string}>}
 */
export function resolveAgentDirs(options = {}) {
  const { home = resolveHome(), projectRoot = null, existingOnly = true } = options
  const dirExists = options.isDirectory ?? isDirectory
  const cells = []

  for (const agent of AGENT_DIRS) {
    // 用户级私有目录（如 ~/.claude/skills、~/.trae-cn/skills）
    if (home !== null && typeof agent.user === 'string' && agent.user !== '') {
      const path = join(home, agent.user)
      if (!existingOnly || dirExists(path)) {
        cells.push(cellOf(agent, 'user', 'private', path))
      }
    }
    // 用户级共享目录（~/.agents/skills）：只有原生读共享的家才出 shared 单元；
    // shared 单元即 SSOT，扫描方按 path 去重，不必为每家重复枚举。
    if (home !== null && agent.shared === true) {
      const path = join(home, SHARED_REL)
      if (!existingOnly || dirExists(path)) {
        cells.push(cellOf(agent, 'user', 'shared', path))
      }
    }
    // 项目级私有目录（如 <root>/.trae/skills 优先位）
    if (projectRoot !== null && typeof agent.project === 'string' && agent.project !== '') {
      const path = join(projectRoot, agent.project)
      if (!existingOnly || dirExists(path)) {
        cells.push(cellOf(agent, 'project', 'private', path))
      }
    }
    // 项目级共享目录（<root>/.agents/skills，Trae 带开关前置）
    if (projectRoot !== null && agent.sharedProject === true) {
      const path = join(projectRoot, SHARED_REL)
      if (!existingOnly || dirExists(path)) {
        cells.push(cellOf(agent, 'project', 'shared', path, { switchKey: agent.switchKey }))
      }
    }
  }

  return cells
}

function cellOf(agent, scope, kind, path, extra = {}) {
  return {
    agent: agent.id,
    label: agent.label,
    tier: agent.tier,
    scope,
    kind,
    path,
    linkable: agent.linkable,
    splitCells: agent.splitCells === true,
    ...agent.conditional === undefined ? {} : { conditional: agent.conditional },
    ...extra,
  }
}
