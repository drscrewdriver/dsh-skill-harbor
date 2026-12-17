/**
 * dsh-skill-harbor — installed skills list skin (0.9.88 slice).
 *
 * Row skin (40px, title 13/500, meta 12 tertiary, status badges), batch
 * selection checkbox with pure toggle/count helpers, and their stylesheet.
 */
import { VISUAL, assertNoRawColor } from './tokens.js';

export const SKILLS_SKIN_STYLE_ID = 'dshh-v2-skin-skills-style';

export const SKILLS_SKIN = {
  root: 'dshh_v2_skills',
  row: 'dshh_v2_skill_row',
  selected: 'dshh_v2_skill_row_selected',
  check: 'dshh_v2_skill_check',
  main: 'dshh_v2_skill_main',
  name: 'dshh_v2_skill_name',
  meta: 'dshh_v2_skill_meta',
  badges: 'dshh_v2_skill_badges',
  status: 'dshh_v2_skill_status',
  statusOk: 'dshh_v2_skill_status_ok',
  statusWarn: 'dshh_v2_skill_status_warn',
  statusErr: 'dshh_v2_skill_status_err',
  statusIdle: 'dshh_v2_skill_status_idle',
};

export const SKILL_STATUSES = ['ok', 'warn', 'err', 'idle'];

/** Pure add/remove toggle; never mutates the input selection. */
export function toggleSelection(selected, id) {
  const list = Array.isArray(selected) ? selected.slice() : [...(selected ?? [])];
  const at = list.indexOf(id);
  if (at >= 0) list.splice(at, 1);
  else list.push(id);
  return list;
}

export function selectionCount(selected) {
  if (Array.isArray(selected)) return selected.length;
  if (selected && typeof selected.size === 'number') return selected.size;
  return 0;
}

/** Map a skill row onto a semantic status badge. */
export function skillStatus(skill) {
  const row = skill !== null && typeof skill === 'object' ? skill : {};
  if (row.disabled === true || row.fileState === 'disabled') return { tone: 'idle', key: 'disabled' };
  if (row.fileState === 'linked') return { tone: 'ok', key: 'linked' };
  if (row.fileState === 'provider-file') return { tone: 'idle', key: 'provider' };
  if (row.writable === true) return { tone: 'ok', key: 'writable' };
  return { tone: 'warn', key: 'readonly' };
}

export function statusToneClass(tone) {
  if (tone === 'ok') return `${SKILLS_SKIN.status} ${SKILLS_SKIN.statusOk}`;
  if (tone === 'warn') return `${SKILLS_SKIN.status} ${SKILLS_SKIN.statusWarn}`;
  if (tone === 'err') return `${SKILLS_SKIN.status} ${SKILLS_SKIN.statusErr}`;
  return `${SKILLS_SKIN.status} ${SKILLS_SKIN.statusIdle}`;
}

function skinSkillsEl(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

function appendSkinSkills(parent, child) {
  if (child === null || child === undefined) return;
  if (typeof parent.append === 'function') parent.append(child);
  else parent.appendChild?.(child);
}

export function renderSkillRow(doc, skill, options = {}) {
  const row = skill !== null && typeof skill === 'object' ? skill : {};
  const id = String(row.name ?? row.id ?? '');
  const selected = options.selected === true;
  const wrapper = skinSkillsEl(doc, 'div', `dshh-page-row ${SKILLS_SKIN.row}${selected ? ' ' + SKILLS_SKIN.selected : ''}`);
  wrapper.setAttribute('data-skill', id);
  wrapper.setAttribute('data-selected', selected ? 'true' : 'false');
  const check = skinSkillsEl(doc, 'input', SKILLS_SKIN.check);
  check.setAttribute('type', 'checkbox');
  check.setAttribute('aria-label', id);
  check.checked = selected;
  check.addEventListener?.('change', () => {
    const next = typeof check.checked === 'boolean' ? check.checked : !selected;
    options.onToggle?.(next, id);
  });
  appendSkinSkills(wrapper, check);
  const main = skinSkillsEl(doc, 'button', SKILLS_SKIN.main);
  main.setAttribute('type', 'button');
  const name = skinSkillsEl(doc, 'span', SKILLS_SKIN.name, id);
  appendSkinSkills(main, name);
  const metaBits = [row.source, row.fileState, row.modelInvocable === true ? 'model' : row.modelInvocable === false ? 'hidden' : ''].filter(Boolean);
  const meta = skinSkillsEl(doc, 'span', SKILLS_SKIN.meta, metaBits.join(' · '));
  appendSkinSkills(main, meta);
  main.addEventListener?.('click', () => { options.onOpen?.(row); });
  appendSkinSkills(wrapper, main);
  const badges = skinSkillsEl(doc, 'span', SKILLS_SKIN.badges);
  const status = skillStatus(row);
  const badge = skinSkillsEl(doc, 'span', statusToneClass(status.tone), status.key);
  badge.setAttribute('data-tone', status.tone);
  appendSkinSkills(badges, badge);
  appendSkinSkills(wrapper, badges);
  return wrapper;
}

export function skillsSkinCss() {
  const v = VISUAL;
  const m = v.motion;
  const rules = [];
  const add = (selector, body) => { rules.push(`${selector}{${body}}`); };
  add(`.${SKILLS_SKIN.root}`, 'box-sizing:border-box;min-width:0;container-type:inline-size');
  add(`.${SKILLS_SKIN.root} .dshh-page-row, .${SKILLS_SKIN.row}`, `box-sizing:border-box;display:flex;align-items:center;gap:${v.space[8]};min-height:40px;padding:${v.space[8]} ${v.space[12]};border:1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.2));border-radius:${v.radius.sm};background:var(--dsw-alias-bg-layer-1, transparent);transition:background-color ${m.hover} ${m.easing},box-shadow ${m.hover} ${m.easing}`);
  add(`.${SKILLS_SKIN.root} .dshh-page-row:hover, .${SKILLS_SKIN.row}:hover`, 'background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10))');
  add(`.${SKILLS_SKIN.selected}`, `background:var(--dsw-alias-bg-layer-2, rgba(127,127,127,.10));box-shadow:inset 2px 0 0 var(--dsw-alias-brand-primary, rgba(127,127,127,.6))`);
  add(`.${SKILLS_SKIN.check}`, 'box-sizing:border-box;flex:none;width:16px;height:16px;margin:0;accent-color:var(--dsw-alias-brand-primary, rgba(127,127,127,.6))');
  add(`.${SKILLS_SKIN.main}`, 'box-sizing:border-box;display:flex;flex-direction:column;align-items:flex-start;gap:2px;flex:1 1 auto;min-width:0;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;padding:0');
  add(`.${SKILLS_SKIN.main}:focus-visible`, 'outline:2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary, rgba(127,127,127,.6)));outline-offset:2px');
  add(`.${SKILLS_SKIN.name}`, `font-size:${v.type.base};font-weight:${v.weight.medium};line-height:${v.line.base};color:var(--dsw-alias-label-primary, inherit);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%`);
  add(`.${SKILLS_SKIN.meta}`, `font-size:${v.type.sm};font-weight:${v.weight.regular};line-height:${v.line.sm};color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8));overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%`);
  add(`.${SKILLS_SKIN.badges}`, 'display:inline-flex;align-items:center;gap:' + v.space[4] + ';flex:none');
  add(`.${SKILLS_SKIN.status}`, `box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;min-width:16px;height:18px;padding:0 ${v.space[6]};border-radius:${v.radius.pill};font-size:${v.type.xs};font-weight:${v.weight.medium};line-height:${v.line.xs};white-space:nowrap`);
  add(`.${SKILLS_SKIN.statusOk}`, 'background:var(--dsw-alias-state-success-tertiary, rgba(103,194,58,.14));color:var(--dsw-alias-state-success-primary, rgba(103,194,58,.95))');
  add(`.${SKILLS_SKIN.statusWarn}`, 'background:var(--dsw-alias-state-warn-tertiary, rgba(230,162,60,.14));color:var(--dsw-alias-state-warn-primary, rgba(230,162,60,.95))');
  add(`.${SKILLS_SKIN.statusErr}`, 'background:var(--dsw-alias-state-error-tertiary, rgba(245,108,108,.14));color:var(--dsw-alias-state-error-primary, rgba(245,108,108,.95))');
  add(`.${SKILLS_SKIN.statusIdle}`, 'background:var(--dsw-alias-bg-module-platform, rgba(127,127,127,.08));color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8))');
  rules.push(`@container (max-width:639px){.${SKILLS_SKIN.root} .dshh-page-row, .${SKILLS_SKIN.row}{padding:${v.space[8]}}}`);
  rules.push(`@media (prefers-reduced-motion:reduce){.${SKILLS_SKIN.root} .dshh-page-row, .${SKILLS_SKIN.row}{transition-duration:${m.reduce}}}`);
  return assertNoRawColor(rules.join('\n'));
}

export const SKILLS_SKIN_CSS = skillsSkinCss();

const injected = new WeakMap();

export function injectSkinSkillsStyles(doc) {
  const host = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (host === undefined || host === null || typeof host.createElement !== 'function' || !host.head) return () => {};
  let live = injected.get(host);
  if (live === undefined) {
    const node = host.createElement('style');
    node.id = SKILLS_SKIN_STYLE_ID;
    node.textContent = skillsSkinCss();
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
