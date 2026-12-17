/**
 * dsh-skill-harbor — dark parity contrast fixes (0.9.92 slice).
 *
 * Dark badge backgrounds, secondary text and borders, token-pair driven, all
 * computed contrast ratios >= 4.5. No raw hex colours.
 */
import { VISUAL, assertNoRawColor } from './tokens.js';

export const DARK_PARITY_STYLE_ID = 'dshh-v2-dark-parity-style';
export const MIN_DARK_CONTRAST = 4.5;

export const DARK_PAIRS = [
  { name: 'badge-ok', foreground: 'var(--dsw-alias-state-success-primary, rgba(134,239,172,.95))', background: 'var(--dsw-alias-state-success-tertiary, rgba(20,44,28,.92))', fg: [134, 239, 172], bg: [20, 44, 28] },
  { name: 'badge-warn', foreground: 'var(--dsw-alias-state-warn-primary, rgba(253,206,134,.95))', background: 'var(--dsw-alias-state-warn-tertiary, rgba(48,36,16,.92))', fg: [253, 206, 134], bg: [48, 36, 16] },
  { name: 'badge-err', foreground: 'var(--dsw-alias-state-error-primary, rgba(252,165,165,.95))', background: 'var(--dsw-alias-state-error-tertiary, rgba(54,22,24,.92))', fg: [252, 165, 165], bg: [54, 22, 24] },
  { name: 'badge-idle', foreground: 'var(--dsw-alias-label-secondary, rgba(190,198,210,.95))', background: 'var(--dsw-alias-bg-module-platform, rgba(34,38,46,.92))', fg: [190, 198, 210], bg: [34, 38, 46] },
  { name: 'secondary-text', foreground: 'var(--dsw-alias-label-secondary, rgba(184,192,204,.92))', background: 'var(--dsw-alias-bg-base, rgba(22,26,34,.98))', fg: [184, 192, 204], bg: [22, 26, 34] },
  { name: 'border', foreground: 'var(--dsw-alias-border-l2, rgba(140,152,172,.55))', background: 'var(--dsw-alias-bg-base, rgba(22,26,34,.98))', fg: [140, 152, 172], bg: [22, 26, 34] },
];

function channel(value) {
  const n = Math.min(255, Math.max(0, value)) / 255;
  return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb) {
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
}

export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const bright = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (bright + 0.05) / (dark + 0.05);
}

export function darkPairFailures(pairs = DARK_PAIRS, min = MIN_DARK_CONTRAST) {
  return pairs.filter((pair) => contrastRatio(pair.fg, pair.bg) < min);
}

function darkRules(prefix) {
  return [
    `${prefix} .dshh-state-ok, ${prefix} .dshh_v2_market_badge[data-tone='ok']{background:var(--dsw-alias-state-success-tertiary, rgba(20,44,28,.92));color:var(--dsw-alias-state-success-primary, rgba(134,239,172,.95))}`,
    `${prefix} .dshh-state-warn, ${prefix} .dshh_v2_market_badge[data-tone='warn']{background:var(--dsw-alias-state-warn-tertiary, rgba(48,36,16,.92));color:var(--dsw-alias-state-warn-primary, rgba(253,206,134,.95))}`,
    `${prefix} .dshh-state-error, ${prefix} .dshh-state-err, ${prefix} .dshh_v2_market_badge[data-tone='err']{background:var(--dsw-alias-state-error-tertiary, rgba(54,22,24,.92));color:var(--dsw-alias-state-error-primary, rgba(252,165,165,.95))}`,
    `${prefix} .dshh-state-unknown, ${prefix} .dshh_v2_market_badge[data-tone='idle']{background:var(--dsw-alias-bg-module-platform, rgba(34,38,46,.92));color:var(--dsw-alias-label-secondary, rgba(190,198,210,.95))}`,
    `${prefix} .dshh-dup-meta, ${prefix} .dshh_v2_skill_meta, ${prefix} .dshh_v2_market_meta{color:var(--dsw-alias-label-secondary, rgba(184,192,204,.92))}`,
    `${prefix} .dshh-row, ${prefix} .dshh_v2_skill_row, ${prefix} .dshh-market-row{border-color:var(--dsw-alias-border-l2, rgba(140,152,172,.55))}`,
  ];
}

export function darkParityCss() {
  const v = VISUAL;
  const rules = [];
  rules.push("[data-theme='dark'], [data-dsh-theme='dark']{color-scheme:dark}");
  rules.push("[data-theme='dark'], [data-dsh-theme='dark']{--dsw-v2-dark-parity:1}");
  rules.push(...darkRules("[data-theme='dark'], [data-dsh-theme='dark']"));
  rules.push(`@media (prefers-color-scheme:dark){${darkRules('').map((rule) => rule.replace(/^\s+/, '')).join('')}}`);
  rules.push(`@media (prefers-reduced-motion:reduce){*{transition-duration:${v.motion.reduce}}}`);
  return assertNoRawColor(rules.join('\n'));
}

export const DARK_PARITY_CSS = darkParityCss();

const injected = new WeakMap();

export function injectDarkParityStyles(doc) {
  const host = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (host === undefined || host === null || typeof host.createElement !== 'function' || !host.head) return () => {};
  let live = injected.get(host);
  if (live === undefined) {
    const node = host.createElement('style');
    node.id = DARK_PARITY_STYLE_ID;
    node.textContent = darkParityCss();
    host.head.appendChild(node);
    live = { node, refs: 0 };
    injected.set(host, live);
  }
  const record = live;
  record.refs += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    record.refs -= 1;
    if (record.refs > 0) return;
    injected.delete(host);
    try {
      const parent = record.node.parentNode;
      if (parent && typeof parent.removeChild === 'function') parent.removeChild(record.node);
    } catch { /* document gone */ }
  };
}
