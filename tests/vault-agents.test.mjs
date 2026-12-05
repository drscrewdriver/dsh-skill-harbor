/**
 * vault 线 Phase 1（task_1/task_2）：AGENT_DIRS 不变量 + resolveAgentDirs 容错。
 * 判定基线：findings §6 支持级分析（T1 免影子 / T2 验开关 / T3 link / T4 copy-only）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'

import { AGENT_DIRS, SHARED_REL, findAgent, resolveAgentDirs } from '../src/collect/agents.js'

// ------------------------------------------------------- task_1: 目录表不变量

test('AGENT_DIRS: 首期 10 家，id 唯一，tier ∈ T1–T4', () => {
  const ids = AGENT_DIRS.map(a => a.id)
  assert.equal(ids.length, 10)
  assert.equal(new Set(ids).size, ids.length, 'id 必须唯一')
  for (const agent of AGENT_DIRS) {
    assert.ok(['T1', 'T2', 'T3', 'T4'].includes(agent.tier), `${agent.id} tier 非法: ${agent.tier}`)
  }
})

test('AGENT_DIRS: tier 与字段联动铁律', () => {
  for (const agent of AGENT_DIRS) {
    // T4 必 linkable:false（千问办公内核硬断言拒链接）
    if (agent.tier === 'T4') assert.equal(agent.linkable, false, `${agent.id}: T4 必须 linkable:false`)
    // T1 必 shared:true（读 SSOT 才叫原生共享级）
    if (agent.tier === 'T1') assert.equal(agent.shared, true, `${agent.id}: T1 必须 shared:true`)
    // T3 必不读共享（读就不是影子必需级了）
    if (agent.tier === 'T3') assert.equal(agent.shared, false, `${agent.id}: T3 不得标 shared:true`)
    // T2 必带开关键（Trae 的 .agents 支持是条件性的）
    if (agent.tier === 'T2') {
      assert.equal(typeof agent.switchKey, 'string', `${agent.id}: T2 必须有 switchKey`)
      assert.equal(agent.shared, false, `${agent.id}: T2 用户级不读共享`)
      assert.equal(agent.sharedProject, true, `${agent.id}: T2 项目级条件读共享`)
    }
  }
})

test('AGENT_DIRS: Trae 用 .trae-cn（不是 .trae）且是唯一分格工具', () => {
  const trae = findAgent('trae')
  assert.equal(trae.user, '.trae-cn/skills')
  assert.equal(trae.splitCells, true)
  assert.equal(trae.switchKey, 'AI.skills.enableAgentsDir')
  // 其余九家都不分格
  for (const agent of AGENT_DIRS) {
    if (agent.id !== 'trae') assert.notEqual(agent.splitCells, true, `${agent.id} 不应分格`)
  }
})

test('AGENT_DIRS: 千问办公是唯一 T4 且拒链接', () => {
  const t4 = AGENT_DIRS.filter(a => a.tier === 'T4')
  assert.deepEqual(t4.map(a => a.id), ['qwenwork'])
  assert.equal(findAgent('qwenwork').user, '.qwenworkcn/skills')
})

// ------------------------------------------------------- task_2: 解析容错

/** 归一分隔符再比较，避免 join 混合 / 与 \ 的假不相等。 */
function norm(path) {
  return path.replace(/\\/g, '/')
}

test('resolveAgentDirs: 缺失目录不出单元（本机 .openclaw/.qwen 不存在场景）', () => {
  const home = 'C:/Users/test'
  const present = new Set([
    join(home, '.claude/skills'),
    join(home, '.trae-cn/skills'),
    join(home, '.qwenworkcn/skills'),
    join(home, SHARED_REL),
  ].map(norm))
  const cells = resolveAgentDirs({ home, projectRoot: null, isDirectory: p => present.has(norm(p)) })

  const agents = [...new Set(cells.map(c => c.agent))].sort()
  // .codex/.config/opencode/.qwen/.openclaw/.qoder/.workbuddy/.codebuddy 均不存在 → 不出
  assert.deepEqual(agents, ['claude', 'codex', 'openclaw', 'opencode', 'qoder', 'qwen-code', 'qwenwork', 'trae']
    .filter(id => ['claude', 'trae', 'qwenwork'].includes(id))
    .concat(['codex', 'openclaw', 'opencode', 'qoder', 'qwen-code']) // T1 的 shared 单元指向存在的 ~/.agents/skills
    .sort())
})

test('resolveAgentDirs: T1 出 shared 单元、T3 不出；shared 单元路径全同（SSOT 去重前提）', () => {
  const home = 'C:/Users/test'
  const all = new Set()
  for (const agent of AGENT_DIRS) {
    if (agent.user) all.add(norm(join(home, agent.user)))
  }
  all.add(norm(join(home, SHARED_REL)))
  const cells = resolveAgentDirs({ home, projectRoot: null, isDirectory: p => all.has(norm(p)) })

  assert.ok(cells.some(c => c.agent === 'codex' && c.kind === 'shared'))
  assert.ok(!cells.some(c => c.agent === 'claude' && c.kind === 'shared'), 'T3 用户级不读共享')
  assert.ok(!cells.some(c => c.agent === 'trae' && c.kind === 'shared' && c.scope === 'user'), 'T2 用户级不读共享')
  const sharedPaths = [...new Set(cells.filter(c => c.kind === 'shared').map(c => norm(c.path)))]
  assert.deepEqual(sharedPaths, [norm(join(home, SHARED_REL))], 'shared 单元必须收敛到同一个 SSOT 路径')
})

test('resolveAgentDirs: Trae project/user 分格——用户级私有 + 项目级共享(带 switchKey) + 项目级私有', () => {
  const home = 'C:/Users/test'
  const projectRoot = 'E:/repo/app'
  const present = new Set([
    join(home, '.trae-cn/skills'),
    join(projectRoot, '.trae/skills'),
    join(projectRoot, SHARED_REL),
  ].map(norm))
  const cells = resolveAgentDirs({ home, projectRoot, isDirectory: p => present.has(norm(p)) })
  const traeCells = cells.filter(c => c.agent === 'trae')

  assert.equal(traeCells.length, 3, 'Trae 三格：user-private / project-private / project-shared')
  const userPrivate = traeCells.find(c => c.scope === 'user')
  assert.equal(userPrivate.kind, 'private')
  const projectShared = traeCells.find(c => c.scope === 'project' && c.kind === 'shared')
  assert.equal(projectShared.switchKey, 'AI.skills.enableAgentsDir', '项目级共享格必须携带开关键供 check')
})

test('resolveAgentDirs: projectRoot 为 null 时不出任何项目级单元', () => {
  const cells = resolveAgentDirs({ home: 'C:/Users/test', projectRoot: null, isDirectory: () => true })
  assert.ok(cells.every(c => c.scope === 'user'))
})
