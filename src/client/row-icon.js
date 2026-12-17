/**
 * 港湾图标（0.9.79 切片）：行图标与设置导航图标共用一份 path。
 *
 * 宿主契约（VERIFIED@0.3.0-rc.2）：`sidebar.panellist` 是**行图标** list（16/18px，
 * `ui-sidebar/src/client/PanelIcon.tsx` 把注册项画进行里的 `span.panelGlyph`）。
 * 面板本体只进 `main`，行里只拿 `HarborRowIcon`。
 *
 * ⚠️ style 必须是**对象**：这里跑的是宿主共享模块表里的真 React，
 * 传字符串 style 在 commit 期行为不可靠（轻则整条丢弃）。
 */
import { React } from './react.js'

/**
 * 港湾图形（罗盘指针，fill 随 currentColor 自适应主题）。
 * 行图标与设置导航图标共用一份 path，只有「选中时是否染强调色」不同。
 */
function harborGlyph(props, tonedActive) {
  const size = typeof props?.size === 'number' && props.size > 0 ? props.size : 16
  const active = props?.active === true
  return React.createElement('span', {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      lineHeight: 0,
      color: tonedActive === true && active ? 'var(--dshh-accent)' : undefined,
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
 */
export function HarborSettingsIcon(props) {
  return harborGlyph(props, true)
}

/**
 * 侧栏面板行图标（`sidebar.panellist` 槽）。
 *
 * 宿主契约（VERIFIED@0.3.0-rc.2 真机 DOM）：`ui-sidebar/src/client/PanelIcon.tsx`
 *   `renderSlot('sidebar.panellist', { size: wide ? 16 : 18, active }, { only: id })`
 * 把这条 list 的注册项画进行里的 `span.panelGlyph`（aria-hidden，16/18px）——
 * 它**只是行图标**，行标题由 layout 的面板元数据给。整块面板只能挂 `main` 席位。
 * 颜色不染强调色：行图标跟着行文字色（currentColor），选中态由宿主行样式负责。
 */
export function HarborRowIcon(props) {
  return harborGlyph(props, false)
}
