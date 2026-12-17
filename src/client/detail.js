/**
 * 技能详情抽屉（0.9.65 切片）。
 *
 * 列表里一行只能放 7 列；「这技能到底能不能被模型用、被谁遮蔽、审计判了什么、根在哪」
 * 全靠抽屉。三条从事故里来的契约：
 *
 * 1. **不跳页**：抽屉是覆盖层，列表的滚动位置与筛选条件都留在原地（跳页会丢上下文，
 *    回来还得重新搜一次）。
 * 2. **Esc 关得掉**：抽屉一开焦点就落进去，只给点击关闭等于把键盘用户困死。
 * 3. **动作按钮跟着数据走**：链接态不给「删除文件」，provider/virtual 不给写控件 ——
 *    判据只认 skill 字段，不认调用方传什么。
 *
 * 纯逻辑（`detailFacts` / `detailActions`）+ 极薄 DOM，不依赖 React，也不读全局 document。
 */

import { DRAWER, injectDrawerStyles, restoreFocus } from './visual/drawer.js'

export const DETAIL_CLASS = {
  overlay: 'dshh-detail-overlay',
  panel: 'dshh-detail',
  head: 'dshh-detail-head',
  title: 'dshh-detail-title',
  close: 'dshh-detail-close',
  body: 'dshh-detail-body',
  section: 'dshh-detail-section',
  sectionTitle: 'dshh-detail-section-title',
  fact: 'dshh-detail-fact',
  factKey: 'dshh-detail-fact-key',
  factValue: 'dshh-detail-fact-value',
  actions: 'dshh-detail-actions',
  btn: 'dshh-btn',
  btnDanger: 'dshh-btn dshh-btn-danger',
}

/** 打开抽屉能看到的动作 id（顺序即按钮顺序）。 */
export const DETAIL_ACTION_IDS = ['openDir', 'toggle', 'remove']

/**
 * 抽屉里的「事实」表：frontmatter（若有）+ 来源根 + 影子 + 审计结论。
 * 值一律转成字符串（`undefined`/`null` 变空串，缺键不抛），排序固定，避免每次打开顺序乱跳。
 * @returns {Array<{ key: string, value: string, tone?: 'warn'|'error' }>}
 */
export function detailFacts(skill, options = {}) {
  const row = skill !== null && typeof skill === 'object' ? skill : {}
  const facts = []
  const push = (key, value, tone) => {
    const text = value === undefined || value === null ? '' : String(value)
    if (text.trim() === '') return
    facts.push(tone === undefined ? { key, value: text } : { key, value: text, tone })
  }

  push('name', row.name)
  push('source', row.source)
  push('root', row.rootPath ?? options.rootPath)
  push('path', row.path)
  push('fileState', row.fileState)
  push('rank', row.rank)
  push('announcementChars', row.announcementChars)
  push('modelInvocable', row.modelInvocable === true ? 'true' : row.modelInvocable === false ? 'false' : undefined)

  if (row.shadowedBy !== null && row.shadowedBy !== undefined) {
    push('shadowedBy', typeof row.shadowedBy === 'object' ? row.shadowedBy.source : row.shadowedBy, 'warn')
  }
  push('linkTarget', row.linkTarget)

  // frontmatter：只展平一层（深嵌套在抽屉里读不了，留给原文），键排序保证稳定
  const front = row.frontmatter
  if (front !== null && typeof front === 'object' && !Array.isArray(front)) {
    for (const key of Object.keys(front).sort()) {
      const value = front[key]
      if (value !== null && typeof value === 'object') push('frontmatter.' + key, JSON.stringify(value))
      else push('frontmatter.' + key, value)
    }
  }

  // 审计结论：只在传了对应结果时出现，没有就是「还没审」，不能伪造成 pass
  const audit = options.audit
  if (audit !== null && typeof audit === 'object') {
    push('audit.verdict', audit.verdict, audit.verdict === 'pass' ? undefined : 'warn')
    if (Array.isArray(audit.findings) && audit.findings.length > 0) {
      push('audit.findings', audit.findings.map((f) => `${f?.rule ?? 'rule'} ${f?.message ?? ''}`.trim()).join('; '))
    } else if (audit.reason !== undefined) {
      push('audit.reason', audit.reason)
    }
  }

  return facts
}

/**
 * 这颗技能能做什么：判据全部来自 skill 字段本身。
 * - 任何条目：有路径就能「打开目录」；
 * - linked：只能「禁用」（搬进 .disabled/）+「删除链接」，**永不给**删除内容；
 * - writable 的 provider-file/virtual：禁/启 + 删除；
 * - 其它（不可写）：一个写控件都不给。
 * @returns {Array<{ id: string, label: string, danger: boolean }>}
 */
export function detailActions(skill, labels = {}) {
  const row = skill !== null && typeof skill === 'object' ? skill : {}
  const text = (key, fallback) => (typeof labels[key] === 'string' && labels[key] !== '' ? labels[key] : fallback)
  const actions = []
  if (typeof row.path === 'string' && row.path !== '') {
    actions.push({ id: 'openDir', label: text('openDir', 'Open folder'), danger: false })
  }
  if (row.fileState === 'linked') {
    if (row.canDisable === true) actions.push({ id: 'toggle', label: text('disable', 'Disable'), danger: false })
    actions.push({ id: 'remove', label: text('deleteLink', 'Delete link'), danger: true })
    return actions
  }
  if (row.writable !== true) return actions
  actions.push({
    id: 'toggle',
    label: row.modelInvocable === true ? text('disable', 'Disable') : text('enable', 'Enable'),
    danger: false,
  })
  actions.push({ id: 'remove', label: text('delete', 'Delete'), danger: true })
  return actions
}

function elementFactory(doc) {
  return function el(tag, props = {}, children = []) {
    const node = doc.createElement(tag)
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null) continue
      if (key === 'className') node.className = value
      else if (key === 'text') node.textContent = value
      else if (key === 'onClick') node.addEventListener('click', value)
      else node.setAttribute(key, String(value))
    }
    for (const child of children) if (child !== null && child !== undefined) node.append(child)
    return node
  }
}

/**
 * 建一个抽屉（**节点常驻**，`open()` 只填内容并挂上去）：每次开关都 rebuild 会把 Esc
 * 监听器重复挂上，关三次之后 keydown 回调跑三遍。
 * @param {{ doc?: object, labels?: object, onAction?: (id: string, skill: object) => void, onClose?: Function }} [options]
 */
export function createDrawer(options = {}) {
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : undefined)
  if (doc === undefined || doc === null || typeof doc.createElement !== 'function') {
    throw new Error('createDrawer: no document (pass options.doc in a non-browser environment)')
  }
  injectDrawerStyles(doc)
  const el = elementFactory(doc)
  const labels = options.labels ?? {}
  const onAction = typeof options.onAction === 'function' ? options.onAction : () => {}
  const onClose = typeof options.onClose === 'function' ? options.onClose : () => {}
  let open = false
  let current = null
  let lastFocus = null

  const body = el('div', { className: DETAIL_CLASS.body })
  const actions = el('div', { className: DETAIL_CLASS.actions })
  const title = el('div', { className: DETAIL_CLASS.title })
  const closeBtn = el('button', {
    className: DETAIL_CLASS.close,
    type: 'button',
    'aria-label': labels.close ?? 'Close',
    text: '×',
  })
  const panel = el('div', { className: `${DETAIL_CLASS.panel} ${DRAWER.panel}`, role: 'dialog', 'aria-modal': 'true' }, [
    el('div', { className: DETAIL_CLASS.head }, [title, closeBtn]),
    el('div', { className: DETAIL_CLASS.section }, [body]),
    actions,
  ])
  const overlay = el('div', { className: `${DETAIL_CLASS.overlay} ${DRAWER.overlay}`, hidden: 'true' }, [panel])

  function close() {
    if (!open) return
    open = false
    current = null
    overlay.setAttribute('hidden', 'true')
    restoreFocus(lastFocus)
    lastFocus = null
    onClose()
  }

  closeBtn.addEventListener('click', () => {
    close()
  })
  // 覆盖层空白处点击也关（只判 overlay 自己，点在 panel 里冒泡上来的不算）
  overlay.addEventListener('click', (event) => {
    if (event?.target === overlay) close()
  })

  function onKeydown(event) {
    if (!open) return
    const key = event?.key
    if (key !== 'Escape' && key !== 'Esc') return
    // 不吞事件：宿主别的弹窗也要收到 Esc
    close()
  }
  // 监听器只挂一次（抽屉常驻，见上）
  if (typeof doc.addEventListener === 'function') doc.addEventListener('keydown', onKeydown)

  function openFor(skill, extra = {}) {
    lastFocus = doc.activeElement ?? null
    current = skill
    open = true
    title.textContent = String(skill?.name ?? '')
    if (typeof body.replaceChildren === 'function') body.replaceChildren()
    for (const fact of detailFacts(skill, extra)) {
      body.append(
        el('div', { className: DETAIL_CLASS.fact }, [
          el('span', { className: DETAIL_CLASS.factKey, text: fact.key }),
          el('span', {
            className: DETAIL_CLASS.factValue,
            'data-tone': fact.tone,
            text: fact.value,
          }),
        ]),
      )
    }
    if (typeof actions.replaceChildren === 'function') actions.replaceChildren()
    for (const action of detailActions(skill, labels)) {
      actions.append(
        el('button', {
          className: action.danger ? DETAIL_CLASS.btnDanger : DETAIL_CLASS.btn,
          type: 'button',
          'data-action': action.id,
          text: action.label,
          onClick: () => {
            onAction(action.id, current)
          },
        }),
      )
    }
    overlay.setAttribute('hidden', 'false')
    return true
  }

  return {
    node: overlay,
    panel,
    title,
    open: openFor,
    close,
    isOpen: () => open,
    current: () => current,
    facts: (skill, extra) => detailFacts(skill, extra),
    actions: (skill) => detailActions(skill, labels),
  }
}
