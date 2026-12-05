/**
 * vault 线 Phase 1（task_3/task_4）：五态矩阵判定。
 * 纯函数核——不碰文件系统，全部数据由 fixture 构造。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { VAULT_STATE, buildVaultMatrix, dedupeByRealpath, summarize } from '../src/collect/shadow-matrix.js'
import { assembleVaultMatrix, createVaultHandlers } from '../src/routes/vault.js'

const SSOT = [
  { name: 'alpha', realpath: 'C:/home/.agents/skills/alpha' },
  { name: 'beta', realpath: 'C:/home/.agents/skills/beta' },
  { name: 'epsilon', realpath: 'C:/home/.agents/skills/epsilon' },
  { name: 'delta', realpath: 'C:/home/.agents/skills/delta' },
]

/** T1 家共享单元（codex）+ T2 Trae 项目级共享单元（带开关） */
const SHARED = [
  { agent: 'codex', label: 'Codex', tier: 'T1', scope: 'user', splitCells: false },
  { agent: 'trae', label: 'Trae', tier: 'T2', scope: 'project', splitCells: true, switchKey: 'AI.skills.enableAgentsDir' },
]

const PRIVATE = [
  {
    agent: 'claude', label: 'Claude Code', tier: 'T3', scope: 'user', splitCells: false, linkable: true,
    entries: [
      // 指向 SSOT 的 junction → shadow
      { name: 'alpha', isLink: true, targetReal: 'C:/home/.agents/skills/alpha' },
      // 断链 → dangling
      { name: 'delta', isLink: true, targetReal: null, broken: true },
      // 指他处的链接（SSOT 同名）→ occupied + foreign
      { name: 'epsilon', isLink: true, targetReal: 'D:/elsewhere/epsilon' },
      // 私有实体目录，SSOT 无同名 → occupied + 待收编
      { name: 'gamma', isLink: false, dirReal: 'C:/home/.claude/skills/gamma' },
    ],
  },
  {
    agent: 'trae', label: 'Trae', tier: 'T2', scope: 'user', splitCells: true, linkable: true,
    entries: [{ name: 'beta', isLink: true, targetReal: 'C:/home/.agents/skills/beta' }],
  },
  {
    agent: 'qwenwork', label: '千问办公', tier: 'T4', scope: 'user', splitCells: false, linkable: false,
    entries: [{ name: 'beta', isLink: false, dirReal: 'C:/home/.qwenworkcn/skills/beta' }],
  },
]

function matrix() {
  return buildVaultMatrix({ ssotEntries: SSOT, sharedCells: SHARED, privateCells: PRIVATE, observations: [] })
}

test('五态齐活：direct/shadow/missing/dangling/occupied 各判对', () => {
  const { rows } = matrix()
  const row = name => rows.find(r => r.name === name)

  // direct：alpha 在 SSOT，codex T1 共享单元
  const alphaCodex = row('alpha').cells.find(c => c.agent === 'codex' && c.kind === 'shared')
  assert.equal(alphaCodex.state, VAULT_STATE.DIRECT)

  // shadow：alpha 在 claude 目录是指向 SSOT 的 junction
  const alphaClaude = row('alpha').cells.find(c => c.agent === 'claude')
  assert.equal(alphaClaude.state, VAULT_STATE.SHADOW)
  assert.equal(alphaClaude.form, 'link')

  // dangling：delta 链接目标已删
  assert.equal(row('delta').cells.find(c => c.agent === 'claude').state, VAULT_STATE.DANGLING)

  // occupied（同名异源）：epsilon 链接指向别处而 SSOT 有同名
  const epsilonClaude = row('epsilon').cells.find(c => c.agent === 'claude')
  assert.equal(epsilonClaude.state, VAULT_STATE.OCCUPIED)
  assert.equal(epsilonClaude.conflict.foreign, true)
  assert.equal(epsilonClaude.conflict.reason, 'link-to-other')

  // occupied（独占待收编）：gamma 只在 claude，SSOT 没有
  const gammaClaude = row('gamma').cells.find(c => c.agent === 'claude')
  assert.equal(gammaClaude.state, VAULT_STATE.OCCUPIED)
  assert.equal(gammaClaude.conflict.foreign, false)
  assert.equal(gammaClaude.adoptable, true)
  // gamma 对 codex 是 missing（SSOT 没有，共享格看不见）
  assert.equal(row('gamma').cells.find(c => c.agent === 'codex').state, VAULT_STATE.MISSING)
})

test('T4 格：copyOnly 标记 + 非链接实体判 occupied（SSOT 有同名 → 待漂移检测接管）', () => {
  const { rows } = matrix()
  const betaQwen = rows.find(r => r.name === 'beta').cells.find(c => c.agent === 'qwenwork')
  assert.equal(betaQwen.copyOnly, true)
  assert.equal(betaQwen.linkable, false)
  assert.equal(betaQwen.state, VAULT_STATE.OCCUPIED)
  assert.equal(betaQwen.conflict.foreign, true)
})

test('Trae project/user 分格不合并：trae:user 与 trae:project 是两列', () => {
  const { columns, rows } = matrix()
  const traeCols = columns.filter(c => c.agent === 'trae')
  assert.equal(traeCols.length, 2, 'Trae 必须出两列')
  assert.deepEqual(traeCols.map(c => c.key).sort(), ['trae:project', 'trae:user'])
  // 非分格家只出一列
  assert.equal(columns.filter(c => c.agent === 'claude').length, 1)
  assert.equal(columns.filter(c => c.agent === 'codex').length, 1)

  // beta：user 列 shadow（私有格 junction），project 列 direct（共享格）——两态并存不合并
  const beta = rows.find(r => r.name === 'beta')
  const userCol = beta.columnStates['trae:user']
  const projCol = beta.columnStates['trae:project']
  assert.equal(userCol, VAULT_STATE.SHADOW)
  assert.equal(projCol, VAULT_STATE.DIRECT)
  // 项目级共享格带 switchKey 供后续 check
  const traeShared = beta.cells.find(c => c.agent === 'trae' && c.kind === 'shared')
  assert.equal(traeShared.switchKey, 'AI.skills.enableAgentsDir')
})

test('双 junction 同源（ego-skills 案）：两个不同名链接指同一目标各自成行；同名重复登记去重', () => {
  const dup = [
    { name: 'ego-browser', isLink: true, targetReal: 'C:/Program Files/ego/ego-browser' },
    { name: 'ego-browser', isLink: true, targetReal: 'C:/Program Files/ego/ego-browser' },
    { name: 'ego-skills', isLink: true, targetReal: 'C:/Program Files/ego/ego-browser' },
  ]
  assert.equal(dedupeByRealpath(dup).length, 2, '同名同目标去重，不同名同目标保留')

  const { rows } = buildVaultMatrix({
    ssotEntries: [],
    sharedCells: [],
    privateCells: [{ agent: 'claude', label: 'Claude Code', tier: 'T3', scope: 'user', linkable: true, entries: dup }],
  })
  assert.deepEqual(rows.map(r => r.name).sort(), ['ego-browser', 'ego-skills'])
})

test('dshShadow 独立字段：DSH 根间遮蔽不进 cell.state（task_4 不混态）', () => {
  const observations = [
    { name: 'alpha', source: 'user-dsh', rank: 400, shadowedBy: { source: 'project-dsh', rank: 100 } },
  ]
  const { rows } = buildVaultMatrix({ ssotEntries: SSOT, sharedCells: SHARED, privateCells: PRIVATE, observations })
  const alpha = rows.find(r => r.name === 'alpha')
  assert.deepEqual(alpha.dshShadow, { source: 'project-dsh', rank: 100 })
  // state 集合里绝不出现 shadowed
  for (const row of rows) {
    for (const cell of row.cells) {
      assert.notEqual(cell.state, 'shadowed', 'DSH 遮蔽与外部被占必须是两个面')
    }
  }
})

test('summary 计数与行 cells 一致；空输入出空矩阵', () => {
  const { rows, summary } = matrix()
  const recount = summarize(rows)
  assert.deepEqual(summary, recount)
  assert.ok(summary.direct > 0 && summary.linked > 0 && summary.missing > 0 && summary.dangling > 0 && summary.conflict > 0)

  const empty = buildVaultMatrix({})
  assert.deepEqual(empty.rows, [])
  assert.deepEqual(empty.columns, [])
  assert.deepEqual(empty.summary, { direct: 0, linked: 0, missing: 0, dangling: 0, conflict: 0, copyOnly: 0 })
})

// ---------------------------------------- task_5: 路由装配层（mock IO，免真盘）

function fakeRealpath() {
  const fn = path => path
  fn.native = path => path
  return fn
}

function makeDeps(agentCells, dirEntries) {
  return {
    resolveAgentDirs: () => agentCells,
    readdirSync: dir => dirEntries[dir] ?? [],
    realpathSync: fakeRealpath(),
  }
}

const CONFIG = { agentsHome: 'C:/home/.agents', home: 'C:/home' }

function snapWith(observations, roots = [{ source: 'user-agents', path: 'C:/home/.agents/skills' }]) {
  return { takenAt: 1, roots, observations }
}

test('assembleVaultMatrix: 空快照出空矩阵，不报错', () => {
  const out = assembleVaultMatrix({ config: CONFIG, snapshot: snapWith([]), deps: makeDeps([], {}) })
  assert.deepEqual(out.rows, [])
  // join 在 Windows 下用反斜杠，断言前归一
  assert.equal(String(out.ssotPath).replace(/\\/g, '/'), 'C:/home/.agents/skills')
  assert.equal(out.takenAt, 1)
})

test('assembleVaultMatrix: 单源技能——SSOT 有、T1 共享格 direct', () => {
  const observations = [{ name: 'reach', source: 'user-agents', fileState: 'editable', path: 'C:/home/.agents/skills/reach/SKILL.md' }]
  const cells = [{ agent: 'codex', label: 'Codex', tier: 'T1', scope: 'user', kind: 'shared', path: 'C:/home/.agents/skills', linkable: true, splitCells: false }]
  const out = assembleVaultMatrix({ config: CONFIG, snapshot: snapWith(observations), deps: makeDeps(cells, {}) })

  assert.equal(out.rows.length, 1)
  assert.equal(out.rows[0].name, 'reach')
  assert.equal(out.rows[0].ssot, true)
  assert.equal(out.rows[0].cells[0].state, VAULT_STATE.DIRECT)
})

test('assembleVaultMatrix: 同名异源冲突——外部实体目录与 SSOT 同名 → occupied 且进 row.conflicts', () => {
  const observations = [{ name: 'dup', source: 'user-agents', fileState: 'editable', path: 'C:/home/.agents/skills/dup/SKILL.md' }]
  const cells = [
    { agent: 'codex', label: 'Codex', tier: 'T1', scope: 'user', kind: 'shared', path: 'C:/home/.agents/skills', linkable: true, splitCells: false },
    { agent: 'claude', label: 'Claude Code', tier: 'T3', scope: 'user', kind: 'private', path: 'C:/home/.claude/skills', linkable: true, splitCells: false },
  ]
  const dirs = { 'C:/home/.claude/skills': [{ name: 'dup', isSymbolicLink: () => false, isDirectory: () => true }] }
  const out = assembleVaultMatrix({ config: CONFIG, snapshot: snapWith(observations), deps: makeDeps(cells, dirs) })

  const row = out.rows.find(r => r.name === 'dup')
  const claudeCell = row.cells.find(c => c.agent === 'claude')
  assert.equal(claudeCell.state, VAULT_STATE.OCCUPIED)
  assert.equal(claudeCell.conflict.foreign, true)
  assert.deepEqual(row.conflicts, ['claude'])
  assert.ok(out.summary.conflict >= 1)
})

test('createVaultHandlers.matrix: 经 sendJson 返 200 与矩阵结构', async () => {
  const handlers = createVaultHandlers(
    { snapshot: async () => snapWith([]), config: CONFIG },
    makeDeps([], {}),
  )
  const res = { statusCode: 0, headers: {}, body: null, setHeader(k, v) { this.headers[k] = v }, end(b) { this.body = b } }
  await handlers.matrix({}, res)
  assert.equal(res.statusCode, 200)
  const payload = JSON.parse(res.body)
  assert.deepEqual(payload.rows, [])
  assert.ok('summary' in payload && 'columns' in payload)
})
