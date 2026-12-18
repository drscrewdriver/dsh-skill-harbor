/**
 * dsh-skill-harbor — skill market skin (0.9.87 slice).
 *
 * Card grid for the market: header count + sort segment, category pills, 3/2/1
 * column grid, cards with a letter block / 15-600 name / badges / 2-line
 * description / install button / 4px progress. Progress values clamp to 0-100
 * and update only the card they belong to. Loading/error/empty branches are
 * explicit.
 */
import { VISUAL, assertNoRawColor } from './tokens.js';
import { CARD_METRICS, cardHeight } from './card.js';
import { marketGridRules } from './skin-market-grid.js';
import { pickLocalized } from './skin-market-i18n.js';

export const SKIN_MARKET_STYLE_ID = 'dshh-v2-skin-market-style';

export const SKIN_MARKET = {
  root: 'dshh_v2_market',
  head: 'dshh_v2_market_head',
  count: 'dshh_v2_market_count',
  sort: 'dshh_v2_market_sort',
  chips: 'dshh_v2_market_chips',
  chip: 'dshh_v2_market_chip',
  grid: 'dshh_v2_market_grid',
  card: 'dshh_v2_market_card',
  letter: 'dshh_v2_market_letter',
  name: 'dshh_v2_market_name',
  meta: 'dshh_v2_market_meta',
  badges: 'dshh_v2_market_badges',
  desc: 'dshh_v2_market_desc',
  install: 'dshh_v2_market_install',
  actions: 'dshh_v2_market_actions',
  detail: 'dshh_v2_market_detail',
  state: 'dshh_v2_market_state',
  stateText: 'dshh_v2_market_state_text',
  skeleton: 'dshh_v2_market_skeleton',
  progress: 'dshh_v2_market_progress',
  bar: 'dshh_v2_market_bar',
  empty: 'dshh_v2_market_empty',
};

export const MARKET_VIEW_STATES = ['loading', 'error', 'empty', 'ready'];
export const MARKET_SORTS = ['name', 'source', 'audit'];

function skinMarketText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function marketViewState(state = {}) {
  const entries = Array.isArray(state.entries) ? state.entries : [];
  if (state.loading === true && entries.length === 0) return 'loading';
  if (state.error !== null && state.error !== undefined && state.error !== '' && entries.length === 0) return 'error';
  if (entries.length === 0) return 'empty';
  return 'ready';
}

/** Clamp a progress value to an integer 0..100 (bad input becomes 0). */
export function clampProgress(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function letterOf(entry) {
  const name = skinMarketText(entry?.displayName) || skinMarketText(entry?.name) || '?';
  return name.slice(0, 1).toUpperCase();
}

export function sortEntries(entries, sortKey = 'name', direction = 'asc') {
  const list = Array.isArray(entries) ? entries.slice() : [];
  const key = MARKET_SORTS.includes(sortKey) ? sortKey : 'name';
  const sign = direction === 'desc' ? -1 : 1;
  const valueOf = (entry) => {
    if (key === 'source') return skinMarketText(entry?.sourceLabel) || skinMarketText(entry?.sourceId);
    if (key === 'audit') return skinMarketText(entry?.auditVerdict);
    return skinMarketText(entry?.displayName) || skinMarketText(entry?.name);
  };
  return list.sort((a, b) => sign * valueOf(a).localeCompare(valueOf(b)));
}

/** Category pill models: one per source, with the count of entries. */
export function categoryChips(entries) {
  const counts = new Map();
  for (const entry of Array.isArray(entries) ? entries : []) {
    const key = skinMarketText(entry?.sourceId) || 'all';
    const label = skinMarketText(entry?.sourceLabel) || key;
    const current = counts.get(key);
    if (current) current.count += 1;
    else counts.set(key, { key, label, count: 1 });
  }
  return [...counts.values()];
}

function skinMarketMk(doc, tag, className, textValue) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (textValue !== undefined) node.textContent = String(textValue);
  return node;
}

export function renderMarketHeader(doc, options = {}) {
  const head = skinMarketMk(doc, 'div', SKIN_MARKET.head);
  const count = skinMarketMk(doc, 'span', SKIN_MARKET.count, String(options.count ?? 0));
  count.setAttribute('data-count', String(options.count ?? 0));
  head.append(count);
  const sort = skinMarketMk(doc, 'select', SKIN_MARKET.sort);
  sort.setAttribute('aria-label', options.sortLabel ?? 'sort');
  for (const key of MARKET_SORTS) {
    const label = options.sortLabels?.[key] ?? key;
    const option = skinMarketMk(doc, 'option', '', label);
    option.setAttribute('value', key);
    if (key === (options.sortKey ?? 'name')) option.setAttribute('selected', 'selected');
    sort.append(option);
  }
  sort.addEventListener?.('change', () => {
    const key = sort.value ?? sort.options?.[sort.selectedIndex]?.value ?? 'name';
    options.onSort?.(key, options.direction ?? 'asc');
  });
  head.append(sort);
  return head;
}

export function renderCategoryRow(doc, options = {}) {
  const row = skinMarketMk(doc, 'div', SKIN_MARKET.chips);
  const active = options.active ?? 'all';
  const chips = [{ key: 'all', label: options.allLabel ?? 'all', count: options.total ?? 0 }, ...(options.chips ?? [])];
  for (const chip of chips) {
    const node = skinMarketMk(doc, 'button', SKIN_MARKET.chip);
    node.setAttribute('type', 'button');
    node.setAttribute('aria-pressed', chip.key === active ? 'true' : 'false');
    node.setAttribute('data-chip', chip.key);
    node.textContent = `${chip.label} (${chip.count})`;
    node.addEventListener?.('click', () => { options.onPick?.(chip.key); });
    row.append(node);
  }
  return row;
}

function skinMarketCardBadge(doc, label, tone) {
  const badge = skinMarketMk(doc, 'span', 'dshh_v2_market_badge');
  badge.setAttribute('data-tone', tone ?? 'idle');
  badge.textContent = label;
  return badge;
}

export function renderMarketCards(doc, entries, handlers = {}) {
  const grid = skinMarketMk(doc, 'div', SKIN_MARKET.grid);
  for (const rawEntry of Array.isArray(entries) ? entries : []) {
    const entry = pickLocalized(rawEntry, handlers.lang ?? 'zh');
    const letter = skinMarketMk(doc, 'span', SKIN_MARKET.letter, letterOf(entry));
    letter.setAttribute('aria-hidden', 'true');
    const card = skinMarketMk(doc, 'div', SKIN_MARKET.card);
    card.setAttribute('data-id', skinMarketText(entry?.id) || skinMarketText(entry?.name));
    card.setAttribute('data-letter', letterOf(entry));
    card.append(letter);
    const name = skinMarketMk(doc, 'strong', SKIN_MARKET.name, skinMarketText(entry?.displayName) || skinMarketText(entry?.name));
    card.append(name);
    card.append(skinMarketMk(doc, 'span', SKIN_MARKET.meta, [skinMarketText(entry?.name), skinMarketText(entry?.sourceLabel)].filter(Boolean).join(' @ ')));
    const badges = skinMarketMk(doc, 'div', SKIN_MARKET.badges);
    const verdict = skinMarketText(entry?.auditVerdict);
    if (verdict !== '') badges.append(skinMarketCardBadge(doc, verdict, verdict === 'allow' ? 'ok' : verdict === 'block' ? 'err' : 'warn'));
    if (entry?.installed) badges.append(skinMarketCardBadge(doc, entry.installed.stale === true ? 'update' : 'installed', entry.installed.stale === true ? 'warn' : 'ok'));
    card.append(badges);
    card.append(skinMarketMk(doc, 'p', SKIN_MARKET.desc, skinMarketText(entry?.description)));
    const install = skinMarketMk(doc, 'button', SKIN_MARKET.install, handlers.installLabel ?? '预览安装');
    install.setAttribute('type', 'button');
    install.setAttribute('data-installable', entry?.installed ? 'false' : 'true');
    if (entry?.installed) install.setAttribute('disabled', 'disabled');
    install.addEventListener?.('click', () => { handlers.preview?.(skinMarketText(entry?.id) || skinMarketText(entry?.name)); });
    card.append(install);
    const progress = skinMarketMk(doc, 'div', SKIN_MARKET.progress);
    progress.setAttribute('role', 'progressbar');
    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', '100');
    const start = clampProgress(entry?.progress ?? 0);
    progress.setAttribute('aria-valuenow', String(start));
    const bar = skinMarketMk(doc, 'div', SKIN_MARKET.bar);
    bar.setAttribute('data-role', 'progress-bar');
    bar.style = bar.style ?? {};
    bar.style.width = `${start}%`;
    progress.append(bar);
    card.append(progress);
    grid.append(card);
  }
  return grid;
}

/** Update only the progress bar inside one card; returns the clamped value. */
export function updateCardProgress(card, value) {
  const clamped = clampProgress(value);
  if (card === null || card === undefined) return clamped;
  card.setAttribute?.('data-progress', String(clamped));
  const bar = skinMarketFindBar(card);
  if (bar !== null && bar !== undefined) {
    bar.style = bar.style ?? {};
    bar.style.width = `${clamped}%`;
    if (bar.setAttribute) bar.setAttribute('aria-valuenow', String(clamped));
  }
  return clamped;
}

function skinMarketFindBar(node) {
  if (node === null || node === undefined) return null;
  if (node.getAttribute?.('data-role') === 'progress-bar') return node;
  for (const child of node.children ?? []) {
    const found = skinMarketFindBar(child);
    if (found !== null) return found;
  }
  return null;
}

export function renderMarketView(doc, state = {}, handlers = {}) {
  const kind = marketViewState(state);
  if (kind !== 'ready') {
    const box = skinMarketMk(doc, 'div', SKIN_MARKET.empty);
    box.setAttribute('data-state', kind);
    if (kind === 'loading') box.textContent = handlers.loadingLabel ?? '…';
    else if (kind === 'error') box.textContent = skinMarketText(state.error);
    else box.textContent = handlers.emptyLabel ?? '—';
    return box;
  }
  return renderMarketCards(doc, state.entries, handlers);
}

export function marketSkinCss() {
  const v = VISUAL;
  const m = v.motion;
  const rules = [];
  const add = (selector, body) => { rules.push(`${selector}{${body}}`); };
  add(`.${SKIN_MARKET.root}`, 'box-sizing:border-box;min-width:0;width:100%;display:flex;flex-direction:column;gap:12px;container-type:inline-size');
  add(`.${SKIN_MARKET.head}`, `display:flex;align-items:center;gap:${v.space[8]};min-width:0`);
  add(`.${SKIN_MARKET.count}`, `font-size:${v.type.sm};font-weight:${v.weight.medium};line-height:${v.line.sm};color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9))`);
  add(`.${SKIN_MARKET.sort}`, `box-sizing:border-box;height:28px;padding:0 ${v.space[8]};border:1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.35));border-radius:${v.radius.sm};background:var(--dsw-alias-bg-layer-2, rgba(127,127,127,.06));color:var(--dsw-alias-label-primary, inherit);font:inherit;font-size:${v.type.sm}`);
  add(`.${SKIN_MARKET.chips}`, `display:flex;flex-wrap:wrap;align-items:center;gap:${v.space[6]};min-width:0`);
  add(`.${SKIN_MARKET.chip}`, `box-sizing:border-box;display:inline-flex;align-items:center;height:24px;padding:0 ${v.space[8]};border:1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.35));border-radius:${v.radius.pill};background:var(--dsw-alias-bg-layer-2, rgba(127,127,127,.06));color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9));font:inherit;font-size:${v.type.sm};line-height:${v.line.sm};cursor:pointer;white-space:nowrap;transition:background-color ${m.hover} ${m.easing},box-shadow ${m.hover} ${m.easing}`);
  add(`.${SKIN_MARKET.chip}:hover`, 'background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10))');
  add(`.${SKIN_MARKET.chip}[aria-pressed='true']`, 'color:var(--dsw-alias-label-primary, inherit);font-weight:' + v.weight.semibold + ';box-shadow:inset 0 0 0 1px var(--dsw-alias-button-ghost-active-border, transparent)');
  add(`.${SKIN_MARKET.chip}:focus-visible`, 'outline:2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary, rgba(127,127,127,.6)));outline-offset:2px');
  const gridRules = marketGridRules({ SKIN_MARKET, v });
  rules.push(...gridRules.base);
  add(`.${SKIN_MARKET.root} .dshh-market-row, .${SKIN_MARKET.card}`, [
    'box-sizing:border-box;position:relative;display:grid;grid-template-columns:36px minmax(0,1fr);column-gap:12px;row-gap:8px;grid-template-rows:auto auto auto auto minmax(0,1fr) auto',
    `min-height:${cardHeight()}px;padding:${CARD_METRICS.paddingY}px ${CARD_METRICS.paddingX}px;border:1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.2));border-radius:${CARD_METRICS.radius};background:var(--dsw-alias-bg-layer-1, transparent)`,

    `transition:background-color ${m.hover} ${m.easing},box-shadow ${m.hover} ${m.easing},border-color ${m.hover} ${m.easing}`,
  ].join(';') + ';');
  add(`.${SKIN_MARKET.root} .dshh-market-row:hover, .${SKIN_MARKET.card}:hover`, `background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10));box-shadow:${v.elevation.e1};border-color:var(--dsw-alias-border-l2, rgba(127,127,127,.35))`);
  add(`.${SKIN_MARKET.root} .dshh-market-row::before`, `content:attr(data-letter);grid-column:1;grid-row:1 / span 2;align-self:start;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;border-radius:${v.radius.md};background:var(--dsw-alias-bg-module-platform, rgba(127,127,127,.10));color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9));font-size:${v.type.md};font-weight:${v.weight.semibold};line-height:${v.line.md}`);
  add(`.${SKIN_MARKET.letter}`, `box-sizing:border-box;grid-column:1;grid-row:1 / span 2;align-self:start;display:inline-flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;border-radius:${v.radius.md};background:var(--dsw-alias-bg-module-platform, rgba(127,127,127,.10));color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9));font-size:${v.type.md};font-weight:${v.weight.semibold};line-height:${v.line.md}`);
  add(`.${SKIN_MARKET.root} .dshh-market-name strong, .${SKIN_MARKET.name}`, `grid-column:2;grid-row:1;align-self:end;margin:0;font-size:${v.type.md};font-weight:${v.weight.semibold};line-height:${v.line.md};color:var(--dsw-alias-label-primary, inherit);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%`);
  add(`.${SKIN_MARKET.meta}`, `grid-column:2;grid-row:2;align-self:start;font-size:${v.type.sm};line-height:${v.line.sm};color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8));min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%`);
  add(`.${SKIN_MARKET.root} .dshh-market-badges, .${SKIN_MARKET.badges}`, `grid-column:1/-1;grid-row:4;display:flex;flex-wrap:wrap;align-items:center;gap:${v.space[4]}`);
  add(`.${SKIN_MARKET.root} .dshh-market-desc, .${SKIN_MARKET.desc}`, `grid-column:1/-1;grid-row:3;margin:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:${v.type.base};line-height:${v.line.base};color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9))`);
  add(`.${SKIN_MARKET.install}`, `box-sizing:border-box;grid-column:1/-1;grid-row:5;align-self:end;justify-self:start;height:32px;padding:0 ${v.space[12]};border:1px solid transparent;border-radius:${v.radius.sm};background:var(--dsw-alias-brand-primary, rgba(64,158,255,.92));color:var(--dsw-alias-label-on-color, var(--dsw-alias-bg-base, #fff));font:inherit;font-size:${v.type.sm};font-weight:${v.weight.medium};cursor:pointer;transition:background-color ${m.hover} ${m.easing},opacity ${m.hover} ${m.easing}`);
  add(`.${SKIN_MARKET.install}[disabled]`, 'opacity:.5;cursor:not-allowed');
  add(`.${SKIN_MARKET.actions}`, `grid-column:1/-1;grid-row:5;align-self:end;display:flex;align-items:center;gap:${v.space[8]};margin-top:0;padding-top:${v.space[4]};min-width:0`);
  add(`.${SKIN_MARKET.detail}`, `box-sizing:border-box;height:32px;padding:0 ${v.space[12]};border:1px solid transparent;border-radius:${v.radius.sm};background:transparent;color:var(--dsw-alias-label-primary, inherit);font:inherit;font-size:${v.type.sm};font-weight:${v.weight.medium};cursor:pointer;transition:background-color ${m.hover} ${m.easing}`);
  add(`.${SKIN_MARKET.detail}:hover`, 'background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10))');
  add(`.${SKIN_MARKET.detail}:focus-visible`, 'outline:2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary, rgba(127,127,127,.6)));outline-offset:2px');
  add(`.${SKIN_MARKET.install}:focus-visible`, 'outline:2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary, rgba(127,127,127,.6)));outline-offset:2px');
  add(`.${SKIN_MARKET.state}`, `grid-column:1/-1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${v.space[8]};min-width:0`);
  add(`.${SKIN_MARKET.state}[data-state='loading']`, 'align-items:stretch');
  add(`.${SKIN_MARKET.root} .dshh-market-installs > .dshh-dup-heading`, 'grid-column:1/-1');
  add(`.${SKIN_MARKET.stateText}`, 'margin:0;text-align:center');
  add(`.${SKIN_MARKET.skeleton}`, `height:${cardHeight()}px;min-height:${cardHeight()}px;max-height:${cardHeight()}px;background:var(--dsw-alias-bg-module-platform, rgba(127,127,127,.08));pointer-events:none`);
  add(`.${SKIN_MARKET.progress}`, `box-sizing:border-box;grid-column:1/-1;grid-row:6;width:100%;height:4px;border-radius:${v.radius.pill};background:var(--dsw-alias-bg-module-platform, rgba(127,127,127,.12));overflow:hidden`);
  add(`.${SKIN_MARKET.bar}`, `box-sizing:border-box;height:4px;border-radius:${v.radius.pill};background:var(--dsw-alias-brand-primary, rgba(64,158,255,.92));transition:width ${m.progress} ${m.easing}`);
  add(`.${SKIN_MARKET.root} .dshh-mkt-bar`, `height:4px;border-radius:${v.radius.pill};transition:width ${m.progress} ${m.easing}`);
  add(`.${SKIN_MARKET.empty}`, `box-sizing:border-box;padding:${v.space[24]} ${v.space[12]};text-align:center;font-size:${v.type.sm};line-height:${v.line.sm};color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8))`);
  rules.push(...gridRules.queries);
  rules.push(`@media (prefers-reduced-motion:reduce){.${SKIN_MARKET.bar}, .${SKIN_MARKET.root} .dshh-mkt-bar{transition-duration:${m.reduce}}}`);
  return assertNoRawColor(rules.join('\n'));
}

export const MARKET_SKIN_CSS = marketSkinCss();

const injected = new WeakMap();

export function injectSkinMarketStyles(doc) {
  const host = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (host === undefined || host === null || typeof host.createElement !== 'function' || !host.head) return () => {};
  let live = injected.get(host);
  if (live === undefined) {
    const node = host.createElement('style');
    node.id = SKIN_MARKET_STYLE_ID;
    node.textContent = marketSkinCss();
    host.head.append(node);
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
