/**
 * 槽位挂载件。
 *
 * 宿主槽位的 render 必须返回 ReactNode（`packages/client/ui-slots/src/index.ts:16`
 * 直接 import type { ReactNode }）——裸 DOM 节点不能当返回值。所以这里套一层
 * 极薄组件：React 负责生命周期，panel 的裸 DOM 塞进 ref 容器。
 */
import { React } from './react.js'
import { createPanel } from './panel.js'
import { detectLang } from './lang.js'
import { report } from './diag.js'

export function HarborPanel() {
  const host = React.useRef(null)

  React.useEffect(() => {
    const node = host.current
    if (node === null || node === undefined) {
      report('no-node', { error: 'useRef 未挂到返回元素上' })
      return undefined
    }
    try {
      // panel 自带 destroy()：清定时器 / 摘事件监听 / 保留 style 标签
      const panel = createPanel({ lang: detectLang() })
      node.append(panel.node)
      report('mounted', { extra: { children: node.childElementCount ?? 1 } })
      return () => {
        try {
          panel.destroy()
        } finally {
          node.replaceChildren()
        }
      }
    } catch (error) {
      report('error', { error: String(error?.stack ?? error?.message ?? error).slice(0, 400) })
      return undefined
    }
  }, [])

  // ⚠️ ref 必须真的挂到返回的元素上：曾经漏了这一项，host.current 恒为 null，
  // useEffect 第一行就 return → panel 永不挂载，而 slot 注册本身是成功的
  // （宿主 section[data-plugin-config] 存在但内容为空，表现为「设置面不存在」）。
  return React.createElement('div', { className: 'dshh-mount', ref: host })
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
    try {
      const panel = createPanel({ lang: detectLang() })
      node.append(panel.node)
      report('settings-section:mounted', { extra: { children: node.childElementCount ?? 1 } })
      return () => {
        try {
          panel.destroy()
        } finally {
          node.replaceChildren()
        }
      }
    } catch (error) {
      report('settings-section:error', { error: String(error?.stack ?? error?.message ?? error).slice(0, 400) })
      return undefined
    }
  }, [])

  return React.createElement('div', { className: 'dshh-mount dshh-settings-mount', ref: host })
}
