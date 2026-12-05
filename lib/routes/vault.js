/**
 * /vault/* 路由（rc.0：只读矩阵）。
 *
 * 装配链：snapshot（DSH 六根观测） + resolveAgentDirs（外部目录，存在才扫）
 * → scanEntries（私有格条目） → buildVaultMatrix（纯函数五态判定）。
 * IO 全部走 deps 注入点，单测免真盘。
 */
import { readdirSync, realpathSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

import { resolveAgentDirs, resolveHome } from '../collect/agents.js'
import { buildVaultMatrix } from '../collect/shadow-matrix.js'
import { sendJson } from './guard.js'

/** 扫一个外部目录的技能条目（不递归；隐藏项跳过，与 observe.scanRoot 同口径）。 */
export function scanExternalEntries(dir, deps = {}) {
  const readdir = deps.readdirSync ?? readdirSync
  const real = deps.realpathSync ?? realpathSync
  let entries
  try {
    entries = readdir(dir, { withFileTypes: true })
  } catch {
    return []
  }
  const out = []
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const entryPath = join(dir, entry.name)
    // Node 对 Windows junction 的 isSymbolicLink() 返回 true（实机取证，勿再踩）
    const isLink = typeof entry.isSymbolicLink === 'function' && entry.isSymbolicLink()
    let targetReal = null
    let broken = false
    if (isLink) {
      try {
        targetReal = real.native ? real.native(entryPath) : real(entryPath)
      } catch {
        broken = true
      }
    }
    out.push({
      name: entry.name,
      isLink,
      targetReal,
      broken,
      dirReal: isLink ? null : safeReal(real, entryPath),
    })
  }
  return out
}

function safeReal(real, path) {
  try {
    return (real.native ? real.native(path) : real(path))
  } catch {
    return path
  }
}

/** SSOT 根条目 → {name, realpath}（链接条目取链接目标，实体目录取自身；无解析结果给 null）。 */
export function toSsotEntries(hits) {
  return hits.map(hit => ({
    name: hit.name,
    realpath: hit.isLink ? hit.targetReal ?? null : hit.dirReal ?? null,
  }))
}

/**
 * 组装 /vault/matrix 响应体。
 * @param {object} input
 * @param {object} input.config      插件配置（agentsHome 推导 home）
 * @param {object} input.snapshot    buildSnapshot 结果（roots + observations）
 * @param {object} [input.deps]      注入点：{readdirSync, realpathSync, resolveAgentDirs}
 */
export function assembleVaultMatrix({ config, snapshot, deps = {} }) {
  const agentsHome = config.agentsHome ?? dirname(join(resolveHome() ?? '', '.agents'))
  const home = config.home ?? dirname(agentsHome)
  const projectRoot = snapshot.roots.find(r => r.source === 'project-dsh')?.projectRoot ?? null

  const cells = (deps.resolveAgentDirs ?? resolveAgentDirs)({ home, projectRoot })

  // SSOT 条目：直接复用 DSH 扫描的 user-agents 根观测（不二次扫盘）。
  // 行名用观测的 name（frontmatter 优先，与 DSH 可见名同口径）。
  const ssotHits = snapshot.observations.filter(o => o.source === 'user-agents').map(o => ({
    name: o.name,
    isLink: o.fileState === 'linked',
    targetReal: o.linkTarget ?? null,
    dirReal: o.fileState === 'linked' ? null : safeReal(deps.realpathSync ?? realpathSync, dirnameOrSelf(o.path)),
  }))
  const ssotEntries = toSsotEntries(ssotHits)

  const privateCells = []
  const sharedCells = []
  const seenShared = new Set()
  for (const cell of cells) {
    if (cell.kind === 'shared') {
      // 共享格路径全部相同（SSOT），按 agent+scope 去重即可
      const key = `${cell.agent}:${cell.scope}`
      if (seenShared.has(key)) continue
      seenShared.add(key)
      sharedCells.push(cell)
      continue
    }
    privateCells.push({ ...cell, entries: scanExternalEntries(cell.path, deps) })
  }

  const matrix = buildVaultMatrix({
    ssotEntries,
    sharedCells,
    privateCells,
    observations: snapshot.observations,
  })

  return {
    takenAt: snapshot.takenAt,
    ssotPath: join(agentsHome, 'skills'),
    columns: matrix.columns,
    rows: matrix.rows,
    summary: matrix.summary,
  }
}

/** observation.path 是 SKILL.md（目录包）或 <name>.md（平铺）；取技能目录名。 */
function dirnameOrSelf(path) {
  if (typeof path !== 'string') return ''
  return basename(path).toLowerCase() === 'skill.md' ? dirname(path) : path
}

/**
 * 生成 vault 路由处理函数（与 drop.js 同factory 形态，方便 register 复用快照缓存）。
 * @param {{ snapshot: () => Promise<object>, config: object, logger?: object }} env
 * @param {object} [deps] 测试注入点
 */
export function createVaultHandlers(env, deps = {}) {
  const { snapshot, config } = env

  return {
    async matrix(req, res) {
      const snap = await snapshot()
      sendJson(res, 200, assembleVaultMatrix({ config, snapshot: snap, deps }))
    },
  }
}
