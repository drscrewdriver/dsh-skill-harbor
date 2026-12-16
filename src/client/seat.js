/**
 * dsh-skill-harbor — 席位安装（0.9.60 切片）。
 *
 * 这个模块决定「面板到底能不能被看见」：宿主同时给出 `main` + `sidebar.panellist`
 * 时注册一页 + 侧栏一行；只有 footer 动作槽的老线上退回单按钮；两者都没有就什么都不注册
 * （注册进不存在的槽位 = 一条永不渲染的账本记录）。形态只在安装时判定一次。
 *
 * 两条宿主契约塑造了这里的写法：
 * - `layout.selectPanel(id)` 在 key 从未注册时**抛错**，所以打开路径要吞掉它并回布尔；
 * - 槽的 mount 回调可能在每次重新显示时再跑，所以 `enabled` 在回调内部读（gatedMount）：
 *   席位隐藏期间关掉开关，回来时挂的就是空。
 *
 * ⚠️ 本模块**不** import `react`（宿主共享模块表里的那个）：react 只在
 * `src/client/react.js` 取一次，且 `node --test` 解析不到裸模块名。
 * React 包裹壳因此是工厂 `createSeatShell(React)`：传真 React 得真组件，
 * 传桩 React 得可在 Node 里断言 ref/清理行为的同一份组件代码。
 */
import { createPanel } from './panel.js'
import { detectLang } from './lang.js'
import { LOCALES } from './locales.js'
import { report } from './diag.js'

export const MAIN_SEAT = 'main'
export const ROW_SEAT = 'sidebar.panellist'
export const FOOTER_SEAT = 'sidebar.footer.action'

export const PANEL_ID = 'dsh-skill-harbor'
export const ROW_DEFAULT_ORDER = 7

/** 侧栏行文字：语言切换后由宿主重渲染，所以给函数而不是常量。 */
export function rowLabel() {
  const dict = LOCALES[detectLang()] ?? LOCALES.zh
  return dict.panelTitle
}

/**
 * 这条宿主线上有哪种形态：整页、仅 footer 按钮、还是什么都不是。
 * @param {{ specDynamic?: (name: string) => unknown } | undefined} slots
 * @returns {'page' | 'footer' | 'none'}
 */
export function seatKindOf(slots) {
  if (slots === undefined || slots === null || typeof slots.specDynamic !== 'function') return 'none'
  const hasMain = slots.specDynamic(MAIN_SEAT) !== undefined
  const hasRow = slots.specDynamic(ROW_SEAT) !== undefined
  if (hasMain && hasRow) return 'page'
  if (slots.specDynamic(FOOTER_SEAT) !== undefined) return 'footer'
  return 'none'
}

/**
 * 调 `layout.selectPanel`，把宿主的抛错吸收成 false。
 * @returns {boolean} 宿主受理了这次切换
 */
export function selectPanel(layout, id) {
  if (layout === undefined || layout === null || typeof layout.selectPanel !== 'function') return false
  try {
    layout.selectPanel(id)
    return true
  } catch {
    return false
  }
}

/**
 * React 包裹壳工厂。
 *
 * 宿主槽的 render 必须返回 ReactNode，裸 DOM 不能当返回值 —— 所以套一层极薄组件，
 * React 管生命周期，面板裸 DOM 塞进 ref 容器。
 * ⚠️ ref 必须真的挂到返回元素上：漏了 host.current 恒为 null，effect 第一行就
 * return，槽位注册成功但内容永远空白。
 *
 * @param {object} React 宿主共享模块表里的 React（测试可传桩）
 * @param {{ createPanel?: Function, panelOptions?: object }} [options]
 */
export function createSeatShell(React, options = {}) {
  const makePanel = options.createPanel ?? createPanel
  const className = options.className ?? 'dshh-mount dshh-seat-mount'

  function HarborSeat() {
    const host = React.useRef(null)

    React.useEffect(() => {
      const node = host.current
      if (node === null || node === undefined) {
        report('seat:no-node', { error: 'useRef 未挂到返回元素上' })
        return undefined
      }
      try {
        const panel = makePanel({ lang: detectLang(), ...(options.panelOptions ?? {}) })
        node.append(panel.node)
        report('seat:mounted', { extra: { children: node.childElementCount ?? 1 } })
        return () => {
          try {
            panel.destroy()
          } finally {
            node.replaceChildren()
          }
        }
      } catch (error) {
        report('seat:error', { error: String(error?.stack ?? error?.message ?? error).slice(0, 400) })
        return undefined
      }
    }, [])

    return React.createElement('div', { className, ref: host })
  }

  return HarborSeat
}

/**
 * 把面板注册到这条宿主线提供的那一种席位上。
 *
 * @param {{ get?: (name: string) => unknown } | undefined} ctx
 * @param {{
 *   slots?: object, layout?: object, id?: string, order?: number,
 *   render?: () => unknown, enabled?: () => boolean,
 *   label?: () => string
 * }} [options]
 * @returns {{
 *   kind: 'page' | 'footer' | 'none',
 *   open: () => boolean,
 *   close: () => void,
 *   dispose: () => void
 * }}
 */
export function installSeat(ctx, options = {}) {
  const id = options.id ?? PANEL_ID
  const order = options.order ?? ROW_DEFAULT_ORDER
  const slots = options.slots ?? (typeof ctx?.get === 'function' ? ctx.get('slots') : undefined)
  const layout = options.layout ?? (typeof ctx?.get === 'function' ? ctx.get('layout') : undefined)
  const label = options.label ?? rowLabel
  const enabled = options.enabled ?? (() => true)
  const render = options.render ?? (() => null)
  const kind = seatKindOf(slots)
  const disposers = []

  const mountInto = (seat, meta) => {
    const inject = slots?.inject
    const register = slots?.register
    if (typeof inject !== 'function' || typeof register !== 'function') return
    const off = inject.call(slots, seat, () => {
      // gatedMount：席位重新显示时开关可能已经关了，此时什么都不挂
      if (!enabled()) return undefined
      return register.call(slots, meta, () => render())
    })
    if (typeof off === 'function') disposers.push(off)
  }

  if (kind === 'page') {
    mountInto(MAIN_SEAT, { name: MAIN_SEAT, key: id, locale: PANEL_ID })
    mountInto(ROW_SEAT, { name: ROW_SEAT, id, order, label, locale: PANEL_ID })
  } else if (kind === 'footer') {
    mountInto(FOOTER_SEAT, { name: FOOTER_SEAT, id, order, label, locale: PANEL_ID })
  }

  return {
    kind,
    open() {
      if (kind !== 'page') return false
      return selectPanel(layout, id)
    },
    close() {
      selectPanel(layout, null)
    },
    dispose() {
      while (disposers.length > 0) {
        const off = disposers.pop()
        try {
          off?.()
        } catch {
          // 一个坏 disposer 不能拖住其余的注销
        }
      }
    },
  }
}
