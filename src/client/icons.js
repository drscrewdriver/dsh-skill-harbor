/**
 * 内联图标（0.9.62 切片）。
 *
 * 为什么不用图标字体/外链：宿主把一批插件的 client 拼进**同一个 classic script**，
 * 外链资源与 @font-face 都不受控；内联 SVG 只吃 `currentColor`，主题色改了自动跟。
 *
 * 三条硬约定：
 * - 每个图形必须带 `viewBox`（没有它任何尺寸缩放都是猜）；
 * - 颜色只写 `currentColor`，不写死色值（浅/暗两套主题共用一份）；
 * - 只做 path 拼接的静态标记，**绝不**出现 `<script>`／事件属性（图标是数据，不是代码）。
 */

export const ICON_SIZE = 16

export const ICON_KEYS = [
  'search',
  'close',
  'refresh',
  'market',
  'shield',
  'budget',
  'layers',
  'check',
  'warn',
  'error',
]

/** key -> 24x24 视图框里的 path 数据。 */
export const HARBOR_ICON_PATHS = {
  search: 'M10 4a6 6 0 104.7 9.7l4.3 4.3 1.4-1.4-4.3-4.3A6 6 0 0010 4zm0 2a4 4 0 110 8 4 4 0 010-8z',
  close: 'M6.4 5L5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z',
  refresh: 'M12 5a7 7 0 016.9 5.8l-2 .3A5 5 0 0012 7a5 5 0 00-5 5h2l-3 4-3-4h2a7 7 0 017-7z',
  market: 'M4 7h16l-1.2 3H5.2zM6 11h12v8H6zm3 2v4h2v-4zm4 0v4h2v-4z',
  shield: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6zm0 2.2L7 7.3v4.7c0 3 2 5.3 5 6.9 3-1.6 5-3.9 5-6.9V7.3z',
  budget: 'M5 13h3v7H5zm5-4h3v11h-3zm5-3h3v14h-3z',
  layers: 'M12 4l8 4-8 4-8-4zm0 8.5l8 4-8 4-8-4z',
  check: 'M9.5 16.2l-3.7-3.7-1.4 1.4 5.1 5.1L20 8.6l-1.4-1.4z',
  warn: 'M12 3l9 16H3zm0 4.6L6.6 17h10.8zM11 10h2v4h-2zm0 5h2v2h-2z',
  error: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 2a7 7 0 110 14 7 7 0 010-14zm-1 3h2v5h-2zm0 6h2v2h-2z',
}

export function hasIcon(key) {
  return Object.prototype.hasOwnProperty.call(HARBOR_ICON_PATHS, key)
}

/**
 * 纯标记：调用方要给 `innerHTML` 或落成字符串时用它。
 * @param {string} key
 * @param {number} [size]
 */
export function iconMarkup(key, size = ICON_SIZE) {
  const d = HARBOR_ICON_PATHS[key]
  if (d === undefined) return ''
  const px = Number.isFinite(size) && size > 0 ? Math.round(size) : ICON_SIZE
  return '<svg viewBox="0 0 24 24" width="' + px + '" height="' + px
    + '" aria-hidden="true" focusable="false"><path fill="currentColor" d="' + d + '"/></svg>'
}

/**
 * DOM 节点版：壳的页签轨要的是节点，不是字符串（字符串得走 innerHTML）。
 * @param {object} doc
 * @param {string} key
 * @param {number} [size]
 */
export function createIcon(doc, key, size = ICON_SIZE) {
  const d = HARBOR_ICON_PATHS[key]
  if (doc === undefined || doc === null || typeof doc.createElement !== 'function' || d === undefined) return null
  const px = Number.isFinite(size) && size > 0 ? Math.round(size) : ICON_SIZE
  const svg = doc.createElement('svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('width', String(px))
  svg.setAttribute('height', String(px))
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  const path = doc.createElement('path')
  path.setAttribute('fill', 'currentColor')
  path.setAttribute('d', d)
  svg.append(path)
  return svg
}
