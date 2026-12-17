/**
 * 诊断条（0.9.66 切片）。
 *
 * 页面顶部三枚状态：网关 / 监听器 / 预算。以前这些只能靠「设置卡没出现就重装」猜，
 * 现在一条状态 + 一份过期标记。三条契约：
 *
 * 1. **不知道就说不知道**：宿主没给 / 给了看不懂的字段，一律 `unknown`（显示「状态未知」），
 *    绝不因为「没报错」就画成绿色 —— 假绿比不显示更害人。
 * 2. **过期是状态的一部分**：`takenAt` 超过 TTL 的读数照旧显示，但必须带「数据过期（N 分钟前）」，
 *    否则用户会把十分钟前的快照当成现在。
 * 3. **纯函数出模型，DOM 只负责画**：`statusTiles` 可在 node 里断言，`renderStatusBar` 只读模型。
 */
import { injectSkinStatusStyles, severityTone } from './visual/skin-status.js'
import { injectMotionStyles } from './visual/motion.js'
import { injectDarkParityStyles } from './visual/dark-parity.js'

export const STATUS_STYLE_ID = 'dsh-skill-harbor-status'

export const STATUS_CLASS = {
  bar: 'dshh-status-bar',
  tile: 'dshh-status-tile',
  label: 'dshh-status-label',
  value: 'dshh-status-value',
  detail: 'dshh-status-detail',
  stale: 'dshh-status-stale',
}

/** 三枚状态，顺序即渲染顺序。 */
export const STATUS_KINDS = ['gateway', 'listener', 'budget']

/** 四值：ok / warn / error / unknown；unknown 是默认值。 */
export const STATUS_STATES = ['ok', 'warn', 'error', 'unknown']

/** 读数超过这个年龄就算过期（默认 60 秒）。 */
export const DEFAULT_STALE_MS = 60_000

const OK_WORDS = ['ok', 'up', 'ready', 'listening', 'online', 'healthy']
const WARN_WORDS = ['warn', 'degraded', 'slow', 'partial']
const BAD_WORDS = ['error', 'err', 'down', 'offline', 'failed', 'fail', 'closed', 'unreachable']

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function wordState(value) {
  const word = text(value).toLowerCase()
  if (word === '') return 'unknown'
  if (OK_WORDS.includes(word)) return 'ok'
  if (WARN_WORDS.includes(word)) return 'warn'
  if (BAD_WORDS.includes(word)) return 'error'
  return 'unknown'
}

/**
 * 把一个「看着像状态」的输入归到四值上：布尔认 ok/error，字符串认词表里的词，
 * 其余（含缺键、空对象、数字、数组）一律 unknown。
 * @param {unknown} value
 * @returns {'ok'|'warn'|'error'|'unknown'}
 */
export function stateOf(value) {
  if (value === true) return 'ok'
  if (value === false) return 'error'
  if (typeof value === 'string') return wordState(value)
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    const record = value
    if (typeof record.ok === 'boolean') return record.ok ? 'ok' : 'error'
    if (record.state !== undefined) return wordState(record.state)
    if (record.status !== undefined) return wordState(record.status)
    if (record.error !== undefined && record.error !== null && record.error !== '') return 'error'
  }
  return 'unknown'
}

/** 读数年龄（毫秒），时间戳看不懂时给 null。 */
export function ageOf(takenAt, now) {
  if (typeof takenAt !== 'number' || !Number.isFinite(takenAt) || takenAt <= 0) return null
  const clock = typeof now === 'number' && Number.isFinite(now) ? now : Date.now()
  return Math.max(0, clock - takenAt)
}

/** 过期判定：年龄超过 TTL 才算过期；没有时间戳的读数按过期处理（宁严不松）。 */
export function staleOf(takenAt, now, ttlMs = DEFAULT_STALE_MS) {
  const ageMs = ageOf(takenAt, now)
  if (ageMs === null) return { stale: true, ageMs: null }
  const ttl = typeof ttlMs === 'number' && Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : DEFAULT_STALE_MS
  return { stale: ageMs > ttl, ageMs }
}

function ageWords(ageMs) {
  if (ageMs === null) return '从未取到读数'
  if (ageMs < 60_000) return '刚刚'
  if (ageMs < 3_600_000) return `${Math.round(ageMs / 60_000)} 分钟前`
  if (ageMs < 86_400_000) return `${Math.round(ageMs / 3_600_000)} 小时前`
  return `${Math.round(ageMs / 86_400_000)} 天前`
}

const STATE_WORD = { ok: '正常', warn: '注意', error: '异常', unknown: '状态未知' }
const KIND_WORD = { gateway: '网关', listener: '监听器', budget: '预算' }

/**
 * 三枚状态的显示模型。入参就是宿主各条路由的原样回包（可以缺、可以是 null）。
 * @param {{ gateway?: unknown, listener?: unknown, budget?: object, takenAt?: number }} input
 * @param {{ now?: number, ttlMs?: number }} [options]
 */
export function statusTiles(input, options = {}) {
  const source = input !== null && typeof input === 'object' ? input : {}
  const budget = source.budget !== null && typeof source.budget === 'object' ? source.budget : null
  const overLimit = budget !== null && Array.isArray(budget.overLimit) ? budget.overLimit : []
  const budgetState = budget === null ? 'unknown' : overLimit.length > 0 ? 'warn' : 'ok'
  const budgetValue = budget === null
    ? STATE_WORD.unknown
    : overLimit.length > 0
      ? `${overLimit.length} 条超限`
      : `${budget.announcedCount ?? 0}/${budget.count ?? 0} 条被通告`
  const listener = source.listener
  const listenerPort = listener !== null && typeof listener === 'object' && listener.port !== undefined ? String(listener.port) : ''
  const tiles = [
    { kind: 'gateway', label: KIND_WORD.gateway, state: stateOf(source.gateway), value: '' },
    { kind: 'listener', label: KIND_WORD.listener, state: stateOf(listener), value: listenerPort },
    { kind: 'budget', label: KIND_WORD.budget, state: budgetState, value: budgetValue },
  ]
  const takenAt = source.takenAt !== undefined ? source.takenAt : (budget !== null ? budget.takenAt : undefined)
  const stale = staleOf(takenAt, options.now, options.ttlMs)
  return tiles.map(tile => ({
    ...tile,
    stateWord: STATE_WORD[tile.state] ?? STATE_WORD.unknown,
    stale: stale.stale,
    staleWord: stale.stale ? `数据过期（${ageWords(stale.ageMs)}）` : '',
  }))
}

/** 一条状态是不是需要人看（error/warn）；未知不算需要处理，但要显示。 */
export function attentionTiles(tiles) {
  const list = Array.isArray(tiles) ? tiles : []
  return list.filter(tile => tile !== null && typeof tile === 'object' && (tile.state === 'error' || tile.state === 'warn'))
}

/**
 * 极薄 DOM：只读模型，不读全局 document，不写样式（样式由 theme.js 的令牌承担）。
 * @param {Document|object} doc
 * @param {Array<object>} tiles
 */
export function renderStatusBar(doc, tiles) {
  if (doc === undefined || doc === null || typeof doc.createElement !== 'function') return null
  injectSkinStatusStyles(doc)
  injectMotionStyles(doc)
  injectDarkParityStyles(doc)
  const bar = doc.createElement('div')
  bar.className = STATUS_CLASS.bar
  bar.setAttribute('role', 'status')
  for (const tile of Array.isArray(tiles) ? tiles : []) {
    if (tile === null || typeof tile !== 'object') continue
    const cell = doc.createElement('div')
    cell.className = STATUS_CLASS.tile
    cell.setAttribute('data-kind', String(tile.kind ?? ''))
    cell.setAttribute('data-state', String(tile.state ?? 'unknown'))
    cell.setAttribute('data-tone', severityTone(String(tile.state ?? 'unknown')))
    const label = doc.createElement('span')
    label.className = STATUS_CLASS.label
    label.textContent = String(tile.label ?? '')
    const value = doc.createElement('span')
    value.className = STATUS_CLASS.value
    value.textContent = String(tile.value === undefined || tile.value === '' ? tile.stateWord ?? STATE_WORD.unknown : tile.value)
    cell.appendChild(label)
    cell.appendChild(value)
    // 未知状态不挂过期标：既没有读数，「过期」就没有意义，只会多一行噪音。
    if (tile.stale === true && tile.state !== 'unknown') {
      const stale = doc.createElement('span')
      stale.className = STATUS_CLASS.stale
      stale.textContent = String(tile.staleWord ?? '数据过期')
      cell.appendChild(stale)
    }
    bar.appendChild(cell)
  }
  return bar
}
