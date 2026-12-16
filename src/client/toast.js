/**
 * 操作条（0.9.74 切片）。
 *
 * 面板现在的每次操作（启用/禁用/卸载/安装）都走 `render()`：整页重建，页签焦点、滚动位置、
 * 展开的抽屉全丢。操作条是**第一个只改自己那一小块的出口** —— 成功/失败各一条、可撤销，
 * 而且只 append/remove 自己那个节点，绝不触发整页重画。
 *
 * 三条约定来自真机：
 * - 队列上限 3：连点五次「启用」不该堆出五条；被挤掉的最旧一条**句柄变惰性**（它的撤销按钮
 *   已经不在 DOM 上，再点不能回调一次幽灵操作）；
 * - 撤销只回调**原 id**：撤销按钮拿的是当初那条操作的身份，不是「当前最后一条」；
 * - `aria-live="polite"` + `role="status"`：读屏用户要听到结果，但不该打断当前朗读。
 */

export const TOAST_LIMIT = 3

export const TOAST_LANE_CLASS = 'dshh-toasts'

function text(value) {
  return typeof value === 'string' ? value : ''
}

/**
 * 建一条操作条轨道。
 * @param {{ doc?: object, limit?: number, undoLabel?: string, dismissLabel?: string,
 *   onUndo?: (id: string, payload?: unknown) => void, onDismiss?: (id: string) => void }} [options]
 * @returns {{ node: object, push: (toast: { tone?: string, message?: string, undoable?: boolean, payload?: unknown }) => string,
 *   dismiss: (id: string) => boolean, items: () => Array<{ id: string, tone: string, message: string }>,
 *   destroy: () => void }}
 */
export function createToasts(options = {}) {
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : undefined)
  if (doc === undefined || doc === null || typeof doc.createElement !== 'function') {
    throw new Error('createToasts: no document (pass options.doc in a non-browser environment)')
  }
  const limit = Number.isFinite(options.limit) && options.limit > 0 ? Math.floor(options.limit) : TOAST_LIMIT
  const undoLabel = text(options.undoLabel) !== '' ? options.undoLabel : '撤销'
  const dismissLabel = text(options.dismissLabel) !== '' ? options.dismissLabel : '关闭'

  const node = doc.createElement('div')
  node.className = TOAST_LANE_CLASS
  node.setAttribute('role', 'status')
  node.setAttribute('aria-live', 'polite')

  /** 现存条目，按入队顺序；句柄里有 node，失效时置 null。 */
  const lanes = new Map()
  let seq = 0
  let destroyed = false

  function remove(id) {
    const lane = lanes.get(id)
    if (lane === undefined) return false
    lanes.delete(id)
    lane.node.remove?.()
    return true
  }

  function push(toast) {
    if (destroyed) return ''
    const id = `toast-${seq += 1}`
    // 三值：显式 ok/error 照抄，其余一律 info（**绝不把未知当成成功**）
    const raw = text(toast?.tone)
    const tone = raw === 'ok' || raw === 'error' ? raw : 'info'
    const message = text(toast?.message)
    const entry = doc.createElement('div')
    entry.className = `dshh-toast dshh-toast-${tone}`
    entry.setAttribute('data-toast', id)
    entry.setAttribute('data-tone', tone)
    const label = doc.createElement('span')
    label.className = 'dshh-toast-text'
    label.textContent = message
    entry.append(label)
    if (toast?.undoable === true) {
      const undo = doc.createElement('button')
      undo.className = 'dshh-toast-undo'
      undo.setAttribute('type', 'button')
      undo.textContent = undoLabel
      undo.addEventListener('click', () => {
        if (!lanes.has(id)) return
        remove(id)
        if (typeof options.onUndo === 'function') options.onUndo(id, toast?.payload)
      })
      entry.append(undo)
    }
    const close = doc.createElement('button')
    close.className = 'dshh-toast-close'
    close.setAttribute('type', 'button')
    close.textContent = dismissLabel
    close.addEventListener('click', () => {
      if (!lanes.has(id)) return
      remove(id)
      if (typeof options.onDismiss === 'function') options.onDismiss(id)
    })
    entry.append(close)

    node.append(entry)
    lanes.set(id, { node: entry, tone, message })
    // 上限只挤掉最旧的：旧句柄留在 map 里也不再存在，dismiss 对它返回 false（惰性）
    while (lanes.size > limit) {
      const oldest = lanes.keys().next().value
      remove(oldest)
    }
    return id
  }

  return {
    node,
    push,
    dismiss(id) {
      if (!lanes.has(id)) return false
      const changed = remove(id)
      if (changed && typeof options.onDismiss === 'function') options.onDismiss(id)
      return changed
    },
    items() {
      return [...lanes.entries()].map(([id, lane]) => ({ id, tone: lane.tone, message: lane.message }))
    },
    destroy() {
      destroyed = true
      for (const id of [...lanes.keys()]) remove(id)
    },
  }
}
