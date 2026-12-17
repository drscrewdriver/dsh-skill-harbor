/**
 * 技能港湾整页装配（0.9.71 切片）。
 *
 * 这之前：面板、页签栏、列表、详情抽屉四套 DOM 各写各的。这里把它们装成一页：
 * `shell` 出页头 + 页签轨，`search` 出过滤排序，`pager` 出窗口化列表，`detail` 出抽屉，
 * `status` 出诊断条。五条契约：
 *
 * 1. **切页签只换 body，不重建壳**：`shell.setActive()` 翻状态位，body.replaceChildren 只换内容；
 *    页签轨节点身份不变（测试用 tabbar 引用证明）。
 * 2. **列表永远走 selectSkills**：页面不自己过滤/排序，查询与排序只改参数再重算一遍。
 * 3. **抽屉常驻、只挂一次监听**：`createDrawer` 在装配期建好，`open(row)` 复用同一个覆盖层。
 * 4. **别的页签是调用方给的**：market/vault/settings 各自返回节点，页面不替它们决定内容；
 *    缺席的页签显示一句空态，而不是一个空白 body。
 * 5. **状态条是读数的投影**：`setStatus(tiles)` 只重画诊断条，不动当前页签的内容。
 */
import { createDrawer } from './detail.js'
import { createPager } from './pager.js'
import { DEFAULT_SORT, SORT_KEYS, selectSkills } from './search.js'
import { createShell } from './shell.js'
import { renderStatusBar } from './status.js'
import { HeaderVisual, TabBarVisual, injectHeaderStyles } from './visual/header.js'
import { injectSkinSkillsStyles, renderSkillRow, toggleSelection } from './visual/skin-skills.js'

export const PAGE_TABS = ['skills', 'market', 'vault', 'settings', 'status']

export const PAGE_CLASS = {
  body: 'dshh-page-body',
  toolbar: 'dshh-page-toolbar',
  search: 'dshh-page-search',
  sort: 'dshh-page-sort',
  empty: 'dshh-page-empty',
  count: 'dshh-page-count',
}

/** 页签规格：label 走调用方的字典，缺席就退回 key。 */
export function tabSpecs(t) {
  const tr = typeof t === 'function' ? t : (key) => key
  return PAGE_TABS.map((key) => ({ key, label: tr('tab_' + key) }))
}

function el(doc, tag, className, text) {
  const node = doc.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = String(text)
  if (typeof node.setAttribute === 'function') node.setAttribute('data-tag', tag)
  return node
}

function clear(node) {
  if (node === undefined || node === null) return
  if (typeof node.replaceChildren === 'function') node.replaceChildren()
  else if (Array.isArray(node.children)) node.children.length = 0
}

/**
 * 装配整页。
 * @param {{ doc?: object, t?: Function, title?: string, subtitle?: string, active?: string,
 *   items?: Array<object>, sections?: Record<string, Function>, onClose?: Function,
 *   onRefresh?: Function, onOpen?: Function, onAction?: Function, labels?: object }} [options]
 * @returns {object} 页面句柄
 */
export function createPage(options = {}) {
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : undefined)
  if (doc === undefined || doc === null || typeof doc.createElement !== 'function') {
    throw new Error('createPage: no document (pass options.doc in a non-browser environment)')
  }
  const t = typeof options.t === 'function' ? options.t : (key) => key
  const sections = options.sections ?? {}
  const skills = []
  let selectedSkills = []
  const state = { query: '', sort: DEFAULT_SORT, direction: 'asc', tab: '' }
  if (Array.isArray(options.items)) skills.push(...options.items)

  injectSkinSkillsStyles(doc)
  const tabs = tabSpecs(t)
  const initialActive = PAGE_TABS.includes(options.active) ? options.active : PAGE_TABS[0]
  injectHeaderStyles(doc)
  const header = HeaderVisual(doc, {
    title: options.title ?? '',
    subtitle: options.subtitle,
    onRefresh: options.onRefresh,
    onClose: options.onClose,
    refreshLabel: t('refresh'),
    closeLabel: t('close'),
  })
  const tabbar = TabBarVisual(doc, {
    tabs,
    active: initialActive,
    onSelect: (key) => switchTab(key),
  })
  const shell = createShell({
    doc,
    t,
    title: options.title,
    subtitle: options.subtitle,
    tabs,
    active: initialActive,
    onClose: options.onClose,
    onRefresh: options.onRefresh,
    onSelect: (key) => switchTab(key),
    header,
    tabbar,
  })

  const body = el(doc, 'div', PAGE_CLASS.body)
  const empty = el(doc, 'p', PAGE_CLASS.empty, t('noSkills'))
  const count = el(doc, 'span', PAGE_CLASS.count, '')
  const search = el(doc, 'input', PAGE_CLASS.search)
  search.setAttribute('type', 'search')
  search.setAttribute('placeholder', t('searchPlaceholder'))
  if (typeof search.addEventListener === 'function') {
    search.addEventListener('input', (event) => {
      const value = event?.target?.value ?? search.value ?? ''
      setQuery(String(value))
    })
  }
  const sort = el(doc, 'select', PAGE_CLASS.sort)
  for (const key of SORT_KEYS) {
    const option = el(doc, 'option', '', t('sort_' + key))
    option.setAttribute('value', key)
    sort.append(option)
  }
  if (typeof sort.addEventListener === 'function') {
    sort.addEventListener('change', (event) => {
      setSort(String(event?.target?.value ?? sort.value ?? ''))
    })
  }
  const toolbar = el(doc, 'div', PAGE_CLASS.toolbar)
  toolbar.append(search, sort, count)

  const pager = createPager({
    doc,
    items: [],
    moreLabel: t('loadMore'),
    renderRow: (row) => {
      const id = String(row?.name ?? row?.id ?? '')
      return renderSkillRow(doc, row, {
        selected: selectedSkills.includes(id),
        onOpen: () => openDetail(row),
        onToggle: () => { selectedSkills = toggleSelection(selectedSkills, id) },
      })
    },
  })

  const drawer = createDrawer({
    doc,
    labels: options.labels,
    onAction: (action, row) => options.onAction?.(action, row),
    onClose: () => options.onClosed?.(currentRow()),
  })
  const skillsBody = el(doc, 'section', PAGE_CLASS.body)
  skillsBody.setAttribute('data-tab', 'skills')
  skillsBody.append(toolbar, pager.node, empty)

  const statusBox = el(doc, 'section', PAGE_CLASS.body)
  statusBox.setAttribute('data-tab', 'status')

  function currentRows() {
    return selectSkills(skills, { query: state.query }, state.sort, state.direction)
  }

  function paintSkills() {
    const rows = currentRows()
    pager.reset(rows)
    empty.hidden = rows.length > 0
    count.textContent = String(rows.length)
    return rows
  }

  function sectionNode(key) {
    if (key === 'skills') { paintSkills(); return skillsBody }
    if (key === 'status') return statusBox
    const build = sections[key]
    if (typeof build === 'function') {
      const built = build()
      if (built !== undefined && built !== null) return built
    }
    // 缺席的页签不装沉默：一句空态总比空白 body 诚实
    return el(doc, 'p', PAGE_CLASS.empty, t('tabUnavailable'))
  }

  function render() {
    clear(body)
    body.append(sectionNode(state.tab))
    clear(shell.body)
    shell.body.append(body)
  }

  function switchTab(key) {
    if (!PAGE_TABS.includes(key)) return false
    if (!shell.setActive(key)) return false
    state.tab = key
    render()
    return true
  }

  function setSkills(list) {
    skills.length = 0
    if (Array.isArray(list)) skills.push(...list)
    if (state.tab === 'skills') paintSkills()
    return skills.length
  }

  function setQuery(value) {
    state.query = String(value ?? '')
    if (state.tab === 'skills') paintSkills()
    return state.query
  }

  function setSort(key, direction) {
    state.sort = SORT_KEYS.includes(key) ? key : DEFAULT_SORT
    state.direction = direction === 'desc' ? 'desc' : 'asc'
    if (state.tab === 'skills') paintSkills()
    return state.sort
  }

  function setStatus(tiles) {
    const bar = renderStatusBar(doc, tiles)
    clear(statusBox)
    if (bar !== null && bar !== undefined) statusBox.append(bar)
    return bar
  }

  function openDetail(row) {
    if (row === null || row === undefined) return false
    const opened = drawer.open(row)
    if (opened === true) options.onOpen?.(row)
    return opened === true
  }

  function currentRow() { return drawer.current() }

  shell.body.append(body)
  state.tab = shell.activeTab()
  render()
  const root = doc.createElement('div')
  root.append(shell.node, drawer.node)

  return {
    node: root,
    shell,
    drawer,
    setTab: switchTab,
    tab: () => state.tab,
    setSkills,
    setQuery,
    setSort,
    setStatus,
    openDetail,
    closeDetail: () => drawer.close(),
    rows: currentRows,
    destroy: () => {
      drawer.close()
      clear(body)
      clear(shell.body)
      if (typeof root.remove === 'function') root.remove()
    },
  }
}
