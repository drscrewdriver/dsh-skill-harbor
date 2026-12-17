/**
 * dsh-skill-harbor — 页面壳（0.9.61 切片）。
 *
 * 面板现在是一整块自己搭的 DOM（panel.js 757 行里 tab 栏/标题/状态全散在里面）。
 * 这个模块把「壳」抽出来：标题 + 副标题 + 页签轨 + 状态区，内容由调用方塞进
 * `body`。三条契约是从真机事故里长出来的：
 *
 * 1. **切页签不重建壳**：`setActive()` 只翻 aria-selected/class，绝不
 *    `replaceChildren` 整个根 —— 重建会把内容区连同滚动位置和焦点一起丢掉。
 * 2. **状态是壳的一部分**：载入/出错/空都不该把页签轨藏起来，否则用户没法切走。
 * 3. **窄屏靠 CSS**：图标轨是 `@container` 查询 + 图标恒在节点里（`:has` 不可靠），
 *    所以每个页签同时带图标与文字，窄了只隐藏文字。
 *
 * 样式走 `--dshh-*` 私有令牌（theme.js），一处 `<style id>` 幂等注入。
 */

export const SHELL_STYLE_ID = 'dsh-skill-harbor-shell'

export const SHELL_CLASS = {
  root: 'dshh-shell',
  head: 'dshh-shell-head',
  title: 'dshh-shell-title',
  subtitle: 'dshh-shell-sub',
  actions: 'dshh-shell-actions',
  tabs: 'dshh-shell-tabs',
  tab: 'dshh-shell-tab',
  tabIcon: 'dshh-shell-tab-icon',
  tabLabel: 'dshh-shell-tab-label',
  body: 'dshh-shell-body',
  status: 'dshh-shell-status',
  statusKind: 'dshh-shell-status-kind',
}

const CSS = [
  '.' + SHELL_CLASS.root + '{box-sizing:border-box;container-type:inline-size;display:flex;flex-direction:column;gap:10px;min-height:0;height:100%;color:var(--dshh-text-1)}',
  '.' + SHELL_CLASS.head + '{display:flex;align-items:flex-start;gap:8px;min-width:0}',
  '.' + SHELL_CLASS.title + '{margin:0;font-size:15px;font-weight:600;line-height:1.4}',
  '.' + SHELL_CLASS.subtitle + '{margin:2px 0 0;font-size:12px;color:var(--dshh-text-2)}',
  '.' + SHELL_CLASS.actions + '{margin-left:auto;display:flex;gap:6px;flex:0 0 auto}',
  '.' + SHELL_CLASS.tabs + '{display:flex;gap:4px;overflow-x:auto;border-bottom:1px solid var(--dshh-border);padding-bottom:6px}',
  '.' + SHELL_CLASS.tab + '{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:6px;border:1px solid transparent;background:transparent;color:var(--dshh-text-2);font:inherit;font-size:12px;cursor:pointer}',
  '.' + SHELL_CLASS.tab + '[aria-selected="true"]{color:var(--dshh-text-1);background:var(--dshh-bg-active);border-color:var(--dshh-border-strong)}',
  '.' + SHELL_CLASS.tabIcon + '{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;line-height:0}',
  '.' + SHELL_CLASS.body + '{flex:1 1 auto;min-height:0;overflow:auto}',
  '.' + SHELL_CLASS.status + '{display:flex;flex-direction:column;gap:4px;padding:20px 12px;text-align:center;color:var(--dshh-text-2)}',
  '.' + SHELL_CLASS.statusKind + '{font-weight:600;color:var(--dshh-text-1)}',
  // 窄屏：容器 < 420px 时页签轨收成图标轨（文字隐藏但仍可读给读屏）
  '@container (max-width: 420px){.' + SHELL_CLASS.tabLabel + '{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.' + SHELL_CLASS.tab + '{padding:5px 7px}}',
].join('\n')

/** 幂等注入壳样式。@returns {boolean} 本次是否真的写了表 */
export function injectShellStyles(doc) {
  const d = doc ?? (typeof document !== 'undefined' ? document : undefined)
  if (d === undefined || d === null || typeof d.createElement !== 'function') return false
  try {
    if (typeof d.getElementById === 'function' && d.getElementById(SHELL_STYLE_ID) !== null && d.getElementById(SHELL_STYLE_ID) !== undefined) return false
    const style = d.createElement('style')
    style.id = SHELL_STYLE_ID
    style.textContent = CSS
    const head = d.head ?? d.body
    if (head === undefined || head === null) return false
    head.append(style)
    return true
  } catch {
    return false
  }
}

function el(doc, tag, className, text) {
  const node = doc.createElement(tag)
  if (className !== undefined) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/**
 * 建壳。
 *
 * @param {{
 *   doc?: object, t?: (key: string) => string, title?: string, subtitle?: string,
 *   tabs?: Array<{ key: string, label: string, icon?: object }>,
 *   active?: string, onClose?: () => void, onRefresh?: () => void,
 *   onSelect?: (key: string) => void, injectStyles?: boolean
 * }} [options]
 * @returns {{ node: object, setActive: (key: string) => void, setStatus: (status: object) => void, activeTab: () => string, tabs: Array<string> }}
 */
export function createShell(options = {}) {
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : undefined)
  if (doc === undefined || doc === null || typeof doc.createElement !== 'function') {
    throw new Error('createShell: no document (pass options.doc in a non-browser environment)')
  }
  const t = typeof options.t === 'function' ? options.t : (key) => key
  const tabs = Array.isArray(options.tabs) ? options.tabs.slice() : []
  if (options.injectStyles !== false) injectShellStyles(doc)

 const root = el(doc, 'div', SHELL_CLASS.root)
  let head
  if (options.header) {
    head = options.header
  } else {
    head = el(doc, 'div', SHELL_CLASS.head)
    const headText = el(doc, 'div', '')
    const title = el(doc, 'h2', SHELL_CLASS.title, options.title ?? '')
    const subtitle = options.subtitle === undefined ? null : el(doc, 'p', SHELL_CLASS.subtitle, options.subtitle)
    headText.append(title)
    if (subtitle !== null) headText.append(subtitle)

    const actions = el(doc, 'div', SHELL_CLASS.actions)
    if (typeof options.onRefresh === 'function') {
      const refresh = el(doc, 'button', SHELL_CLASS.tab, t('refresh'))
      refresh.setAttribute('type', 'button')
      refresh.addEventListener('click', () => options.onRefresh())
      actions.append(refresh)
    }
    if (typeof options.onClose === 'function') {
      const close = el(doc, 'button', SHELL_CLASS.tab, t('close'))
      close.setAttribute('type', 'button')
      close.addEventListener('click', () => options.onClose())
      actions.append(close)
    }
    head.append(headText)
    if (actions.children.length > 0) head.append(actions)
  }

  let tabbar
  const buttons = new Map()
  let externalTabbar = null
  if (options.tabbar) {
    externalTabbar = options.tabbar
    tabbar = externalTabbar.node
  } else {
    tabbar = el(doc, 'div', SHELL_CLASS.tabs)
    tabbar.setAttribute('role', 'tablist')
    for (const tab of tabs) {
      const button = el(doc, 'button', SHELL_CLASS.tab)
      button.setAttribute('type', 'button')
      button.setAttribute('role', 'tab')
      button.setAttribute('data-tab', tab.key)
      if (tab.icon !== undefined && tab.icon !== null) {
        const icon = el(doc, 'span', SHELL_CLASS.tabIcon)
        icon.append(tab.icon)
        button.append(icon)
      }
      button.append(el(doc, 'span', SHELL_CLASS.tabLabel, tab.label ?? tab.key))
      button.addEventListener('click', () => {
        setActive(tab.key)
        if (typeof options.onSelect === 'function') options.onSelect(tab.key)
      })
      buttons.set(tab.key, button)
      tabbar.append(button)
    }
  }

  const body = el(doc, 'div', SHELL_CLASS.body)
  root.append(head, tabbar, body)

  let current = options.active ?? (tabs[0]?.key ?? '')

  // 只翻状态位，不动节点：重建会丢内容区、滚动位置和焦点。
  function setActive(key) {
    if (externalTabbar !== null) {
      if (typeof externalTabbar.has === 'function' && !externalTabbar.has(key)) return false
      current = key
      if (typeof externalTabbar.setActive === 'function') externalTabbar.setActive(key)
      return true
    }
    if (!buttons.has(key)) return false
    current = key
    for (const [name, button] of buttons) {
      button.setAttribute('aria-selected', name === key ? 'true' : 'false')
    }
    return true
  }

  /**
   * 状态区：{kind:'loading'|'error'|'empty'|'ready', message?, detail?}
   * kind=ready 只清空状态，不碰 body 里调用方自己的内容。
   */
  function setStatus(status) {
    const kind = status?.kind ?? 'ready'
    if (kind === 'ready') {
      body.replaceChildren()
      return null
    }
    const box = el(doc, 'div', SHELL_CLASS.status)
    box.setAttribute('data-kind', kind)
    box.append(el(doc, 'div', SHELL_CLASS.statusKind, status?.message ?? t(kind)))
    if (status?.detail !== undefined) box.append(el(doc, 'div', '', String(status.detail)))
    body.replaceChildren(box)
    return box
  }

  setActive(current)

  return {
    node: root,
    setActive,
    setStatus,
    activeTab: () => current,
    tabs: tabs.map((tab) => tab.key),
    /** 只读取出 tabbar，测试用它证明切换没重建。 */
    tabbar,
    body,
  }
}
