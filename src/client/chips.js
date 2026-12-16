/**
 * 分类/状态胶囊组（0.9.72 切片）。
 *
 * 面板原先只有三个硬编码按钮（「全部 / 已装 / 可更新」），而审计的真实维度会变：
 * `fileState` 有 editable/linked/virtual，`source` 有 project/user/custom/ssot。
 * 写死按钮就等于把「以后新增一态」变成改代码。这里改成**由数据算出来的胶囊组**：
 *
 * - 计数来自当前行集，选中某个胶囊后计数**不缩水**（否则用户看不到「切回去有多少」）；
 * - 「全部」永远独立定位在滚动区**外面**：横向滚到最后一个分类时，它不该被滚走；
 * - 无分类时整行不渲染（返回 null），而不是留一条空壳占位；
 * - `aria-pressed` 跟着选中态走，键盘左右键在同一行内切换并首尾相接。
 *
 * 纯逻辑 + 极薄 DOM：不读全局 document，测试传 doc（editable 环境下没有 window）。
 */

export const CHIP_ALL = 'all'

/** 滚动区样式：横向溢出 + 吸附；这一串是为 `@supports` 之外的老宿主也能滚动。 */
export const CHIP_STYLE = [
  'display:flex;gap:6px;align-items:center;min-width:0;',
  'overflow-x:auto;overflow-y:hidden;scroll-snap-type:x proximity;',
  'scrollbar-width:none;-ms-overflow-style:none;padding-bottom:2px;',
].join('')

function text(value) {
  return typeof value === 'string' ? value : ''
}

function labelOf(row, key) {
  const raw = row?.[key]
  return typeof raw === 'string' && raw !== '' ? raw : ''
}

/**
 * 由行集算出分类与计数。空值不产生分类（缺键行不会被算成「未知」一档）。
 * 顺序：计数降序，同计数按字典序，保证同一批数据每次渲染顺序一致。
 * @param {Array<object>} rows
 * @param {string} [key] 维度字段名，默认 fileState
 * @returns {Array<{ value: string, count: number }>}
 */
export function chipGroups(rows, key = 'fileState') {
  const list = Array.isArray(rows) ? rows : []
  const counts = new Map()
  for (const row of list) {
    if (row === null || row === undefined || typeof row !== 'object') continue
    const value = labelOf(row, key)
    if (value === '') continue
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => (b.count - a.count) || a.value.localeCompare(b.value))
}

/**
 * 选中态归一：`all` 合法；指向已消失的分类时回落 `all`（不把用户卡在空列表上）。
 * @param {Array<{ value: string }>} groups
 * @param {string} [selected]
 * @returns {string}
 */
export function normalizeSelection(groups, selected) {
  const want = text(selected)
  if (want === '' || want === CHIP_ALL) return CHIP_ALL
  return (Array.isArray(groups) ? groups : []).some((group) => group?.value === want) ? want : CHIP_ALL
}

/** `aria-pressed` 只有 true/false 两值，跟着选中态走。 */
export function chipAriaPressed(selected, value) {
  return normalizeSelection([{ value: text(value) }], selected) === text(value) ? 'true' : 'false'
}

/**
 * 键盘左右切换：顺序为「全部 → 各分类 → 全部」，首尾相接。
 * 未知的当前值从 `all` 起算，保证第一次按键一定有落点。
 * @param {Array<{ value: string }>} groups
 * @param {string} selected
 * @param {number} step -1 左 / +1 右
 * @returns {string}
 */
export function nextChip(groups, selected, step) {
  const values = [CHIP_ALL, ...(Array.isArray(groups) ? groups : []).map((group) => text(group?.value)).filter((v) => v !== '')]
  const at = values.indexOf(normalizeSelection(groups, selected))
  const dir = step < 0 ? -1 : 1
  const next = (at + dir + values.length) % values.length
  return values[next]
}

/**
 * 渲染胶囊组。「全部」独立在 rail 外的固定容器里，其余在可横向吸附的 rail 内。
 * @param {object} doc 最小 document 影子（createElement）
 * @param {{ rows?: Array<object>, key?: string, selected?: string, allLabel?: string,
 *   labelOf?: (value: string) => string, onSelect?: (value: string) => void }} [options]
 * @returns {null | { node: object, rail: object, pinned: object, selected: () => string,
 *   select: (value: string) => string, groups: () => Array<{ value: string, count: number }> }}
 *   无分类时返回 null（整行不渲染）
 */
export function renderChips(doc, options = {}) {
  const groups = chipGroups(options.rows, options.key)
  if (groups.length === 0) return null
  if (doc === undefined || doc === null || typeof doc.createElement !== 'function') {
    throw new Error('renderChips: no document (pass a doc in a non-browser environment)')
  }
  const allLabel = text(options.allLabel) !== '' ? options.allLabel : '全部'
  const labelOfValue = typeof options.labelOf === 'function' ? options.labelOf : (value) => value
  let current = normalizeSelection(groups, options.selected)

  const node = doc.createElement('div')
  node.className = 'dshh-chips'
  const pinned = doc.createElement('div')
  pinned.className = 'dshh-chips-pinned'
  const rail = doc.createElement('div')
  rail.className = 'dshh-chips-rail'
  rail.setAttribute('style', CHIP_STYLE)

  const buttons = new Map()

  function makeChip(value, label, count) {
    const button = doc.createElement('button')
    button.className = 'dshh-chip'
    button.setAttribute('type', 'button')
    button.setAttribute('data-chip', value)
    button.textContent = count === undefined ? label : `${label} ${count}`
    button.addEventListener('click', () => {
      select(value)
    })
    button.addEventListener('keydown', (event) => {
      const key = text(event?.key)
      if (key !== 'ArrowLeft' && key !== 'ArrowRight') return
      const step = key === 'ArrowLeft' ? -1 : 1
      const next = nextChip(groups, current, step)
      if (typeof event?.preventDefault === 'function') event.preventDefault()
      select(next)
      buttons.get(next)?.focus?.()
    })
    buttons.set(value, button)
    return button
  }

  function paint() {
    for (const [value, button] of buttons) {
      const pressed = value === current
      button.setAttribute('aria-pressed', pressed ? 'true' : 'false')
      button.className = pressed ? 'dshh-chip dshh-chip-active' : 'dshh-chip'
    }
    node.setAttribute('data-selected', current)
  }

  function select(value) {
    const next = normalizeSelection(groups, value)
    const changed = next !== current
    current = next
    paint()
    if (changed && typeof options.onSelect === 'function') options.onSelect(current)
    return current
  }

  pinned.append(makeChip(CHIP_ALL, allLabel, groups.reduce((sum, group) => sum + group.count, 0)))
  for (const group of groups) rail.append(makeChip(group.value, labelOfValue(group.value), group.count))
  node.append(pinned)
  node.append(rail)
  paint()

  return {
    node,
    rail,
    pinned,
    selected: () => current,
    select,
    groups: () => groups.map((group) => ({ ...group })),
  }
}
