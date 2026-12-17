/*!
 * 统筹矩阵视图（0.9.68 切片）。
 *
 * `/vault/matrix` 的表格此前只能靠「装一遍看看在哪」判断，矩阵为空、格子未知、
 * 收编向导退不回去这三种边界都没有可断言的地方。这一片只做视图契约：
 *
 * 1. **空矩阵是空矩阵**：`matrixModel` 给出 `empty` 与一句说明，空数组不自绘空白表头。
 * 2. **未知格子不装成有**：格子的状态四值化，认不出的状态一律 `unknown`。
 * 3. **向导步骤是纯函数**：`wizardNext/wizardBack` 夹在 [0, len-1]，回退永不越界。
 *
 * 数据仍走 `vault.js`（`createVaultSection`），本模块不发起请求。
 */
import { injectSkinVaultStyles, matrixCoord } from './visual/skin-vault.js'

export const VAULT_VIEW_CLASS = {
  matrix: 'dshh-vlt-matrix',
  head: 'dshh-vlt-head',
  sticky: 'dshh-vlt-sticky',
  row: 'dshh-vlt-row',
  name: 'dshh-vlt-name',
  cell: 'dshh-vlt-cell',
  ssot: 'dshh-vlt-ssot',
  empty: 'dshh-vlt-empty',
  wizard: 'dshh-vlt-wizard',
  step: 'dshh-vlt-step',
  stepActive: 'dshh-vlt-step-active',
  stepDone: 'dshh-vlt-step-done',
}

export const CELL_STATES = ['present', 'missing', 'unknown']

const OK_WORDS = ['present', 'ok', 'linked', 'installed', 'same']
const MISS_WORDS = ['missing', 'absent', 'none']

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function cellState(cell) {
  if (cell === null || cell === undefined) return 'unknown'
  const word = text(cell.state ?? cell.status ?? cell.presence).toLowerCase()
  if (OK_WORDS.includes(word)) return 'present'
  if (MISS_WORDS.includes(word)) return 'missing'
  if (cell.present === true || cell.realpath != null) return 'present'
  if (cell.present === false) return 'missing'
  return 'unknown'
}

function cellTone(state) {
  if (state === 'present') return 'ok'
  if (state === 'missing') return 'plain'
  return 'unknown'
}

/**
 * 矩阵模型：列来自 `columns`（agent 维度），行来自 `rows`（技能维度）。
 * 行内格子按列 key 对齐；缺格补 `unknown`，绝不当成「没有」。
 */
export function matrixModel(payload = {}) {
  const rawColumns = Array.isArray(payload.columns) ? payload.columns : []
  const rawRows = Array.isArray(payload.rows) ? payload.rows : []
  const columns = rawColumns.map(column => ({
    key: text(column.key) || text(column.agent),
    label: text(column.label) || text(column.agent) || text(column.key),
    tier: text(column.tier),
  }))
  const rows = rawRows.map(row => {
    const byAgent = new Map()
    for (const cell of Array.isArray(row.cells) ? row.cells : []) {
      const key = text(cell.agent) || text(cell.column)
      if (key !== '') byAgent.set(key, cell)
    }
    return {
      name: text(row.name),
      ssot: row.ssot === true,
      cells: columns.map(column => {
        const state = cellState(byAgent.get(column.key))
        return { agent: column.key, state, tone: cellTone(state) }
      }),
    }
  })
  const empty = rows.length === 0 || columns.length === 0
  return {
    columns,
    rows,
    empty,
    emptyText: empty ? '统筹矩阵为空' : '',
    summary: payload.summary ?? {},
  }
}

/** 收编向导的三步；标签由调用方按语言给出，缺省中文。 */
export function wizardSteps(labels = []) {
  const fallback = ['选择技能', '核对落点', '执行收编']
  return fallback.map((label, i) => ({ key: ['choose', 'preview', 'apply'][i], label: text(labels[i]) || label }))
}

/** 向导状态：index 夹在 [0, len-1]，首步不能退、末步不能进。 */
export function wizardState(index, steps = wizardSteps()) {
  const total = steps.length
  const last = total - 1
  const raw = typeof index === 'number' && Number.isFinite(index) ? Math.trunc(index) : 0
  const clamped = Math.min(last, Math.max(0, raw))
  return {
    index: clamped,
    total,
    step: steps[clamped],
    canBack: clamped > 0,
    canNext: clamped < last,
    done: clamped === last,
  }
}

export function wizardNext(state) {
  return wizardState(state.index + 1, stepsOf(state))
}

export function wizardBack(state) {
  return wizardState(state.index - 1, stepsOf(state))
}

function stepsOf(state) {
  const total = typeof state?.total === 'number' && state.total > 0 ? state.total : 3
  return wizardSteps().slice(0, total).concat(wizardSteps().slice(total))
}

function mk(doc, tag, props = {}, ...children) {
  const el = doc.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue
    if (key === 'className') el.className = String(value)
    else if (key === 'text') el.textContent = String(value)
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener?.(key.slice(2).toLowerCase(), value)
    else el.setAttribute?.(key, String(value))
  }
  for (const child of children.flat(Infinity)) if (child) el.appendChild(child)
  return el
}

/** 矩阵 DOM：首列 sticky，格子带 data-state。空态一句话。 */
export function renderVaultMatrix(doc, model, handlers = {}) {
  injectSkinVaultStyles(doc)
  if (!model || model.empty === true) {
    return mk(doc, 'div', { className: VAULT_VIEW_CLASS.empty, 'data-state': 'empty', text: text(model?.emptyText) || '统筹矩阵为空' })
  }
  const table = mk(doc, 'table', { className: VAULT_VIEW_CLASS.matrix })
  const head = mk(doc, 'tr', { className: VAULT_VIEW_CLASS.head },
    mk(doc, 'th', { className: `${VAULT_VIEW_CLASS.sticky} ${VAULT_VIEW_CLASS.name}`, scope: 'col', text: '技能' }),
    model.columns.map(column => mk(doc, 'th', { scope: 'col', 'data-agent': column.key, text: column.label })),
  )
  table.appendChild(mk(doc, 'thead', {}, head))
  const body = mk(doc, 'tbody', {})
  let rowIndex = 0
  for (const row of model.rows) {
    body.appendChild(mk(doc, 'tr', { className: VAULT_VIEW_CLASS.row, 'data-name': row.name },
      mk(doc, 'th', { className: `${VAULT_VIEW_CLASS.sticky} ${VAULT_VIEW_CLASS.name}`, scope: 'row', text: row.name }),
      row.cells.map((cell, colIndex) => {
        const coord = matrixCoord(rowIndex * model.columns.length + colIndex, model.columns.length)
        return mk(doc, 'td', {
          className: `${VAULT_VIEW_CLASS.cell} dshh-state dshh-state-${cell.tone}`,
          'data-agent': cell.agent,
          'data-state': cell.state,
          'data-row': String(coord.row),
          'data-col': String(coord.col),
          'data-coord': `${coord.row}:${coord.col}`,
          title: `${row.name} · ${cell.agent} · ${cell.state}`,
          text: cell.state,
        })
      }),
    ))
    rowIndex += 1
  }
  table.appendChild(body)
  if (typeof handlers.onPick === 'function') {
    table.addEventListener('click', event => {
      const target = event?.target
      if (target?.attributes?.['data-name']) handlers.onPick(target.attributes['data-name'])
    })
  }
  return table
}

/** 向导 DOM：步骤条 + 上一步/下一步；末步给「执行」。 */
export function renderWizard(doc, state, handlers = {}) {
  const box = mk(doc, 'div', { className: VAULT_VIEW_CLASS.wizard, 'data-step': state.step?.key ?? '', 'data-index': String(state.index) })
  const steps = wizardSteps()
  const rail = mk(doc, 'ol', {})
  for (let i = 0; i < state.total; i += 1) {
    const label = steps[i]?.label ?? String(i + 1)
    const done = i < state.index
    const active = i === state.index
    rail.appendChild(mk(doc, 'li', {
      className: [VAULT_VIEW_CLASS.step, done ? VAULT_VIEW_CLASS.stepDone : '', active ? VAULT_VIEW_CLASS.stepActive : ''].filter(Boolean).join(' '),
      'data-active': active ? 'true' : 'false',
      text: label,
    }))
  }
  box.appendChild(rail)
  const actions = mk(doc, 'div', {})
  actions.appendChild(mk(doc, 'button', { className: 'dshh-btn', text: '上一步', disabled: state.canBack ? undefined : 'disabled', onClick: () => { handlers.back?.() } }))
  actions.appendChild(mk(doc, 'button', {
    className: 'dshh-btn dshh-btn-primary',
    text: state.done ? '执行' : '下一步',
    disabled: state.canNext || state.done ? undefined : 'disabled',
    onClick: () => { (state.done ? handlers.apply : handlers.next)?.() },
  }))
  box.appendChild(actions)
  return box
}
