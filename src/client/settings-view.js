/*!
 * 页内设置视图（0.9.69 切片）。
 *
 * 以前「预算上限 / 播报开关 / 入口显隐」只能去宿主的设置卡里找，而设置卡是否
 * 真的派发（configForms 认没认到这个 entry）只能靠「设置里没出现就重装」猜。
 * 这一片只做三件事，全部可在 node 里断言：
 *
 * 1. **默认值与 `src/config.js` 同源**：`settingsModel({}).values` 与
 *    `normalizeConfig({})` 的同名键逐一相等 —— 写死一份默认值就会随宿主配置漂移。
 * 2. **判值 fail-closed**：数字越界夹到 schema 的 [1, 1000000]，布尔只认
 *    true/false/`on`/`off`/`true`/`false`，其余（含 `1`、`'yes'`、`'null'`）
 *    一律回默认值，绝不把「看不懂」猜成「开着」。
 * 3. **写仍只有一个写者**：本模块只产出 `diffPatch`（没有变化就是 `null`），
 *    真正落盘的是宿主设置卡（唯一写者）。标了「重挂后生效」的字段
 *    （`managementOnly`）不提供热开关 —— 改了没反应的假面比没有开关更糟。
 *
 * 入口显隐在这里是**读数**不是开关：`entryPresence` 从 `/diag` 账本里读出
 * 三个入口（tools 配置区 / 设置侧栏节 / 侧栏席位）到底注册成功没有，
 * 没账本就老实说 `unknown`。
 *
 * 数据形状与 `normalizeConfig` 的输出一致；接页面装配（0.9.71）时才把
 * `/diag` 与配置读数接进视图，本模块不发起任何请求。
 */

/** 字段表：`volatile` 与宿主 Config schema 一一对应（见 src/index.js）。 */
export const SETTINGS_FIELDS = [
  {
    key: 'budgetLimit',
    kind: 'number',
    min: 1,
    max: 1_000_000,
    volatile: true,
    needsRemount: false,
    label: '单技能公告字符上限',
  },
  {
    key: 'announceToSystemPrompt',
    kind: 'boolean',
    volatile: true,
    needsRemount: false,
    label: '把技能公告写进 systemPrompt',
  },
  {
    key: 'managementOnly',
    kind: 'boolean',
    volatile: true,
    needsRemount: false,
    label: '只保留只读路由（不改 provider 与工具）',
  },
  {
    // customSkillDirs 在宿主 schema 里**不**标 volatile：改了要重挂 provider 与路由。
    // 这里照实渲染成只读 + 重挂徽标，不做一个改了没反应的开关。
    key: 'customSkillDirs',
    kind: 'list',
    volatile: false,
    needsRemount: true,
    label: '自定义技能目录（逗号分隔）',
  },
]

export const SETTINGS_CLASS = {
  root: 'dshh-stg-root',
  row: 'dshh-stg-row',
  label: 'dshh-stg-label',
  value: 'dshh-stg-value',
  badge: 'dshh-stg-badge',
  hint: 'dshh-stg-hint',
  entry: 'dshh-stg-entry',
  entryRow: 'dshh-stg-entry-row',
  stateOn: 'dshh-stg-on',
  stateOff: 'dshh-stg-off',
  stateUnknown: 'dshh-stg-unknown',
}

const TRUE_WORDS = ['true', 'on']
const FALSE_WORDS = ['false', 'off']

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

/** 布尔判值：认不出来就是 undefined（调用方回默认值，不猜）。 */
export function readBoolean(raw) {
  if (typeof raw === 'boolean') return raw
  const word = text(raw).toLowerCase()
  if (TRUE_WORDS.includes(word)) return true
  if (FALSE_WORDS.includes(word)) return false
  return undefined
}

/** 数字判值：非有限数/非正数/越界都夹回 schema 区间，不抛。 */
export function readNumber(raw, field = {}) {
  const min = typeof field.min === 'number' ? field.min : 1
  const max = typeof field.max === 'number' ? field.max : 1_000_000
  // 缺席 / 空串不是「0」也不是「下限」—— 是「没给」，调用方回默认值。
  if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) return undefined
  const value = typeof raw === 'number' ? raw : Number(text(raw))
  if (!Number.isFinite(value)) return undefined
  if (value < min) return min
  if (value > max) return max
  return Math.trunc(value)
}

function fieldOf(key) {
  return SETTINGS_FIELDS.find(field => field.key === key)
}

function judge(key, raw) {
  const field = fieldOf(key)
  if (field === undefined) return undefined
  if (field.kind === 'boolean') return readBoolean(raw)
  if (field.kind === 'list') return readList(raw)
  return readNumber(raw, field)
}

/** 列表判值：数组取其中的非空字符串；字符串按逗号切；其余一律 undefined。 */
export function readList(raw) {
  if (Array.isArray(raw)) {
    return raw.filter(item => typeof item === 'string' && item.trim() !== '').map(item => item.trim())
  }
  if (typeof raw !== 'string') return undefined
  const parts = raw.split(',').map(part => part.trim()).filter(part => part !== '')
  return parts.length === 0 ? undefined : parts
}

/** 同值判定：数组按内容比（引用比较会让没变化的列表每次都算「变了」）。 */
function sameValue(left, right) {
  if (Array.isArray(left) || Array.isArray(right)) {
    return JSON.stringify(left ?? []) === JSON.stringify(right ?? [])
  }
  return left === right
}

/**
 * 从一份配置读数出模型。`defaults` 由调用方注入（宿主 `normalizeConfig({})`），
 * 注入缺席时才用本模块的兜底表 —— 注入是主路径，兜底只保证不抛。
 */
export const FALLBACK_DEFAULTS = {
  budgetLimit: 4000,
  announceToSystemPrompt: false,
  managementOnly: false,
  customSkillDirs: [],
}

export function settingsModel(raw, options = {}) {
  const input = raw ?? {}
  const defaults = { ...FALLBACK_DEFAULTS, ...(options.defaults ?? {}) }
  const values = {}
  const changed = {}
  const invalid = []
  for (const field of SETTINGS_FIELDS) {
    const fallback = defaults[field.key]
    const judged = judge(field.key, input[field.key])
    if (judged === undefined) {
      values[field.key] = fallback
      // 只有「给了值但读不懂」才算无效；缺席是正常路径（回默认值）。
      if (input[field.key] !== undefined && input[field.key] !== null) invalid.push(field.key)
      continue
    }
    values[field.key] = judged
    if (!sameValue(judged, fallback)) changed[field.key] = judged
  }
  return { values, defaults, changed, invalid, fields: SETTINGS_FIELDS }
}

/** 只回变化的键；没有变化就是 null（不是空对象 —— 空对象会让写者误发一次写）。 */
export function diffPatch(before, after) {
  const left = settingsModel(before).values
  const right = settingsModel(after).values
  const patch = {}
  for (const field of SETTINGS_FIELDS) {
    if (!sameValue(left[field.key], right[field.key])) patch[field.key] = right[field.key]
  }
  return Object.keys(patch).length === 0 ? null : patch
}

/** 入口显隐：从 /diag 账本读三个入口的注册结果；没账本就说 unknown。 */
export const ENTRY_KINDS = ['configArea', 'settingsSection', 'sidebarSeat']

const ENTRY_EVENTS = {
  'register:done': 'configArea',
  'settings-section:registered': 'settingsSection',
  'seat:installed': 'sidebarSeat',
}

export function entryPresence(ledger) {
  const rows = Array.isArray(ledger) ? ledger : []
  if (rows.length === 0) {
    return { known: false, entries: ENTRY_KINDS.map(kind => ({ kind, state: 'unknown' })) }
  }
  const seen = new Map()
  for (const row of rows) {
    const key = ENTRY_EVENTS[text(row?.event)]
    if (key === undefined) continue
    seen.set(key, 'registered')
  }
  return {
    known: true,
    entries: ENTRY_KINDS.map(kind => ({ kind, state: seen.get(kind) ?? 'missing' })),
  }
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

const ENTRY_LABELS = {
  configArea: '插件配置区',
  settingsSection: '设置侧栏节',
  sidebarSeat: '侧栏席位',
}

const STATE_CLASS = {
  registered: SETTINGS_CLASS.stateOn,
  missing: SETTINGS_CLASS.stateOff,
  unknown: SETTINGS_CLASS.stateUnknown,
}

/** 视图 DOM：字段行（开关/数字 + 重挂徽标）+ 入口读数三行。 */
export function renderSettingsView(doc, model, presence, handlers = {}) {
  const root = mk(doc, 'div', { className: SETTINGS_CLASS.root })
  for (const field of SETTINGS_FIELDS) {
    const row = mk(doc, 'div', { className: SETTINGS_CLASS.row, 'data-field': field.key })
    row.appendChild(mk(doc, 'span', { className: SETTINGS_CLASS.label, text: field.label }))
    const current = model?.values?.[field.key]
    if (field.kind === 'boolean') {
      row.appendChild(mk(doc, 'input', {
        type: 'checkbox',
        className: SETTINGS_CLASS.value,
        'data-field': field.key,
        checked: current === true ? 'checked' : undefined,
        disabled: field.needsRemount ? 'disabled' : undefined,
        onChange: () => { handlers.onEdit?.(field.key, true) },
      }))
    } else if (field.kind === 'list') {
      row.appendChild(mk(doc, 'input', {
        type: 'text',
        className: SETTINGS_CLASS.value,
        'data-field': field.key,
        value: Array.isArray(current) ? current.join(', ') : '',
        disabled: field.needsRemount ? 'disabled' : undefined,
        onChange: () => { handlers.onEdit?.(field.key, current) },
      }))
    } else {
      row.appendChild(mk(doc, 'input', {
        type: 'number',
        className: SETTINGS_CLASS.value,
        'data-field': field.key,
        min: String(field.min),
        max: String(field.max),
        value: String(current ?? ''),
        onChange: () => { handlers.onEdit?.(field.key, current) },
      }))
    }
    if (field.needsRemount) {
      row.appendChild(mk(doc, 'span', { className: SETTINGS_CLASS.badge, 'data-state': 'remount', text: '重挂后生效' }))
    }
    root.appendChild(row)
  }
  const patch = diffPatch(model?.defaults ?? {}, model?.values ?? {})
  root.appendChild(mk(doc, 'p', {
    className: SETTINGS_CLASS.hint,
    'data-changed': patch === null ? 'false' : 'true',
    text: patch === null ? '与默认值一致；写盘由宿主设置卡完成（唯一写者）' : `与默认值不同的键：${Object.keys(patch).join(', ')}`,
  }))
  const entryBox = mk(doc, 'div', { className: SETTINGS_CLASS.entry, 'data-known': presence?.known === true ? 'true' : 'false' })
  for (const entry of presence?.entries ?? []) {
    entryBox.appendChild(mk(doc, 'div', {
      className: `${SETTINGS_CLASS.entryRow} ${STATE_CLASS[entry.state] ?? SETTINGS_CLASS.stateUnknown}`,
      'data-kind': entry.kind,
      'data-state': entry.state,
      text: `${ENTRY_LABELS[entry.kind] ?? entry.kind}：${entry.state === 'registered' ? '已注册' : entry.state === 'missing' ? '未注册' : '未知'}`,
    }))
  }
  root.appendChild(entryBox)
  return root
}
