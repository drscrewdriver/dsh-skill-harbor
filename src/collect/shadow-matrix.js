/**
 * 影子矩阵（vault 五态）—— skill × agent 的可见性判定，纯函数核。
 *
 * 五态（spec §1.3）：
 * - `direct`   直连：agent 原生读共享 SSOT，技能就在里面（T1 / T2 项目级）
 * - `shadow`   影子：agent 私有目录有入口且 realpath 与 SSOT 一致（link 形态；copy 形态在 rc.2 由指纹确认）
 * - `missing`  缺失：SSOT 有、该 agent 看不到（未分发）
 * - `dangling` 悬空：影子入口还在但目标已删
 * - `occupied` 被占：私有目录有同名条目但并非指向 SSOT——含「独占待收编」与「同名异源」两类，
 *              用 `conflict.foreign` 区分（前者 SSOT 没这条，后者 SSOT 有但 realpath 不同）
 *
 * 与 `shadow.js`（DSH 根间遮蔽）的边界：DSH 内部谁遮谁走 `shadowedBy`，矩阵把它放在
 * **row.dshShadow** 独立字段；cell.state 只描述「外部 agent 看得见吗」，两义不混（task_4）。
 *
 * 比较语义：技能名按 Windows 大小写不敏感（与 shadow.js 同口径）；realpath 比较前
 * 由调用方保证已解析（本模块不碰文件系统，可全 mock 单测）。
 */
import { rankOf } from './ranks.js'

/** 五态常量。 */
export const VAULT_STATE = Object.freeze({
  DIRECT: 'direct',
  SHADOW: 'shadow',
  MISSING: 'missing',
  DANGLING: 'dangling',
  OCCUPIED: 'occupied',
})

/** 状态聚合优先级：多格取最优（direct 压 shadow，shadow 压 missing…）。 */
const STATE_PRIORITY = [
  VAULT_STATE.DIRECT,
  VAULT_STATE.SHADOW,
  VAULT_STATE.DANGLING,
  VAULT_STATE.OCCUPIED,
  VAULT_STATE.MISSING,
]

function nameKey(name) {
  return String(name).trim().toLowerCase()
}

/**
 * 同格内按 (名字, realpath) 去重：同一个名字被两条同目标链接重复登记只算一条；
 * **不同名**指向同一目标（别名，如 ego-skills 双 junction）各自保留——它们是两个行。
 */
export function dedupeByRealpath(entries) {
  const seen = new Set()
  const out = []
  for (const entry of entries) {
    const real = entry.targetReal ?? entry.dirReal ?? 'unresolved'
    const key = `${nameKey(entry.name)}\u0000${real}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(entry)
  }
  return out
}

/**
 * 组装矩阵。
 *
 * @param {object} input
 * @param {Array<{name:string, realpath:string|null}>} [input.ssotEntries]  SSOT（user-agents 根）条目
 * @param {Array<object>} [input.privateCells]  私有目录单元：`{agent,label,tier,scope,linkable,switchKey?,entries:[{name,isLink,targetReal,dirReal,broken?}]}`
 * @param {Array<object>} [input.sharedCells]   共享读取单元：`{agent,label,tier,scope,switchKey?}`（该家原生读 SSOT）
 * @param {Array<object>} [input.observations]  DSH 侧观测（携带 shadowedBy，用于 row.dshShadow）
 * @returns {{ rows: Array<object>, columns: Array<object>, summary: object }}
 */
export function buildVaultMatrix(input = {}) {
  const {
    ssotEntries = [],
    privateCells = [],
    sharedCells = [],
    observations = [],
  } = input

  // SSOT 索引：key -> { name, realpath }
  const ssot = new Map()
  for (const entry of ssotEntries) {
    const key = nameKey(entry.name)
    if (!ssot.has(key)) ssot.set(key, { name: entry.name, realpath: entry.realpath ?? null })
  }

  // DSH 内部遮蔽索引：key -> winner source（来自 shadow.js 的 shadowedBy 判定结果）
  const dshShadow = new Map()
  for (const observation of observations) {
    if (observation.shadowedBy !== undefined && observation.shadowedBy !== null) {
      dshShadow.set(nameKey(observation.name), observation.shadowedBy)
    }
  }

  // 行名集合：SSOT ∪ 各私有单元条目（保留首见原样名）
  const rowNames = new Map()
  for (const entry of ssotEntries) {
    const key = nameKey(entry.name)
    if (!rowNames.has(key)) rowNames.set(key, entry.name)
  }
  for (const cell of privateCells) {
    for (const entry of dedupeByRealpath(cell.entries ?? [])) {
      const key = nameKey(entry.name)
      if (!rowNames.has(key)) rowNames.set(key, entry.name)
    }
  }

  // 列：按出现过的 agent 聚合（splitCells 的家出两列，如 trae:user / trae:project）
  const columns = new Map()
  const registerColumn = (meta) => {
    const colKey = meta.splitCells === true ? `${meta.agent}:${meta.scope}` : meta.agent
    if (!columns.has(colKey)) {
      columns.set(colKey, { key: colKey, agent: meta.agent, label: meta.label, tier: meta.tier, scope: meta.splitCells === true ? meta.scope : 'all', splitCells: meta.splitCells === true })
    }
  }
  for (const cell of privateCells) registerColumn(cell)
  for (const cell of sharedCells) registerColumn(cell)

  const rows = []
  for (const [key, displayName] of [...rowNames.entries()].sort((a, b) => a[1].localeCompare(b[1]))) {
    const ssotEntry = ssot.get(key)
    const cells = []

    // 共享单元 → direct / missing
    for (const shared of sharedCells) {
      const present = ssotEntry !== undefined
      cells.push({
        agent: shared.agent,
        label: shared.label,
        tier: shared.tier,
        scope: shared.scope,
        kind: 'shared',
        splitCells: shared.splitCells === true,
        state: present ? VAULT_STATE.DIRECT : VAULT_STATE.MISSING,
        realpath: present ? ssotEntry.realpath : null,
        rank: rankOf(shared.scope === 'project' ? 'project-agents' : 'user-agents'),
        ...shared.switchKey === undefined ? {} : { switchKey: shared.switchKey },
      })
    }

    // 私有单元 → shadow / dangling / occupied / missing
    for (const cell of privateCells) {
      const hit = dedupeByRealpath(cell.entries ?? [])
        .find(entry => nameKey(entry.name) === key)
      cells.push(judgePrivateCell(cell, hit, ssotEntry))
    }

    const stateByColumn = {}
    for (const cell of cells) {
      const colKey = cell.splitCells === true ? `${cell.agent}:${cell.scope}` : cell.agent
      const column = columns.get(colKey) ?? columns.get(cell.agent)
      if (column === undefined) continue
      const current = stateByColumn[column.key]
      if (current === undefined || betterState(cell.state, current.state)) {
        stateByColumn[column.key] = cell
      }
    }

    const conflictAgents = cells
      .filter(c => c.state === VAULT_STATE.OCCUPIED && c.conflict?.foreign === true)
      .map(c => c.agent)

    rows.push({
      name: displayName,
      ssot: ssotEntry !== undefined,
      ssotReal: ssotEntry?.realpath ?? null,
      cells,
      columnStates: Object.fromEntries(Object.entries(stateByColumn).map(([k, c]) => [k, c.state])),
      conflicts: conflictAgents,
      ...dshShadow.has(key) ? { dshShadow: dshShadow.get(key) } : {},
    })
  }

  return { rows, columns: [...columns.values()], summary: summarize(rows) }
}

function judgePrivateCell(cell, hit, ssotEntry) {
  const base = {
    agent: cell.agent,
    label: cell.label,
    tier: cell.tier,
    scope: cell.scope,
    kind: 'private',
    splitCells: cell.splitCells === true,
    linkable: cell.linkable !== false,
    ...cell.linkable === false ? { copyOnly: true } : {},
    ...cell.switchKey === undefined ? {} : { switchKey: cell.switchKey },
    realpath: null,
    rank: null,
    state: VAULT_STATE.MISSING,
    conflict: null,
  }
  if (hit === undefined) return base

  const realpath = hit.isLink ? hit.targetReal ?? null : hit.dirReal ?? null
  base.realpath = realpath

  if (hit.isLink && (hit.broken === true || hit.targetReal == null)) {
    base.state = VAULT_STATE.DANGLING
    base.form = 'link'
    return base
  }

  if (hit.isLink && ssotEntry !== undefined && ssotEntry.realpath !== null && hit.targetReal === ssotEntry.realpath) {
    base.state = VAULT_STATE.SHADOW
    base.form = 'link'
    return base
  }

  // 非链接实体目录（或指向他处的链接）：SSOT 有同名 = 同名异源被占；没有 = 独占待收编。
  // 两者都是 occupied（对宿主不可见/未收敛），用 conflict.foreign 区分收编策略。
  base.state = VAULT_STATE.OCCUPIED
  base.conflict = {
    by: cell.agent,
    foreign: ssotEntry !== undefined,
    reason: hit.isLink ? 'link-to-other' : (ssotEntry !== undefined ? 'same-name-different-source' : 'private-only'),
    realpath,
  }
  base.adoptable = true
  return base
}

function betterState(a, b) {
  return STATE_PRIORITY.indexOf(a) < STATE_PRIORITY.indexOf(b)
}

/** 按格计数（linked 即影子计数，与 spec 接口 summary 对齐）。 */
export function summarize(rows) {
  const summary = { direct: 0, linked: 0, missing: 0, dangling: 0, conflict: 0, copyOnly: 0 }
  for (const row of rows) {
    for (const cell of row.cells) {
      if (cell.state === VAULT_STATE.DIRECT) summary.direct += 1
      else if (cell.state === VAULT_STATE.SHADOW) summary.linked += 1
      else if (cell.state === VAULT_STATE.MISSING) summary.missing += 1
      else if (cell.state === VAULT_STATE.DANGLING) summary.dangling += 1
      else if (cell.state === VAULT_STATE.OCCUPIED) summary.conflict += 1
      if (cell.copyOnly === true && cell.state !== VAULT_STATE.MISSING) summary.copyOnly += 1
    }
  }
  return summary
}
