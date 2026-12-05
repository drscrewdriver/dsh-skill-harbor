/**
 * vault 线 Phase 2（task_8–14）：收编决策 / 计划 / SSOT 建链豁免 / 事务回滚 / 路由状态码。
 * ssot-link 与 applyAdopt 用真实临时目录 + 真 junction（Windows 免提权）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync, cpSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { resolveSsot, slugifyName, dedupeSlug, decideAdopt } from '../src/vault/ssot.js'
import { planAdopt, applyAdopt, rollback, tierShadowActions } from '../src/vault/migrate.js'
import { createSsotLink, validateSsotLinkTarget } from '../src/vault/ssot-link.js'
import { createVaultHandlers } from '../src/routes/vault.js'
import { guarded } from '../src/routes/guard.js'
import { isLinkPath } from '../src/collect/disable-link.js'

// ------------------------------------------------------- task_8: slug

test('slugifyName: 中文剥空走确定性回落；空格/下划线/大写归一', () => {
  const zh = slugifyName('技能库')
  assert.match(zh, /^skill-[0-9a-z]+$|^\w+$/, '中文要有非空 slug')
  assert.equal(zh, slugifyName('技能库'), '回落必须确定性（重跑一致）')
  assert.equal(slugifyName(' My Skill_Name '), 'my-skill-name')
  assert.equal(slugifyName('A--B'), 'a-b', '连续横线压平')
})

test('dedupeSlug: 撞车加后缀', () => {
  const taken = new Set(['foo', 'foo-2'])
  assert.equal(dedupeSlug('foo', taken), 'foo-3')
  assert.equal(dedupeSlug('bar', taken), 'bar')
})

test('resolveSsot: config 优先，缺 agentsHome 也返回路径来源标记', () => {
  const viaConfig = resolveSsot({ agentsHome: 'C:/home/.agents' })
  assert.equal(viaConfig.source, 'config')
  assert.equal(String(viaConfig.path).replace(/\\/g, '/'), 'C:/home/.agents/skills')
})

// ------------------------------------------------------- task_9: decideAdopt

test('decideAdopt rank：tier 小者胜、败者进 losers 不动；单源 reason=single-source', () => {
  const a = decideAdopt('dup', [{ agent: 'qwenwork' }, { agent: 'claude' }], 'rank')
  assert.equal(a.winner.agent, 'claude', 'T3 优先于 T4')
  assert.equal(a.reason, 'rank-priority-conflict')
  assert.deepEqual(a.losers.map(l => l.agent), ['qwenwork'])

  const b = decideAdopt('solo', [{ agent: 'workbuddy' }], 'rank')
  assert.equal(b.reason, 'single-source')
  assert.equal(b.losers.length, 0)
})

test('decideAdopt rename：败者拿 -2 后缀；skip：败者进 skipped', () => {
  const r = decideAdopt('dup', [{ agent: 'claude' }, { agent: 'codebuddy' }], 'rename')
  assert.equal(r.losers[0].target, 'dup-2')
  const s = decideAdopt('dup', [{ agent: 'claude' }, { agent: 'codebuddy' }], 'skip')
  assert.deepEqual(s.skipped.map(x => x.agent), ['codebuddy'])
})

test('decideAdopt 空源防御', () => {
  assert.equal(decideAdopt('x', [], 'rank').reason, 'no-source')
})

// ------------------------------------------------------- task_10: planAdopt（纯函数）

const ROWS = [
  { name: 'solo-zh', ssot: false, cells: [{ agent: 'claude', state: 'occupied', scope: 'user', conflict: { foreign: false }, realpath: 'C:/h/.claude/skills/solo-zh' }] },
  { name: 'dupx', ssot: false, cells: [
    { agent: 'claude', state: 'occupied', scope: 'user', conflict: { foreign: false }, realpath: 'C:/h/.claude/skills/dupx' },
    { agent: 'codebuddy', state: 'occupied', scope: 'user', conflict: { foreign: false }, realpath: 'C:/h/.codebuddy/skills/dupx' },
  ] },
  { name: 'foreign', ssot: true, cells: [{ agent: 'claude', state: 'occupied', scope: 'user', conflict: { foreign: true }, realpath: 'D:/else' }] },
  { name: 'qwsolo', ssot: false, cells: [{ agent: 'qwenwork', state: 'occupied', scope: 'user', conflict: { foreign: false }, realpath: 'C:/h/.qwenworkcn/skills/qwsolo' }] },
  { name: 'traesolo', ssot: false, cells: [{ agent: 'trae', state: 'occupied', scope: 'user', conflict: { foreign: false }, realpath: 'C:/h/.trae-cn/skills/traesolo' }] },
]

test('planAdopt: rank 策略——单源成 move，多源进 conflicts，SSOT 同名 foreign 不自动搬', () => {
  const plan = planAdopt({ rows: ROWS, ssotPath: 'C:/h/.agents/skills', policy: 'rank' })
  assert.equal(plan.ok, true)
  const moveNames = plan.moves.map(m => m.name)
  assert.ok(moveNames.includes('solo-zh') || moveNames.some(n => n.startsWith('skill-')), '中文条目以 slug 名成行')
  assert.ok(plan.conflicts.some(c => c.reason === 'multi-source-rank' && c.name === 'dupx'))
  assert.ok(plan.conflicts.some(c => c.name === 'foreign' && c.reason === 'foreign-links-only'))
})

test('planAdopt: tier 动作列——T3 link / T4 copy / T2 user link + 开关 warn', () => {
  const plan = planAdopt({ rows: ROWS, ssotPath: 'C:/h/.agents/skills', policy: 'rank', traeProjectSwitchEnabled: false })
  const qwen = plan.moves.find(m => m.agent === 'qwenwork')
  assert.deepEqual(qwen.shadows.map(s => s.action), ['copy'], 'T4 只能 copy')
  const trae = plan.moves.find(m => m.agent === 'trae')
  assert.deepEqual(trae.shadows.map(s => [s.action, s.scope]), [['link', 'user']], 'T2 用户级回留 link 影子')
  const warn = plan.checks.filter(c => c.state === 'warn')
  assert.ok(warn.length >= 1, '开关未开必须出 warn')
  assert.equal(warn[0].key, 'AI.skills.enableAgentsDir')

  const planOn = planAdopt({ rows: [ROWS[4]], ssotPath: 'C:/h/.agents/skills', traeProjectSwitchEnabled: true })
  assert.equal(planOn.checks.length, 0, '开关已确认 → 无 warn/unknown')
})

test('planAdopt: 非法 policy / 无 SSOT 直接拒绝', () => {
  assert.equal(planAdopt({ rows: ROWS, ssotPath: 'C:/x', policy: 'yolo' }).ok, false)
  assert.equal(planAdopt({ rows: ROWS, ssotPath: '' }).ok, false)
})

test('tierShadowActions: T1 免影子', () => {
  const { actions } = tierShadowActions([{ agent: 'codex', scope: 'user' }], {})
  assert.deepEqual(actions.map(a => a.action), ['none'])
})

// ------------------------------------------------------- task_11: SSOT 建链豁免（真盘）

function makeSandbox() {
  const root = mkdtempSync(join(tmpdir(), 'harbor-adopt-'))
  const home = join(root, 'home')
  const ssot = join(home, '.agents', 'skills')
  const external = join(home, '.claude', 'skills')
  const dshRoot = join(home, '.dsh', 'skills')
  mkdirSync(join(ssot, 'alpha'), { recursive: true })
  mkdirSync(external, { recursive: true })
  mkdirSync(join(dshRoot, 'beta'), { recursive: true })
  writeFileSync(join(ssot, 'alpha', 'SKILL.md'), '---\nname: alpha\n---\nbody\n', 'utf8')
  writeFileSync(join(dshRoot, 'beta', 'SKILL.md'), 'x', 'utf8')
  const roots = [
    { path: dshRoot, source: 'user-dsh' },
    { path: ssot, source: 'user-agents' },
  ]
  return { root, home, ssot, external, dshRoot, roots }
}

test('createSsotLink: SSOT 目标放行，junction 读穿且目标零写入', () => {
  const sb = makeSandbox()
  const before = readFileSync(join(sb.ssot, 'alpha', 'SKILL.md'), 'utf8')
  const outcome = createSsotLink({
    target: join(sb.ssot, 'alpha'),
    linkPath: join(sb.external, 'alpha'),
    ssotRootPath: sb.ssot,
    roots: sb.roots,
  })
  assert.equal(outcome.ok, true, JSON.stringify(outcome))
  assert.equal(isLinkPath(join(sb.external, 'alpha')), true)
  assert.equal(readFileSync(join(sb.ssot, 'alpha', 'SKILL.md'), 'utf8'), before, '目标内容未动')
  rmSync(sb.root, { recursive: true, force: true })
})

test('createSsotLink: 非 SSOT 根内目标仍拒 target-inside-root', () => {
  const sb = makeSandbox()
  const v = validateSsotLinkTarget({ target: join(sb.dshRoot, 'beta'), ssotRootPath: sb.ssot, roots: sb.roots })
  assert.equal(v.ok, false)
  assert.equal(v.reason, 'target-inside-root')
  rmSync(sb.root, { recursive: true, force: true })
})

test('createSsotLink: 自指守卫不松——linkPath 落在 SSOT 深层被拒，SSOT 直属被拦', () => {
  const sb = makeSandbox()
  // 链接挂在 SSOT 更深层（目标同级的孙子目录里）→ link-inside-ssot
  mkdirSync(join(sb.ssot, 'alpha', 'sub'), { recursive: true })
  const deep = createSsotLink({
    target: join(sb.ssot, 'alpha'),
    linkPath: join(sb.ssot, 'alpha', 'sub', 'alias'),
    ssotRootPath: sb.ssot,
    roots: sb.roots,
  })
  assert.equal(deep.ok, false)
  assert.equal(deep.reason, 'link-inside-ssot')
  // 与目标同层的兄弟位：SSOT 内建链也会被 target-contains-link 拦下（两个守卫任一都算过）
  const sibling = createSsotLink({
    target: join(sb.ssot, 'alpha'),
    linkPath: join(sb.ssot, 'alpha-alias'),
    ssotRootPath: sb.ssot,
    roots: sb.roots,
  })
  assert.equal(sibling.ok, false)
  assert.ok(['target-contains-link', 'link-inside-ssot'].includes(sibling.reason), sibling.reason)
  rmSync(sb.root, { recursive: true, force: true })
})

test('createSsotLink: 同名已存在 → name-conflict；SSOT 外目标 → target-outside-ssot', () => {
  const sb = makeSandbox()
  const dup = createSsotLink({ target: join(sb.ssot, 'alpha'), linkPath: join(sb.dshRoot, 'beta'), ssotRootPath: sb.ssot, roots: sb.roots })
  assert.equal(dup.reason, 'name-conflict')
  const outside = createSsotLink({ target: join(sb.dshRoot, 'beta'), linkPath: join(sb.external, 'nope'), ssotRootPath: sb.ssot, roots: sb.roots })
  // user-dsh 根内部 → 先在 root 闸被拒（非 SSOT 根内目标不开豁免口子）
  assert.equal(outside.ok, false)
  assert.equal(outside.reason, 'target-inside-root')
  rmSync(sb.root, { recursive: true, force: true })
})

// ------------------------------------------------------- task_12/13: apply + rollback（真盘）

function twoMovePlan(sb) {
  // 手工构造计划绕开矩阵装配：一条 T3(link)，一条 T4(copy)
  const mkSkill = (dir, name) => {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'name.md'), '', 'utf8')
    writeFileSync(join(dir, 'SKILL.md'), `---\nname: ${name}\n---\n`, 'utf8')
    return dir
  }
  const srcA = mkSkill(join(sb.external, 'adopt-me'), 'adopt-me')
  const srcB = mkSkill(join(sb.home, '.qwenworkcn', 'skills', 'other-one'), 'other-one')
  return {
    ok: true, policy: 'rank', ssotPath: sb.ssot,
    moves: [
      { name: 'adopt-me', from: srcA, agent: 'claude', target: 'adopt-me', to: join(sb.ssot, 'adopt-me'), shadows: [{ agent: 'claude', scope: 'user', action: 'link', dirRel: '.claude/skills' }] },
      { name: 'other-one', from: srcB, agent: 'qwenwork', target: 'other-one', to: join(sb.ssot, 'other-one'), shadows: [{ agent: 'qwenwork', scope: 'user', action: 'copy', dirRel: '.qwenworkcn/skills' }] },
    ],
    conflicts: [], skipped: [], checks: [],
  }
}

test('applyAdopt: 第 2 条失败 → 第 1 条被还原（事务回滚）', () => {
  const sb = makeSandbox()
  const plan = twoMovePlan(sb)
  const deps = { failHook: (stage, index) => { if (index === 1) throw new Error('injected') } }
  const result = applyAdopt({
    plan, ssotRootPath: sb.ssot, roots: sb.roots, home: sb.home,
    backupsRoot: join(sb.root, 'backups'), deps,
  })
  assert.equal(result.ok, false)
  assert.equal(result.rolledBackAll, true)
  assert.equal(result.items[0].status, 'rolled-back')
  assert.equal(existsSync(join(sb.external, 'adopt-me')), true, '第 1 条源目录已还原')
  assert.equal(existsSync(join(sb.ssot, 'adopt-me')), false, 'SSOT 副本已清除')
  assert.equal(existsSync(join(sb.home, '.qwenworkcn', 'skills', 'other-one')), true, '第 2 条源未动')
  rmSync(sb.root, { recursive: true, force: true })
})

test('applyAdopt 成功 + rollback(runId): 整链还原后目录一致', () => {
  const sb = makeSandbox()
  const plan = twoMovePlan(sb)
  const result = applyAdopt({
    plan, ssotRootPath: sb.ssot, roots: sb.roots, home: sb.home,
    backupsRoot: join(sb.root, 'backups'),
  })
  assert.equal(result.ok, true, JSON.stringify(result.items))
  assert.equal(existsSync(join(sb.ssot, 'adopt-me', 'SKILL.md')), true, '已入 SSOT')
  assert.equal(isLinkPath(join(sb.external, 'adopt-me')), true, 'T3 影子链接在位')
  assert.equal(existsSync(join(sb.ssot, 'other-one', 'SKILL.md')), true)
  assert.equal(isLinkPath(join(sb.home, '.qwenworkcn', 'skills', 'other-one')), false, 'T4 是副本不是链接')
  assert.equal(existsSync(join(sb.home, '.qwenworkcn', 'skills', 'other-one', 'SKILL.md')), true)

  const back = rollback({ runDir: join(sb.root, 'backups', result.runId) })
  assert.equal(back.ok, true, JSON.stringify(back))
  assert.equal(existsSync(join(sb.ssot, 'adopt-me')), false, '回滚后 SSOT 无残留')
  assert.equal(existsSync(join(sb.external, 'adopt-me', 'SKILL.md')), true, '源目录还原')
  assert.equal(existsSync(join(sb.home, '.qwenworkcn', 'skills', 'other-one', 'SKILL.md')), true)
  rmSync(sb.root, { recursive: true, force: true })
})

// ------------------------------------------------------- task_14: 路由状态码

function fakeRes() {
  return {
    statusCode: 0, body: null, headers: {},
    setHeader(k, v) { this.headers[k] = v },
    end(b) { this.body = b },
  }
}

const HANDLER_CONFIG = { agentsHome: 'C:/no/such/home/.agents', dshHome: 'C:/no/such/dsh' }

function handlers() {
  return createVaultHandlers(
    { snapshot: async () => ({ takenAt: 1, roots: [], observations: [] }), config: HANDLER_CONFIG },
    { resolveAgentDirs: () => [], readdirSync: () => [] },
  )
}

test('adopt/apply 未带 confirm → 409 confirm-required；非法 policy → 400', async () => {
  const h = handlers()
  const res1 = fakeRes()
  await h.adoptApply({}, res1, {})
  assert.equal(res1.statusCode, 409)
  assert.equal(JSON.parse(res1.body).error, 'confirm-required')

  const res2 = fakeRes()
  await h.adoptApply({}, res2, { confirm: true, policy: 'yolo' })
  assert.equal(res2.statusCode, 400)
})

test('adopt/preview 非法 policy → 400（空矩阵下合法 policy 返 200 空计划）', async () => {
  const h = handlers()
  const res1 = fakeRes()
  await h.adoptPreview({}, res1, { policy: 'nope' })
  assert.equal(res1.statusCode, 400)

  const res2 = fakeRes()
  await h.adoptPreview({}, res2, { policy: 'rank' })
  assert.equal(res2.statusCode, 200)
  const plan = JSON.parse(res2.body).plan
  assert.equal(plan.ok, true)
  assert.equal(plan.moves.length, 0, '零写盘 dry-run：无候选即空计划')
})

test('adopt/rollback 非法 runId → 400；manifest 缺失 → 404', async () => {
  const h = handlers()
  const res1 = fakeRes()
  await h.adoptRollback({}, res1, {})
  assert.equal(res1.statusCode, 400)
  const res2 = fakeRes()
  await h.adoptRollback({}, res2, { runId: '../escape' })
  assert.equal(res2.statusCode, 400)
  const res3 = fakeRes()
  await h.adoptRollback({}, res3, { runId: 'adopt-1' })
  assert.equal(res3.statusCode, 404)
})

test('guarded 闸：POST 无 CSRF 头 → 403（写路由必须过闸）', async () => {
  const h = handlers()
  const handler = guarded({ get: () => undefined }, { methods: ['POST'] }, h.adoptApply)
  async function* bodyGen() {}
  const req = Object.assign(bodyGen(), { method: 'POST', headers: { 'sec-fetch-site': 'same-origin' }, socket: { remoteAddress: '127.0.0.1' } })
  const res = fakeRes()
  await handler(req, res)
  assert.equal(res.statusCode, 403)
  assert.equal(JSON.parse(res.body).error, 'missing-csrf-header')
})
