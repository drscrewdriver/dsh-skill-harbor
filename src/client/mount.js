/**
 * 槽位挂载件。
 *
 * 宿主槽位的 render 必须返回 ReactNode（`packages/client/ui-slots/src/index.ts:16`
 * 直接 import type { ReactNode }）——裸 DOM 节点不能当返回值。所以这里套一层
 * 极薄组件：React 负责生命周期，panel 的裸 DOM 塞进 ref 容器。
 * 宿主切换界面语言时 `<html lang>` 变化会重建 panel（detectLang 优先读它）。
 */
import { React } from './react.js'
import { createPanel } from './panel.js'
import { detectLang, subscribeLangChange } from './lang.js'
import { report } from './diag.js'

/** 挂载裸 DOM 面板，并在宿主语言切换时用新字典重建。 */
function mountLocalePanel(node, makePanel, tag) {
  let panel = null
  let stopped = false
  const mount = () => {
    if (stopped) return
    try {
      panel = makePanel({ lang: detectLang() })
      node.append(panel.node)
      report(tag, { extra: { children: node.childElementCount ?? 1 } })
    } catch (error) {
      panel = null
      report(tag === 'mounted' ? 'error' : 'settings-section:error', { error: String(error?.stack ?? error?.message ?? error).slice(0, 400) })
    }
  }
  mount()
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
}

export function HarborPanel() {
  const host = React.useRef(null)

  React.useEffect(() => {
    const node = host.current
    if (node === null || node === undefined) {
      report('no-node', { error: 'useRef 未挂到返回元素上' })
      return undefined
    }
    return mountLocalePanel(node, options => createPanel(options), 'mounted')
  }, [])

  // ⚠️ ref 必须真的挂到返回的元素上：曾经漏了这一项，host.current 恒为 null，
  // useEffect 第一行就 return → panel 永不挂载，而 slot 注册本身是成功的
  // （宿主 section[data-plugin-config] 存在但内容为空，表现为「设置面不存在」）。
  // F2：容器自身也是高度链一环，内联兜底（宿主样式表被覆盖时仍成立）
  return React.createElement('div', { className: 'dshh-mount', ref: host, style: { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0, width: '100%' } })
}

/**
 * 设置侧栏独立节（R2，照 dsh-browser-cdp 的 settings.section 写法）。
 *
 * 与 HarborPanel 同构：内嵌同一份 createPanel() 裸 DOM 面板。
 * 两处同时挂载会有两份 refresh() 轮询 —— injectStyles 按 CSS_ID 幂等，安全；
 * destroy 由 useEffect cleanup 保证（findings 风险1）。
 * ⚠️ 同样必须挂 ref（rc.6 事故：slot 注册成功 ≠ 面板渲染成功）。
 */
export function HarborSettingsSection() {
  const host = React.useRef(null)

  React.useEffect(() => {
    const node = host.current
    if (node === null || node === undefined) {
      report('settings-section:no-node', { error: 'useRef 未挂到返回元素上' })
      return undefined
    }
    return mountLocalePanel(node, options => createPanel(options), 'settings-section:mounted')
  }, [])

  return React.createElement('div', { className: 'dshh-mount dshh-settings-mount', ref: host })
}
