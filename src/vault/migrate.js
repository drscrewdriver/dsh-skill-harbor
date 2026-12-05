/**
 * 收编（adopt）：外部私有目录技能 → SSOT 的事务迁移。
 *
 * 三段式（spec §2）：
 * - `planAdopt()`   纯函数 dry-run：只吃矩阵 rows，输出 moves/conflicts/skipped +
 *                   逐条 tier 动作列 + Trae 开关 check。**零写盘**（fs 计数为 0 由单测钉死）。
 * - `applyAdopt()`  逐条执行：备份 → 移入 SSOT → 按 tier 回留影子；任一步失败**回滚该条**。
 * - `rollback()`    按 runId 的 manifest 逆序整链还原。
 *
 * tier 动作（findings §6）：T1 免影子 / T2 用户级 link + 项目级验开关 / T3 link / T4 copy。
 * 同名异源（conflict.foreign）与「SSOT 已有同名」的行一律只进 conflicts，不自动动外部条目。
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { findAgent } from '../collect/agents.js'
import { isLinkPath, removeLink } from '../collect/disable-link.js'
import { decideAdopt, slugifyName } from './ssot.js'
import { createSsotLink } from './ssot-link.js'

const IO_DEFAULTS = { cpSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync, statSync, createSsotLink, isLinkPath, removeLink }

/** 删影子入口：link 只摘重解析点（绝不跟随递归删目标），copy 才递归删。 */
function removeShadowEntry(path, io) {
  if (io.isLinkPath(path)) {
    io.removeLink(path)
    return
  }
  io.rmSync(path, { recursive: true, force: true })
}

/** 收编候选：矩阵行里存在「外部私有目录被独占/被占」条目的行（SSOT 同名行也进，由 plan 阶段归入 conflicts）。 */
export function collectAdoptCandidates(rows) {
  const candidates = []
  for (const row of rows ?? []) {
    const occupied = row.cells.filter(c => c.state === 'occupied' && c.conflict !== null && c.conflict.foreign === false)
    const foreign = row.cells.filter(c => c.state === 'occupied' && c.conflict?.foreign === true)
    if (occupied.length === 0 && foreign.length === 0) continue
    candidates.push({ name: row.name, ssot: row.ssot === true, occupied, foreign })
  }
  return candidates
}

/**
 * 影子动作列：收编落地后，该技能原来的每个占用方 agent 各回留什么形态入口。
 * @param {Array<{agent:string}>} winnerSources 胜者来源（按 agent 各出一条影子）
 * @param {object} options
 * @param {boolean|null} [options.traeProjectSwitchEnabled] null = 未读到开关状态
 */
export function tierShadowActions(winnerSources, options = {}) {
  const { traeProjectSwitchEnabled = null } = options
  const actions = []
  const checks = []
  for (const src of winnerSources) {
    const agent = findAgent(src.agent)
    if (agent === undefined) continue
    if (agent.tier === 'T1') {
      // 原生共享级：移入 SSOT 即可见。私有目录若真存在条目，移走后不留影子。
      actions.push({ agent: agent.id, scope: src.scope ?? 'user', action: 'none', reason: 'T1-native-shared' })
      continue
    }
    if (agent.tier === 'T2') {
      // Trae：用户级必须影子；项目级共享依赖开关
      actions.push({ agent: agent.id, scope: 'user', action: 'link', dirRel: agent.user, reason: 'T2-user-shadow' })
      if (src.scope === 'project' || traeProjectSwitchEnabled !== true) {
        checks.push({
          agent: agent.id,
          kind: 'switch',
          key: agent.switchKey,
          state: traeProjectSwitchEnabled === true ? 'ok' : traeProjectSwitchEnabled === false ? 'warn' : 'unknown',
          message: traeProjectSwitchEnabled === true
            ? 'project .agents/skills enabled'
            : 'Trae 未确认开启「启用 .agents 技能目录」（AI.skills.enableAgentsDir）：项目级收编后 Trae 可能看不到',
        })
      }
      continue
    }
    if (agent.tier === 'T4') {
      actions.push({ agent: agent.id, scope: 'user', action: 'copy', dirRel: agent.user, reason: 'T4-link-refused' })
      continue
    }
    // T3：默认 link
    actions.push({ agent: agent.id, scope: src.scope ?? 'user', action: 'link', dirRel: agent.user, reason: 'T3-shadow-required' })
  }
  return { actions, checks }
}

/**
 * dry-run 计划（纯函数，无 IO）。
 * @param {object} input
 * @param {Array<object>} input.rows        buildVaultMatrix 的 rows
 * @param {string} input.ssotPath           SSOT 目录
 * @param {Array<string>} [input.takenNames] SSOT 既有名（判撞车）
 * @param {'rank'|'rename'|'skip'} [input.policy='rank']
 * @param {boolean|null} [input.traeProjectSwitchEnabled]
 * @param {Array<string>} [input.only] 只收编这些名字（面板勾选）
 */
export function planAdopt(input) {
  const {
    rows = [],
    ssotPath,
    takenNames = [],
    policy = 'rank',
    traeProjectSwitchEnabled = null,
    only = null,
  } = input

  if (typeof ssotPath !== 'string' || ssotPath === '') {
    return { ok: false, reason: 'ssot-unresolved', moves: [], conflicts: [], skipped: [] }
  }
  if (!['rank', 'rename', 'skip'].includes(policy)) {
    return { ok: false, reason: 'invalid-policy', moves: [], conflicts: [], skipped: [] }
  }

  const taken = new Set(takenNames.map(n => slugifyName(n)))
  const moves = []
  const conflicts = []
  const skipped = []
  const checks = []

  for (const cand of collectAdoptCandidates(rows)) {
    if (only !== null && !only.map(n => String(n).toLowerCase()).includes(cand.name.toLowerCase())) continue

    // SSOT 已有同名：外部条目一律只报不搬（人工裁决同名异源）
    if (cand.ssot === true) {
      conflicts.push({
        name: cand.name,
        reason: cand.occupied.length > 0 ? 'ssot-name-clash' : 'foreign-links-only',
        agents: [...cand.occupied, ...cand.foreign].map(c => c.agent),
      })
      continue
    }

    // 外部只有「同名异源」链接 → 保守只报不搬
    if (cand.occupied.length === 0 && cand.foreign.length > 0) {
      conflicts.push({ name: cand.name, reason: 'foreign-links-only', agents: cand.foreign.map(c => c.agent) })
      continue
    }

    const sources = cand.occupied.map(c => ({ agent: c.agent, scope: c.scope, from: c.realpath ?? null }))
    const decision = decideAdopt(cand.name, sources, policy, taken)

    // 多源且策略是 rank → 败者不动，进 conflicts 待人工
    if (decision.losers.length > 0 && policy === 'rank') {
      conflicts.push({
        name: cand.name,
        reason: 'multi-source-rank',
        winner: decision.winner.agent,
        losers: decision.losers.map(l => l.agent),
      })
    }
    if (decision.skipped.length > 0) {
      skipped.push({ name: cand.name, agents: decision.skipped.map(l => l.agent), reason: 'policy-skip' })
    }

    taken.add(decision.target)
    const { actions, checks: rowChecks } = tierShadowActions([decision.winner], { traeProjectSwitchEnabled })
    checks.push(...rowChecks)

    moves.push({
      name: cand.name,
      from: decision.winner.from ?? sources[0].from,
      agent: decision.winner.agent,
      target: decision.target,
      to: join(ssotPath, decision.target),
      shadows: actions,
      reason: decision.reason,
    })

    // rename 策略：败者也进库（各自后缀名）
    if (policy === 'rename') {
      for (const loser of decision.losers) {
        taken.add(loser.target)
        const loserActions = tierShadowActions([{ agent: loser.agent, scope: loser.scope }], { traeProjectSwitchEnabled }).actions
        moves.push({
          name: `${cand.name}@${loser.agent}`,
          from: loser.from ?? null,
          agent: loser.agent,
          target: loser.target,
          to: join(ssotPath, loser.target),
          shadows: loserActions,
          reason: 'renamed-loser',
        })
      }
    }
  }

  return {
    ok: true,
    ssotPath,
    policy,
    moves,
    conflicts,
    skipped,
    checks,
    totals: { moves: moves.length, conflicts: conflicts.length, skipped: skipped.length },
  }
}

/**
 * 执行计划：逐条 备份 → 移入 → 建影子；本条任一步失败立即回滚本条。
 * 备份落 `$DSH_HOME/skill-harbor/backups/<runId>/`（不进 SSOT，防被扫描成技能）。
 *
 * @param {object} input
 * @param {object} input.plan        planAdopt 结果（ok:true）
 * @param {string} input.ssotRootPath SSOT 根（= ssotPath，建链豁免用）
 * @param {Array<{path:string,source:string}>} input.roots DSH 扫描根（createSsotLink 校验用）
 * @param {string} input.home        用户目录（影子 dirRel 的锚点）
 * @param {string} input.backupsRoot backups 根
 * @param {object} [input.deps]      IO 注入点（单测）：{fs..., failHook?}
 */
export function applyAdopt(input) {
  const { plan, ssotRootPath, roots, home, backupsRoot } = input
  const io = { ...IO_DEFAULTS, ...(input.deps ?? {}) }
  const failHook = input.deps?.failHook ?? null

  if (plan?.ok !== true) return { ok: false, reason: 'invalid-plan', items: [] }
  if (plan.moves.length === 0) return { ok: true, runId: null, items: [], empty: true }

  const runId = `adopt-${Date.now()}`
  const runDir = join(backupsRoot, runId)
  io.mkdirSync(runDir, { recursive: true })

  let rolledBackAll = false
  const items = []
  for (const [index, move] of plan.moves.entries()) {
    const item = { name: move.name, agent: move.agent, from: move.from, to: move.to, backup: null, shadows: [], status: 'pending' }
    items.push(item)
    try {
      if (failHook !== null) failHook('move', index, move)
      if (typeof move.from !== 'string' || !io.existsSync(move.from)) throw new Error('source-missing')

      // 1) 逐条备份（manifest 记路径，restore 靠它）
      item.backup = join(runDir, `${index}-${slugifyName(move.agent)}-${move.target}`)
      io.cpSync(move.from, item.backup, { recursive: true })

      // 2) 移入 SSOT：copy → delete（跨卷安全；SSOT 撞名再查一次）
      if (io.existsSync(move.to)) throw new Error('target-exists')
      io.cpSync(move.from, move.to, { recursive: true })
      io.rmSync(move.from, { recursive: true, force: true })

      // 3) 按 tier 回留影子
      for (const shadow of move.shadows) {
        if (shadow.action === 'none') continue
        const agentDir = typeof shadow.dirRel === 'string' ? join(home, shadow.dirRel) : null
        if (agentDir === null) continue
        const entryPath = join(agentDir, move.target)
        if (shadow.action === 'link') {
          const outcome = io.createSsotLink({ target: move.to, linkPath: entryPath, ssotRootPath, roots })
          if (!outcome.ok) throw new Error(`shadow-link:${outcome.reason}`)
          item.shadows.push({ mode: 'link', path: entryPath })
        } else if (shadow.action === 'copy') {
          if (io.existsSync(entryPath)) throw new Error('shadow-name-conflict')
          io.cpSync(move.to, entryPath, { recursive: true })
          item.shadows.push({ mode: 'copy', path: entryPath })
        }
      }
      item.status = 'done'
    } catch (error) {
      // 本条失败 → 就地逆序还原本条；事务语义：之前已完成的条目一并回滚
      item.status = 'failed'
      item.error = String(error?.message ?? error)
      undoItem(item, io)
      for (const prev of items.slice(0, index).reverse()) {
        if (prev.status === 'done') {
          undoItem(prev, io)
          prev.status = 'rolled-back'
        }
      }
      rolledBackAll = true
      break // 失败即止：不再继续后续条目
    }
  }

  const manifest = { runId, createdAt: Date.now(), plan: { policy: plan.policy, ssotPath: plan.ssotPath }, items }
  io.writeFileSync(join(runDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8')

  const failed = items.filter(i => i.status === 'failed')
  return { ok: failed.length === 0, runId, items, rolledBackAll, ...(failed.length > 0 ? { reason: 'item-failed' } : {}) }
}

/** 失败条目就地逆序还原：删影子 → 删 SSOT 副本 → 备份回移。尽力而为。 */
function undoItem(item, io) {
  for (const shadow of [...item.shadows].reverse()) {
    try {
      removeShadowEntry(shadow.path, io)
    } catch {
      /* 尽力 */
    }
  }
  try {
    if (item.status !== 'pending' && io.existsSync(item.to)) io.rmSync(item.to, { recursive: true, force: true })
  } catch {
    /* 尽力 */
  }
  try {
    if (item.backup !== null && io.existsSync(item.backup) && !io.existsSync(item.from)) {
      io.cpSync(item.backup, item.from, { recursive: true })
    }
  } catch {
    /* 尽力 */
  }
  item.undone = true
}

/**
 * 整链回滚（task_13）：按 manifest 逆序还原每条。
 * link 影子先删再回移；copy 直接删；备份回移后条目状态标记。
 */
export function rollback(input) {
  const { runDir } = input
  const io = { ...IO_DEFAULTS, ...(input.deps ?? {}) }

  let manifest
  try {
    manifest = JSON.parse(io.readFileSync(join(runDir, 'manifest.json'), 'utf8'))
  } catch {
    return { ok: false, reason: 'manifest-missing' }
  }

  const restored = []
  const errors = []
  for (const item of [...(manifest.items ?? [])].reverse()) {
    try {
      for (const shadow of [...(item.shadows ?? [])].reverse()) {
        if (io.existsSync(shadow.path)) removeShadowEntry(shadow.path, io)
      }
      if (item.to !== null && io.existsSync(item.to)) io.rmSync(item.to, { recursive: true, force: true })
      if (item.backup != null && io.existsSync(item.backup)) {
        if (!io.existsSync(item.from)) io.cpSync(item.backup, item.from, { recursive: true })
        restored.push(item.name)
      }
    } catch (error) {
      errors.push({ name: item.name, message: String(error?.message ?? error) })
    }
  }

  io.writeFileSync(join(runDir, 'rolled-back.json'), JSON.stringify({ at: Date.now(), restored, errors }, null, 2), 'utf8')
  return { ok: errors.length === 0, runId: manifest.runId, restored, errors }
}
