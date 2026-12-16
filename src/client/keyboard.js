/**
 * 键盘层（0.9.76 切片）。
 *
 * 三个动作：⌘/Ctrl+K 聚焦搜索、Esc 分层关闭（详情抽屉 → 搜索词 → 页面）、
 * 以及「输入框里打字不要被页面抢走」。监听挂在 `window` 上，`destroy()` 必须解绑 ——
 * 页签来回切时监听会累积，真机上表现为「按一次 Esc 关了三层」。
 *
 * 分层用「谁先认账谁停」：每层返回 true 表示消费了这次 Esc，后面层不再跑。
 */

export const SEARCH_SHORTCUT_KEY = 'k'

function text(value) {
  return typeof value === 'string' ? value : ''
}

/** 目标是不是文本输入（输入框/文本域/contentEditable）：这类地方页面不该抢普通按键。 */
export function isEditableTarget(target) {
  if (target === undefined || target === null || typeof target !== 'object') return false
  const tag = text(target.tagName).toUpperCase()
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return target.isContentEditable === true
}

/** ⌘K / Ctrl+K（大小写都认）。 */
export function isSearchShortcut(event) {
  if (event === undefined || event === null) return false
  const key = text(event.key).toLowerCase()
  if (key !== SEARCH_SHORTCUT_KEY) return false
  return event.metaKey === true || event.ctrlKey === true
}

/**
 * 一次 Esc 的归属：按 layers 顺序问，第一个返回 true 的层消费掉它。
 * @param {Array<(event: object) => boolean>} layers
 * @param {object} event
 * @returns {boolean}
 */
export function closeLayer(layers, event) {
  for (const layer of Array.isArray(layers) ? layers : []) {
    if (typeof layer === 'function' && layer(event) === true) return true
  }
  return false
}

/**
 * 建键盘层。
 * @param {{ win?: object, searchInput?: () => object|null, layers?: Array<(event: object) => boolean> }} [options]
 * @returns {{ destroy: () => void, handle: (event: object) => boolean, attached: () => boolean }}
 */
export function createKeyboard(options = {}) {
  const win = options.win ?? (typeof window !== 'undefined' ? window : undefined)
  if (win === undefined || win === null || typeof win.addEventListener !== 'function') {
    throw new Error('createKeyboard: no window (pass options.win in a non-browser environment)')
  }
  let attached = true

  function focusSearch() {
    const input = typeof options.searchInput === 'function' ? options.searchInput() : null
    if (input === null || input === undefined) return false
    input.focus?.()
    input.select?.()
    return true
  }

  function handle(event) {
    if (event === undefined || event === null) return false
    if (isSearchShortcut(event)) {
      const done = focusSearch()
      if (done && typeof event.preventDefault === 'function') event.preventDefault()
      return done
    }
    if (text(event.key) !== 'Escape') return false
    // Esc 在输入框里也要能用（先清搜索词），所以这里不做 isEditableTarget 早退
    const consumed = closeLayer(options.layers, event)
    if (consumed && typeof event.preventDefault === 'function') event.preventDefault()
    return consumed
  }

  win.addEventListener('keydown', handle)
  return {
    handle,
    attached: () => attached,
    destroy() {
      if (!attached) return
      attached = false
      win.removeEventListener?.('keydown', handle)
    },
  }
}
