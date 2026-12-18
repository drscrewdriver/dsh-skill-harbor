/*!
 * 市场视图（0.9.67 切片）。
 *
 * 市场页此前把「筛选 → 网格 → 安装进度」三件事糊在一个 DOM 构造函数里，
 * 于是两处假信号没有边界可测：目录为空时看着像「加载完成」，安装失败时
 * 预览表单被整块抹掉、用户填的东西跟着没了。这一片只做视图契约：
 *
 * 1. **空目录是空目录**：`gridModel` 给出 `empty` 与一句可读的说明，
 *    绝不让空数组自己渲染成一片空白。
 * 2. **失败保表单**：`installPhase` 在 failed / cancelled 时给出
 *    `keepForm: true`，调用方据此保留预览表单；只有成功才允许收起。
 * 3. **进度是模型**：`installPhase` 算出 0..1 的比例与文案，DOM 只负责画。
 *
 * 数据仍走 `market.js`（`createMarketSection`），本模块不发起任何请求。
 */

export const MARKET_VIEW_CLASS = {
  grid: 'dshh-mkt-grid',
  card: 'dshh-mkt-card',
  name: 'dshh-mkt-name',
  meta: 'dshh-mkt-meta',
  desc: 'dshh-mkt-desc',
  badges: 'dshh-mkt-badges',
  empty: 'dshh-mkt-empty',
  progress: 'dshh-mkt-progress',
  bar: 'dshh-mkt-bar',
  phase: 'dshh-mkt-phase',
}

const INSTALL_PHASES = ['idle', 'running', 'done', 'failed', 'cancelled']

function marketViewText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

/** 一个条目的可搜文本：展示名、包名、描述、来源标签。 */
function marketViewHaystack(entry) {
  return [entry?.displayName, entry?.name, entry?.description, entry?.sourceLabel]
    .map(marketViewText)
    .join(' ')
    .toLowerCase()
}

/**
 * 搜索 + 来源筛选。查询是大小写无关的子串匹配；来源选 `all`（或缺省）不过滤。
 * 输入不是数组时返回空数组——视图不该因为一次坏数据整页崩掉。
 */
export function filterEntries(entries, options = {}) {
  const list = Array.isArray(entries) ? entries : []
  const query = marketViewText(options.query).toLowerCase()
  const source = marketViewText(options.source)
  return list.filter(entry => {
    if (source !== '' && source !== 'all' && marketViewText(entry?.sourceId) !== source) return false
    if (query !== '' && !marketViewHaystack(entry).includes(query)) return false
    return true
  })
}

/** 一张卡片的模型：名称、副标题、描述、徽章、安装标记。 */
export function cardModel(entry) {
  const badges = []
  const verdict = marketViewText(entry?.auditVerdict)
  if (verdict !== '') badges.push({ tone: marketViewVerdictTone(verdict), text: verdict })
  if (entry?.nameValid === false) badges.push({ tone: 'unknown', text: 'name!' })
  if (typeof entry?.multiSource === 'number' && entry.multiSource > 1) {
    badges.push({ tone: 'plain', text: `×${entry.multiSource}` })
  }
  if (typeof entry?.bytes === 'number') badges.push({ tone: 'plain', text: `${Math.ceil(entry.bytes / 1024)}KB` })
  const installed = entry?.installed ? (entry.installed.stale === true ? 'stale' : 'fresh') : 'no'
  if (installed === 'fresh') badges.push({ tone: 'ok', text: 'installed' })
  else if (installed === 'stale') badges.push({ tone: 'warn', text: 'update' })
  const version = marketViewText(entry?.version)
  const license = marketViewText(entry?.license)
  const source = marketViewText(entry?.source)
  const sourceLabel = marketViewText(entry?.sourceLabel)
  const pkgName = marketViewText(entry?.name)
  const metaParts = [pkgName && sourceLabel ? `${pkgName} @ ${sourceLabel}` : (pkgName || sourceLabel)]
  if (version !== '') metaParts.push(version)
  if (license !== '') metaParts.push(license)
  if (source !== '' && source !== sourceLabel) metaParts.push(source)
  return {
    id: marketViewText(entry?.id) || pkgName,
    name: marketViewText(entry?.displayName) || pkgName,
    meta: metaParts.filter(Boolean).join(' · '),
    desc: marketViewText(entry?.description),
    pending: entry?.pending === true,
    version,
    license,
    source,
    badges,
    installed,
    installable: installed === 'no',
  }
}

function marketViewVerdictTone(verdict) {
  const word = verdict.toLowerCase()
  if (word === 'allow' || word === 'ok' || word === 'pass') return 'ok'
  if (word === 'review' || word === 'warn') return 'warn'
  if (word === 'block' || word === 'deny' || word === 'reject') return 'error'
  return 'unknown'
}

/**
 * 网格模型：卡片 + 空态标记。`empty` 只在目录真的没有条目时为真；
 * 加载中 / 出错由调用方另行处理，不被伪装成空目录。
 */
export function gridModel(state = {}) {
  const cards = filterEntries(state.entries, { query: state.query, source: state.source }).map(cardModel)
  const total = Array.isArray(state.entries) ? state.entries.length : 0
  const filtered = total > 0 && cards.length === 0
  return {
    cards,
    empty: total === 0,
    filteredEmpty: filtered,
    kind: total === 0 ? 'empty' : filtered ? 'filtered-empty' : 'ready',
    emptyText: filtered ? '没有匹配的技能' : '市场目录为空',
  }
}

/**
 * 安装进度模型。`job.progress` 是 0..1 的比例（后端已在范围内），
 * 越界值一律夹回，未知状态归 `idle`。
 * failed / cancelled 时 `keepForm: true`：预览表单必须留着，用户不必重填。
 */
export function installPhase(job) {
  if (job === null || job === undefined) {
    return { phase: 'idle', ratio: 0, label: '', keepForm: false }
  }
  const raw = marketViewText(job.state ?? job.phase ?? job.status).toLowerCase()
  const phase = INSTALL_PHASES.includes(raw) ? raw : (job.done === true ? 'done' : (job.failed === true ? 'failed' : 'unknown'))
  const num = typeof job.progress === 'number' && Number.isFinite(job.progress) ? job.progress : 0
  const ratio = Math.min(1, Math.max(0, num))
  const label = phase === 'running'
    ? `${Math.round(ratio * 100)}%`
    : phase === 'done' ? '已安装' : phase === 'failed' ? '安装失败' : phase === 'cancelled' ? '已取消' : phase === 'unknown' ? '状态未知' : ''
  return {
    phase,
    ratio,
    label,
    keepForm: phase === 'failed' || phase === 'cancelled' || phase === 'unknown',
    retryable: phase === 'failed' || phase === 'cancelled' || phase === 'unknown',
  }
}

function marketViewMk(doc, tag, props = {}, ...children) {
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

/** 网格 DOM：空态一句话，否则一张一张卡片。 */
export function renderMarketGrid(doc, model, handlers = {}) {
  const cards = Array.isArray(model?.cards) ? model.cards : []
  if (cards.length === 0) {
    return marketViewMk(doc, 'div', { className: MARKET_VIEW_CLASS.empty, 'data-state': 'empty', text: marketViewText(model?.emptyText) || '市场目录为空' })
  }
  const grid = marketViewMk(doc, 'div', { className: MARKET_VIEW_CLASS.grid })
  for (const card of cards) {
    const badges = marketViewMk(doc, 'div', { className: MARKET_VIEW_CLASS.badges },
      card.badges.map(b => marketViewMk(doc, 'span', { className: `dshh-state dshh-state-${b.tone}`, text: b.text })))
    const install = marketViewMk(doc, 'button', {
      className: 'dshh-btn dshh-btn-primary',
      text: card.installable ? '预览安装' : '已安装',
      disabled: card.installable ? undefined : 'disabled',
      'data-installable': card.installable ? 'true' : 'false',
      onClick: () => { handlers.preview?.(card.id) },
    })
    grid.appendChild(marketViewMk(doc, 'div', { className: MARKET_VIEW_CLASS.card, 'data-id': card.id },
      marketViewMk(doc, 'strong', { className: MARKET_VIEW_CLASS.name, text: card.name }),
      marketViewMk(doc, 'span', { className: MARKET_VIEW_CLASS.meta, text: card.meta }),
      marketViewMk(doc, 'p', { className: MARKET_VIEW_CLASS.desc, text: card.desc }),
      badges,
      install))
  }
  return grid
}

/** 进度条 DOM：phase 落 data-phase，比例落宽度，失败时带重试按钮。 */
export function renderInstallProgress(doc, phase, handlers = {}) {
  const box = marketViewMk(doc, 'div', { className: MARKET_VIEW_CLASS.progress, 'data-phase': phase.phase })
  box.appendChild(marketViewMk(doc, 'div', { className: MARKET_VIEW_CLASS.bar, role: 'progressbar', 'aria-valuenow': String(Math.round(phase.ratio * 100)), 'aria-valuemin': '0', 'aria-valuemax': '100', style: `width:${Math.round(phase.ratio * 100)}%` }))
  box.appendChild(marketViewMk(doc, 'span', { className: MARKET_VIEW_CLASS.phase, text: phase.label }))
  if (phase.retryable) {
    box.appendChild(marketViewMk(doc, 'button', { className: 'dshh-btn', text: '重试', onClick: () => { handlers.retry?.() } }))
  }
  return box
}