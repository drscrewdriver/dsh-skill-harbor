/**
 * dsh-skill-harbor — 席位安装（0.9.60 切片）。
 *
 * 这个模块决定「面板到底能不能被看见」：宿主同时给出 `main` + `sidebar.panellist`
 * 时注册一页 + 侧栏一行；只有 footer 动作槽的老线上退回单按钮；两者都没有就什么都不注册
 * （注册进不存在的槽位 = 一条永不渲染的账本记录）。
 *
 * ⚠️ 形态**不能只判一次**：宿主线的 layout/sidebar 在 apply() 之后才声明槽位，
 * 一次判形在真宿主上恒为 `none`（bundle 跑过、`.dshh-` 样式 0 条、侧栏无行）。
 * 所以这里交给 `seat-retry.js` 的 startRetry：立即判一次，未定形才续试，
 * `footer` 是暂定形态，panellist 后到时先拆 footer 再注册整页。
 *
 * 两条宿主契约塑造了这里的写法：
 * - `layout.selectPanel(id)` 在 key 从未注册时**抛错**，所以打开路径要吞掉它并回布尔；
 * - 槽的 mount 回调可能在每次重新显示时再跑，所以 `enabled` 在回调内部读（gatedMount）：
 *   席位隐藏期间关掉开关，回来时挂的就是空。
 *
 * ⚠️ **`sidebar.panellist` 是行图标的 list，不是行内容**（VERIFIED@0.2.3-alpha.2 /
 * 0.3.0-rc.2 真机）：宿主 `ui-sidebar/src/client/PanelIcon.tsx` 用
 * `renderSlot('sidebar.panellist', { size: wide ? 16 : 18, active }, { only: id })`
 * 把这条 list 的注册项画进 `span.panelGlyph`（aria-hidden，16/18px）；行标题来自
 * layout 的面板元数据，与这条 list 无关。0.9.78 及更早把**整块面板**注册进这条 list，
 * 真机上侧栏行被撑成一堆面板内容（行实测 258×541，而正常行 32px）。
 * 所以：`render` 只进 `main` 席位，行只拿 `renderRow`（一个图标）。
 *
 * ⚠️ 本模块**不** import `react`（宿主共享模块表里的那个）：react 只在
 * `src/client/react.js` 取一次，且 `node --test` 解析不到裸模块名。
 * React 包裹壳因此是工厂 `createSeatShell(React)`：传真 React 得真组件，
 * 传桩 React 得可在 Node 里断言 ref/清理行为的同一份组件代码。
 */
import { createPanel } from './panel.js'
import { detectLang, subscribeLangChange } from './lang.js'
import { LOCALES } from './locales.js'
import { report } from './diag.js'
import { startRetry } from './seat-retry.js'
import { liveService, specReader } from './seat-host.js'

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
  // 形态由 seat-host.js 归一：specDynamic 与 spec 两种线都认（0.3.0-rc.2 只有 spec）
  const spec = specReader(slots)
  if (spec === null) return 'none'
  const hasMain = spec(MAIN_SEAT) !== undefined
  const hasRow = spec(ROW_SEAT) !== undefined
  if (hasMain && hasRow) return 'page'
  if (spec(FOOTER_SEAT) !== undefined) return 'footer'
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
      let panel = null
      let stopped = false
      const mount = () => {
        if (stopped) return
        try {
          panel = makePanel({ lang: detectLang(), ...(options.panelOptions ?? {}) })
          node.append(panel.node)
          report('seat:mounted', { extra: { children: node.childElementCount ?? 1 } })
        } catch (error) {
          panel = null
          report('seat:error', { error: String(error?.stack ?? error?.message ?? error).slice(0, 400) })
        }
      }
      mount()
      // 宿主切换语言会更新 <html lang>：拆掉旧面板、按新字典重建（状态随 panel 重置）。
      const off = subscribeLangChange(() => {
        const old = panel
        panel = null
        try { old?.destroy() } catch { /* ignore */ }
        try { node.replaceChildren() } catch { /* ignore */ }
        mount()
      })
      return () => {
        stopped = true
        off()
        try { panel?.destroy() } catch { /* ignore */ }
        try { node.replaceChildren() } catch { /* ignore */ }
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
 *   render?: () => unknown, renderRow?: (props: object) => unknown,
 *   enabled?: () => boolean,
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
  // 每次判形/开合都重读：slots/layout 可能在 apply() 之后才发布
  const slotsOf = () => liveService(ctx, options.slots, 'slots')
  const layoutOf = () => liveService(ctx, options.layout, 'layout')
  const label = options.label ?? rowLabel
  const enabled = options.enabled ?? (() => true)
  const render = options.render ?? (() => null)
  // 行图标：宿主把 `{ size, active }` 作为 props 交给注册函数，必须原样透传
  const renderRow = options.renderRow ?? (() => null)

  let kind = 'none'
  let teardown = null

  const clearMounts = () => {
    const off = teardown
    teardown = null
    if (typeof off !== 'function') return
    try {
      off()
    } catch {
      // 一个坏 disposer 不能拖住其余席位的注销
    }
  }

  const mountInto = (slots, seat, meta, local, component) => {
    const inject = slots?.inject
    const register = slots?.register
    if (typeof inject !== 'function' || typeof register !== 'function') return
    const off = inject.call(slots, seat, () => {
      // gatedMount：席位重新显示时开关可能已经关了，此时什么都不挂
      if (!enabled()) return undefined
      // props 透传：行图标槽的 `{ size, active }` 丢了就画不出图标，只能往行里塞内容
      return register.call(slots, meta, (props) => component(props))
    })
    if (typeof off === 'function') local.push(off)
  }

  const mount = (slots, next, local) => {
    if (next === 'page') {
      mountInto(slots, MAIN_SEAT, { name: MAIN_SEAT, key: id, locale: PANEL_ID }, local, render)
      mountInto(slots, ROW_SEAT, { name: ROW_SEAT, id, order, label, locale: PANEL_ID }, local, renderRow)
      return
    }
    mountInto(slots, FOOTER_SEAT, { name: FOOTER_SEAT, id, order, label, locale: PANEL_ID }, local, render)
  }

  /** 重读一次形态；返回 true 表示已经没有要等的了。 */
  const applyShape = () => {
    const slots = slotsOf()
    const next = seatKindOf(slots)
    if (next !== kind) {
      clearMounts()
      kind = next
      if (next === 'page' || next === 'footer') {
        const local = []
        mount(slots, next, local)
        teardown = () => {
          while (local.length > 0) {
            const off = local.pop()
            try {
              off?.()
            } catch {
              // 一个坏 disposer 不能拖住其余的注销
            }
          }
        }
      }
    }
    // page 是终态（主页面 + 侧栏行都已注册）；footer/none 继续按预算复查
    return kind === 'page'
  }

  const retry = startRetry(
    { attempts: options.attempts, retryMs: options.retryMs, schedule: options.schedule, cancel: options.cancel },
    applyShape,
  )

  return {
    get kind() {
      return kind
    },
    open() {
      if (kind !== 'page') return false
      return selectPanel(layoutOf(), id)
    },
    close() {
      selectPanel(layoutOf(), null)
    },
    dispose() {
      retry.stop()
      clearMounts()
    },
  }
}
