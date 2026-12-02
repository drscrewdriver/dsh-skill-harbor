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

export function HarborPanel() {
  const host = React.useRef(null)

  React.useEffect(() => {
    const node = host.current
    if (node === null || node === undefined) return undefined
    // panel 自带 destroy()：清定时器 / 摘事件监听 / 保留 style 标签
    const panel = createPanel({ lang: detectLang() })
    node.append(panel.node)
    return () => {
      try {
        panel.destroy()
      } finally {
        node.replaceChildren()
      }
    }
  }, [])

  return React.createElement('div', { className: 'dshh-mount' })
}
