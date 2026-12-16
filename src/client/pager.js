/**
 * 列表窗口化（0.9.64 切片）。
 *
 * 技能目录实测 500+ 条时，一次性建 500 行 DOM 会让切页签卡住（真机 dropzone 那次已经看过同类
 * 症状）。这里只渲染首批（默认 50），「加载更多」追加下一批，并且**保持 scrollTop** ——
 * 追加内容时浏览器会把滚动位置重算，用户视角就是「一按加载更多就跳到顶」。
 *
 * 纯逻辑 + 极薄 DOM：不依赖 React，也不读全局 document（测试传 doc）。
 */

export const PAGE_SIZE = 50

/** 总页数（至少 1，空列表也算一页，避免除零与「第 0 页」）。 */
export function pageCount(total, pageSize = PAGE_SIZE) {
  const size = Number.isFinite(pageSize) && pageSize > 0 ? Math.floor(pageSize) : PAGE_SIZE
  const rows = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0
  return Math.max(1, Math.ceil(rows / size))
}

/** 第 index 页（0 起）的区间 [from, to)，越界夹到空区间。 */
export function pageWindow(total, index, pageSize = PAGE_SIZE) {
  const size = Number.isFinite(pageSize) && pageSize > 0 ? Math.floor(pageSize) : PAGE_SIZE
  const rows = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0
  const pages = pageCount(rows, size)
  const at = Number.isFinite(index) ? Math.max(0, Math.min(Math.floor(index), pages - 1)) : 0
  const from = at * size
  return { from, to: Math.min(rows, from + size), index: at, pages }
}

/**
 * 建一个分页器。
 * @param {{
 *   doc?: object, items?: Array<object>, pageSize?: number,
 *   renderRow?: (item: object, index: number) => object,
 *   moreLabel?: string
 * }} [options]
 * @returns {{ node: object, list: object, more: object|null, total: () => number, rendered: () => number, loadMore: () => boolean, reset: (items: Array<object>) => void, scrollTop: () => number }}
 */
export function createPager(options = {}) {
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : undefined)
  if (doc === undefined || doc === null || typeof doc.createElement !== 'function') {
    throw new Error('createPager: no document (pass options.doc in a non-browser environment)')
  }
  const pageSize = Number.isFinite(options.pageSize) && options.pageSize > 0 ? Math.floor(options.pageSize) : PAGE_SIZE
  const renderRow = typeof options.renderRow === 'function' ? options.renderRow : (item) => {
    const node = doc.createElement('div')
    node.textContent = String(item?.name ?? '')
    return node
  }
  let items = Array.isArray(options.items) ? options.items.slice() : []
  let shown = 0

  const node = doc.createElement('div')
  node.className = 'dshh-pager'
  const list = doc.createElement('div')
  list.className = 'dshh-pager-list'
  node.append(list)

  const more = doc.createElement('button')
  more.className = 'dshh-pager-more'
  more.setAttribute('type', 'button')
  more.textContent = options.moreLabel ?? '加载更多'
  more.addEventListener('click', () => {
    loadMore()
  })
  node.append(more)

  // 只在**追加**时读一次 scrollTop：容器若不可滚动（无 scrollHeight）就跳过，不能把 0 写成位置
  function keepScroll(fn) {
    const before = typeof node.scrollTop === 'number' ? node.scrollTop : 0
    fn()
    if (typeof node.scrollTop === 'number' && before > 0) node.scrollTop = before
  }

  function sliceRows(from, to) {
    for (let i = from; i < to; i += 1) list.append(renderRow(items[i], i))
    shown = to
  }

  function syncMore() {
    const done = shown >= items.length
    more.hidden = done
    more.setAttribute('aria-hidden', done ? 'true' : 'false')
  }

  function loadMore() {
    if (shown >= items.length) return false
    const { to } = pageWindow(items.length, Math.floor(shown / pageSize), pageSize)
    const next = Math.min(items.length, shown + Math.max(to - shown, 0))
    keepScroll(() => sliceRows(shown, next))
    syncMore()
    return true
  }

  function reset(nextItems) {
    items = Array.isArray(nextItems) ? nextItems.slice() : []
    shown = 0
    if (typeof list.replaceChildren === 'function') list.replaceChildren()
    sliceRows(0, Math.min(items.length, pageSize))
    syncMore()
  }

  reset(items)

  return {
    node,
    list,
    more,
    total: () => items.length,
    rendered: () => shown,
    loadMore,
    reset,
    scrollTop: () => (typeof node.scrollTop === 'number' ? node.scrollTop : 0),
  }
}
