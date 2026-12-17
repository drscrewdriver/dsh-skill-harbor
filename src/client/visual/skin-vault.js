/**
 * dsh-skill-harbor — vault matrix skin (0.9.89 slice).
 *
 * Matrix density, cell hover hints/tooltips, legend and pure coordinate helpers.
 */
import { VISUAL, assertNoRawColor } from './tokens.js';

export const SKIN_VAULT_STYLE_ID = 'dshh-v2-skin-vault-style';

export const SKIN_VAULT = {
  legend: 'dshh_v2_vault_legend',
  legendItem: 'dshh_v2_vault_legend_item',
  legendDot: 'dshh_v2_vault_legend_dot',
  toneOk: 'dshh_v2_vault_tone_ok',
  tonePlain: 'dshh_v2_vault_tone_plain',
  toneUnknown: 'dshh_v2_vault_tone_unknown',
};

export function vaultCellTone(state) {
  if (state === 'present') return 'ok';
  if (state === 'missing') return 'plain';
  return 'unknown';
}

/** Pure index -> grid coordinate; columns < 1 is treated as one column. */
export function matrixCoord(index, columns) {
  const cols = typeof columns === 'number' && Number.isFinite(columns) && columns > 0 ? Math.floor(columns) : 1;
  const idx = typeof index === 'number' && Number.isFinite(index) && index > 0 ? Math.floor(index) : 0;
  return { row: Math.floor(idx / cols), col: idx % cols };
}

export function cellLegend() {
  return [
    { state: 'present', tone: 'ok', label: '已有' },
    { state: 'missing', tone: 'plain', label: '缺失' },
    { state: 'unknown', tone: 'unknown', label: '未知' },
  ];
}

function skinVaultEl(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

function appendSkinVault(parent, child) {
  if (child === null || child === undefined) return;
  if (typeof parent.append === 'function') parent.append(child);
  else parent.appendChild?.(child);
}

export function renderVaultLegend(doc) {
  const legend = skinVaultEl(doc, 'div', SKIN_VAULT.legend);
  for (const item of cellLegend()) {
    const entry = skinVaultEl(doc, 'span', SKIN_VAULT.legendItem);
    entry.setAttribute('data-state', item.state);
    const dot = skinVaultEl(doc, 'span', `${SKIN_VAULT.legendDot} ${SKIN_VAULT['tone' + item.tone[0].toUpperCase() + item.tone.slice(1)]}`);
    appendSkinVault(entry, dot);
    appendSkinVault(entry, skinVaultEl(doc, 'span', '', item.label));
    appendSkinVault(legend, entry);
  }
  return legend;
}

export function vaultSkinCss() {
  const v = VISUAL;
  const m = v.motion;
  const rules = [];
  const add = (selector, body) => { rules.push(`${selector}{${body}}`); };
  add('.dshh-vlt-matrix', 'border-collapse:separate;border-spacing:4px;min-width:0');
  add('.dshh-vlt-cell', `box-sizing:border-box;min-width:48px;min-height:32px;padding:6px 8px;border:1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.2));border-radius:${v.radius.sm};font-size:${v.type.sm};line-height:${v.line.sm};text-align:center;transition:background-color ${m.hover} ${m.easing},box-shadow ${m.hover} ${m.easing}`);
  add('.dshh-vlt-cell:hover', `background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10));box-shadow:${v.elevation.e1}`);
  add('.dshh-vlt-cell[data-state="present"]', 'background:var(--dsw-alias-state-success-tertiary, rgba(103,194,58,.14));color:var(--dsw-alias-state-success-primary, rgba(103,194,58,.95))');
  add('.dshh-vlt-cell[data-state="missing"]', 'background:var(--dsw-alias-bg-module-platform, rgba(127,127,127,.08));color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8))');
  add('.dshh-vlt-cell[data-state="unknown"]', 'background:var(--dsw-alias-bg-layer-2, rgba(127,127,127,.06));color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9))');
  add('.dshh-vlt-row:hover', 'background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.06))');
  add('.dshh-vlt-sticky', 'position:sticky;left:0;z-index:1;background:var(--dsw-alias-bg-base, transparent)');
  add(`.${SKIN_VAULT.legend}`, `display:flex;flex-wrap:wrap;align-items:center;gap:${v.space[8]};font-size:${v.type.sm};line-height:${v.line.sm};color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9))`);
  add(`.${SKIN_VAULT.legendItem}`, 'display:inline-flex;align-items:center;gap:' + v.space[4]);
  add(`.${SKIN_VAULT.legendDot}`, `box-sizing:border-box;display:inline-block;width:8px;height:8px;border-radius:${v.radius.pill}`);
  add(`.${SKIN_VAULT.toneOk}`, 'background:var(--dsw-alias-state-success-primary, rgba(103,194,58,.95))');
  add(`.${SKIN_VAULT.tonePlain}`, 'background:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8))');
  add(`.${SKIN_VAULT.toneUnknown}`, 'background:var(--dsw-alias-border-l2, rgba(127,127,127,.35))');
  rules.push(`@media (max-width:639px){.dshh-vlt-cell{padding:4px 6px;min-width:40px}}`);
  rules.push(`@media (prefers-reduced-motion:reduce){.dshh-vlt-cell{transition-duration:${m.reduce}}}`);
  return assertNoRawColor(rules.join('\n'));
}

export const VAULT_SKIN_CSS = vaultSkinCss();

const injected = new WeakMap();

export function injectSkinVaultStyles(doc) {
  const host = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (host === undefined || host === null || typeof host.createElement !== 'function' || !host.head) return () => {};
  let live = injected.get(host);
  if (live === undefined) {
    const node = host.createElement('style');
    node.id = SKIN_VAULT_STYLE_ID;
    node.textContent = vaultSkinCss();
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
