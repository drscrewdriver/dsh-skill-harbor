/**
 * 窄屏装配（0.9.73 切片）。
 *
 * 面板在侧栏里被拖到 320px 宽时，五页签 + 搜索框 + 列表三列会挤成一条竖线（真机截图见过）。
 * 这里把「窄屏怎么变」写成**可断言的纯函数 + 一段样式串**，而不是散在 render 里的 if：
 *
 * - 外壳根 `container-type: inline-size`：以面板自身宽度为断点，不是窗口宽度 ——
 *   面板在右侧抽屉里时窗口很宽，按 `@media` 判断永远判不到窄屏；
 * - `@container (max-width:640px)` 下：列表转单列、页签转图标轨（文字进 `title`）；
 * - 老宿主可能不支持容器查询（`@supports not (container-type: inline-size)`），
 *   回退到 `@media` 同一套规则，**两条都在样式串里**，测试可同时断言；
 * - 卡片统一 `box-sizing: border-box`，否则窄屏下 padding 会把卡片撑出可视区。
 */

export const RESPONSIVE_ID = 'dsh-skill-harbor-responsive'

export const BREAKPOINT = 640

/**
 * 面板宽度 → 布局模式。宽度不可信（NaN/负/缺失）时按宽屏处理：宁可挤一点，也不要在
 * 宽屏上突然塌成单列。
 * @param {number} width
 * @param {number} [breakpoint]
 * @returns {'narrow' | 'wide'}
 */
export function layoutMode(width, breakpoint = BREAKPOINT) {
  const w = typeof width === 'number' && Number.isFinite(width) ? width : Number.NaN
  const bp = typeof breakpoint === 'number' && Number.isFinite(breakpoint) && breakpoint > 0 ? breakpoint : BREAKPOINT
  if (Number.isNaN(w) || w <= 0) return 'wide'
  return w <= bp ? 'narrow' : 'wide'
}

/** 窄屏时页签只留图标（文字进 title / aria-label），宽屏恢复文字。 */
export function tabRailMode(mode) {
  return mode === 'narrow' ? 'icons' : 'labels'
}

/** 外壳根的类名：宽窄两态互斥，切态只换这一个类。 */
export function rootClass(mode, base = 'dshh-root') {
  const name = typeof base === 'string' && base !== '' ? base : 'dshh-root'
  return mode === 'narrow' ? `${name} dshh-narrow` : name
}

/** 样式串：容器查询 + 老宿主回退（@media）+ 卡片盒模型。 */
export const RESPONSIVE_STYLE = [
  '.dshh-root{container-type:inline-size;}',
  '.dshh-card{box-sizing:border-box;}',
  '@container (max-width:640px){',
  '  .dshh-grid{grid-template-columns:1fr !important;}',
  '  .dshh-tabs .dshh-tab-label{display:none;}',
  '  .dshh-tabs .dshh-tab-icon{display:inline-flex;}',
  '}',
  '@supports not (container-type: inline-size){',
  '  @media (max-width:640px){',
  '    .dshh-grid{grid-template-columns:1fr !important;}',
  '    .dshh-tabs .dshh-tab-label{display:none;}',
  '    .dshh-tabs .dshh-tab-icon{display:inline-flex;}',
  '  }',
  '}',
].join('')

/**
 * 幂等注入：固定 id，二次调用只回读不重写（皮肤/宽度变化不需要重注入）。
 * @param {object} [doc]
 * @returns {() => void} 卸载函数（只移除自己建的那一个 style 节点）
 */
export function injectResponsiveStyles(doc) {
  const target = doc ?? (typeof document !== 'undefined' ? document : undefined)
  if (target === undefined || target === null || typeof target.createElement !== 'function') {
    throw new Error('injectResponsiveStyles: no document (pass doc in a non-browser environment)')
  }
  const existing = typeof target.getElementById === 'function' ? target.getElementById(RESPONSIVE_ID) : null
  if (existing !== null && existing !== undefined) return () => {}
  const style = target.createElement('style')
  style.id = RESPONSIVE_ID
  style.textContent = RESPONSIVE_STYLE
  const head = target.head ?? target.body ?? target.documentElement
  if (head === undefined || head === null || typeof head.append !== 'function') {
    throw new Error('injectResponsiveStyles: no head to attach to')
  }
  head.append(style)
  return () => {
    style.remove?.()
  }
}
