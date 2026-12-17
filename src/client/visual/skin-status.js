/**
 * dsh-skill-harbor — status bar skin (0.9.90 slice).
 *
 * Three-tile status bar (gateway / listener / budget) with severity-driven
 * left border tones from a single mapping table.
 */
import { VISUAL, assertNoRawColor } from './tokens.js';

export const SKIN_STATUS_STYLE_ID = 'dshh-v2-skin-status-style';

export const SKIN_STATUS = {
  root: 'dshh_v2_status',
  tile: 'dshh_v2_status_tile',
};

/** Severity -> tone mapping table (single source for CSS and data-tone). */
export const SEVERITY_TONE_TABLE = {
  ok: { tone: 'ok', rank: 0, border: 'var(--dsw-alias-state-success-primary, rgba(103,194,58,.95))' },
  warn: { tone: 'warn', rank: 1, border: 'var(--dsw-alias-state-warn-primary, rgba(230,162,60,.95))' },
  error: { tone: 'err', rank: 2, border: 'var(--dsw-alias-state-error-primary, rgba(245,108,108,.95))' },
  unknown: { tone: 'idle', rank: 3, border: 'var(--dsw-alias-border-l2, rgba(127,127,127,.35))' },
};

export function severityTone(state) {
  const entry = SEVERITY_TONE_TABLE[state];
  return entry ? entry.tone : SEVERITY_TONE_TABLE.unknown.tone;
}

export function severityRank(state) {
  const entry = SEVERITY_TONE_TABLE[state];
  return entry ? entry.rank : SEVERITY_TONE_TABLE.unknown.rank;
}

export function statusSkinCss() {
  const v = VISUAL;
  const m = v.motion;
  const rules = [];
  const add = (selector, body) => { rules.push(`${selector}{${body}}`); };
  add('.dshh-status-bar', `box-sizing:border-box;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:${v.space[8]};min-width:0;container-type:inline-size`);
  add('.dshh-status-tile', `box-sizing:border-box;display:flex;flex-direction:column;align-items:flex-start;gap:${v.space[2]};min-height:56px;padding:${v.space[8]} ${v.space[12]};border:1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.2));border-left-width:3px;border-radius:${v.radius.sm};background:var(--dsw-alias-bg-layer-1, transparent);transition:background-color ${m.hover} ${m.easing}`);
  add('.dshh-status-tile:hover', 'background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10))');
  add('.dshh-status-tile[data-tone="ok"]', 'border-left-color:var(--dsw-alias-state-success-primary, rgba(103,194,58,.95))');
  add('.dshh-status-tile[data-tone="warn"]', 'border-left-color:var(--dsw-alias-state-warn-primary, rgba(230,162,60,.95))');
  add('.dshh-status-tile[data-tone="err"]', 'border-left-color:var(--dsw-alias-state-error-primary, rgba(245,108,108,.95))');
  add('.dshh-status-tile[data-tone="idle"]', 'border-left-color:var(--dsw-alias-border-l2, rgba(127,127,127,.35))');
  add('.dshh-status-label', `font-size:${v.type.sm};line-height:${v.line.sm};color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8))`);
  add('.dshh-status-value', `font-size:${v.type.base};font-weight:${v.weight.medium};line-height:${v.line.base};color:var(--dsw-alias-label-primary, inherit)`);
  add('.dshh-status-stale', `font-size:${v.type.sm};line-height:${v.line.sm};color:var(--dsw-alias-state-warn-primary, rgba(230,162,60,.95))`);
  rules.push(`@container (max-width:639px){.dshh-status-bar{grid-template-columns:1fr}}`);
  rules.push(`@supports not (container-type:inline-size){@media (max-width:639px){.dshh-status-bar{grid-template-columns:1fr}}}`);
  rules.push(`@media (prefers-reduced-motion:reduce){.dshh-status-tile{transition-duration:${m.reduce}}}`);
  return assertNoRawColor(rules.join('\n'));
}

export const STATUS_SKIN_CSS = statusSkinCss();

const injected = new WeakMap();

export function injectSkinStatusStyles(doc) {
  const host = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (host === undefined || host === null || typeof host.createElement !== 'function' || !host.head) return () => {};
  let live = injected.get(host);
  if (live === undefined) {
    const node = host.createElement('style');
    node.id = SKIN_STATUS_STYLE_ID;
    node.textContent = statusSkinCss();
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
