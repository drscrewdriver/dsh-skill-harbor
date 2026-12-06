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

/**
 * 设置节导航图标（settings.section.icon 槽）。
 *
 * 宿主契约（VERIFIED@0.2.2-rc.5 / 0.2.3-alpha.1）：
 *   `ui-settings-general/src/client/SettingsRoot.tsx` 里
 *   `renderSlot('settings.section.icon', { size: 16, active: row.id === active },
 *            { only: row.id, fallback: navIcon(row.id) })`
 * —— 注册的 `id` 必须等于 `settings.section` 的 id（本插件 = 包名），否则永不渲染；
 * 席位 spec 带 `inline: true`，收的是**组件函数**（宿主自己的 spec 用
 * `function SectionIcon({size, active})` 直接吃 props）。
 *
 * ⚠️ style 必须是**对象**：这里跑的是宿主共享模块表里的真 React，
 * 传字符串 style 在 commit 期行为不可靠（轻则整条丢弃）—— 上一版就是字符串。
 * 图形：罗盘指针（港湾/定向语义），fill 随 currentColor 自适应主题。
 */
export function HarborSettingsIcon(props) {
  const size = typeof props?.size === 'number' && props.size > 0 ? props.size : 16
  const active = props?.active === true
  return React.createElement('span', {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      lineHeight: 0,
      color: active ? 'var(--dshh-accent)' : undefined,
    },
  }, [
    React.createElement('svg', {
      key: 'svg',
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      'aria-hidden': 'true',
    }, [
      React.createElement('path', {
        key: 'p',
        fill: 'currentColor',
        d: 'M12 2a10 10 0 100 20 10 10 0 000-20zm0 2a8 8 0 110 16 8 8 0 010-16zm3.5 4.5l-6.2 2.8a1 1 0 00-.5.5l-2.8 6.2 6.2-2.8a1 1 0 00.5-.5l2.8-6.2zM12 13a1 1 0 110-2 1 1 0 010 2z',
      }),
    ]),
  ])
}
