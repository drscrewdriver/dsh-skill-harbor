/**
 * dsh-skill-harbor — unified icon set (0.9.93 slice).
 *
 * 16/18/20 sized SVGs on a shared 24 viewBox using currentColor; no raw hex
 * or hardcoded fill colours.
 */
import { assertNoRawColor } from './tokens.js';

export const ICON_VIEWBOX = '0 0 24 24';
export const ICON_SIZES = [16, 18, 20];

/** Stroke path data for the unified set (all drawn on 0 0 24 24). */
export const ICONS = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  refresh: 'M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12l4 4L19 6',
  alert: 'M12 4l9 16H3zM12 10v5M12 18h.01',
  link: 'M10 14a4 4 0 0 1 0-6l2-2a4 4 0 0 1 6 6l-1 1M14 10a4 4 0 0 1 0 6l-2 2a4 4 0 0 1-6-6l1-1',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  download: 'M12 4v10M8 10l4 4 4-4M5 20h14',
};

export const ICON_NAMES = Object.keys(ICONS);

export function iconSize(size) {
  return ICON_SIZES.includes(size) ? size : 16;
}

export function iconMarkup(name, size = 16) {
  const key = Object.prototype.hasOwnProperty.call(ICONS, name) ? name : 'alert';
  const s = iconSize(size);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="${ICON_VIEWBOX}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[key]}"/></svg>`;
}

export function renderIcon(doc, name, size = 16) {
  const svg = typeof doc?.createElementNS === 'function' ? doc.createElementNS('http://www.w3.org/2000/svg', 'svg') : navCreate(doc, 'svg');
  const s = iconSize(size);
  svg.setAttribute('width', String(s));
  svg.setAttribute('height', String(s));
  svg.setAttribute('viewBox', ICON_VIEWBOX);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const path = typeof doc?.createElementNS === 'function' ? doc.createElementNS('http://www.w3.org/2000/svg', 'path') : navCreate(doc, 'path');
  const key = Object.prototype.hasOwnProperty.call(ICONS, name) ? name : 'alert';
  path.setAttribute('d', ICONS[key]);
  if (typeof svg.appendChild === 'function') svg.appendChild(path);
  else if (typeof svg.append === 'function') svg.append(path);
  return svg;
}

function navCreate(doc, tag) {
  return doc.createElement(tag);
}

export function iconCss() {
  return [
    '.dshh_v2_icon{display:inline-block;flex:none;color:currentColor;stroke:currentColor}',
    '.dshh_v2_icon_16{width:16px;height:16px}',
    '.dshh_v2_icon_18{width:18px;height:18px}',
    '.dshh_v2_icon_20{width:20px;height:20px}',
  ].join('\n');
}

export function assertIconClean() {
  const svg = iconMarkup('search', 16);
  assertNoRawColor(svg);
  if (/#[0-9a-f]{3,8}\b/i.test(svg)) throw new Error('icon contains raw hex');
  const fill = /fill="([^"]*)"/i.exec(svg)?.[1] ?? '';
  if (!(fill === 'none' || fill === 'currentColor')) throw new Error('icon has hardcoded fill');
  return true;
}
