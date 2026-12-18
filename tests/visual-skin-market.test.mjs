import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MARKET_SKIN_CSS, SKIN_MARKET, SKIN_MARKET_STYLE_ID, categoryChips, clampProgress,
  injectSkinMarketStyles, letterOf, marketSkinCss, marketViewState, renderCategoryRow,
  renderMarketCards, renderMarketHeader, renderMarketView, sortEntries, updateCardProgress,
} from '../src/client/visual/skin-market.js';
import { assertNoRawColor } from '../src/client/visual/tokens.js';

function node(tag) {
  const n = {
    tagName: tag, attrs: {}, children: [], listeners: {}, _text: '', parentNode: null, id: '', style: {},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; },
    append(...kids) { for (const k of kids) { k.parentNode = this; this.children.push(k); } },
    appendChild(kid) { kid.parentNode = this; this.children.push(kid); return kid; },
    replaceChildren(...kids) { for (const k of kids) k.parentNode = this; this.children = kids; },
    removeChild(kid) { const i = this.children.indexOf(kid); if (i >= 0) this.children.splice(i, 1); kid.parentNode = null; },
    remove() { this.parentNode?.removeChild(this); },
    addEventListener(type, fn) { this.listeners[type] = fn; },
    get textContent() { return this._text !== '' ? this._text : this.children.map((c) => c.textContent).join(''); },
    set textContent(v) { this._text = String(v); },
  };
  Object.defineProperty(n, 'className', { get() { return this.attrs.class; }, set(v) { this.attrs.class = String(v); } });
  return n;
}
function fakeDoc() {
  const head = node('head');
  return {
    head,
    createElement: (tag) => node(tag),
    createTextNode: (text) => { const n = node('#text'); n.textContent = text; return n; },
    getElementById: (id) => head.children.find((c) => c.id === id) ?? null,
  };
}
function walk(n, out = []) {
  out.push(n);
  for (const c of n.children ?? []) if (c && typeof c === 'object') walk(c, out);
  return out;
}

test('visual market: progress clamps to 0..100 integer', () => {
  assert.equal(clampProgress(-5), 0);
  assert.equal(clampProgress(150), 100);
  assert.equal(clampProgress(42.6), 43);
  assert.equal(clampProgress(Number.NaN), 0);
  assert.equal(clampProgress('50'), 0);
});

test('visual market: explicit loading/error/empty/ready branches', () => {
  assert.equal(marketViewState({ loading: true, entries: [] }), 'loading');
  assert.equal(marketViewState({ error: 'boom', entries: [] }), 'error');
  assert.equal(marketViewState({ entries: [] }), 'empty');
  assert.equal(marketViewState({ entries: [{ id: 'a' }] }), 'ready');
  const doc = fakeDoc();
  assert.equal(renderMarketView(doc, { loading: true, entries: [] }).attrs['data-state'], 'loading');
  assert.equal(renderMarketView(doc, { error: 'boom', entries: [] }).textContent, 'boom');
  assert.equal(renderMarketView(doc, { entries: [] }).attrs['data-state'], 'empty');
  assert.equal(renderMarketView(doc, { entries: [{ id: 'a', name: 'A' }] }).className, SKIN_MARKET.grid);
});

test('visual market: letter block, sorting and category pills are pure', () => {
  assert.equal(letterOf({ name: 'alpha' }), 'A');
  assert.equal(letterOf({ displayName: 'Beta' }), 'B');
  assert.equal(letterOf({}), '?');
  const entries = [
    { name: 'zeta', displayName: 'Zeta', sourceId: 's1', sourceLabel: 'Source 1', auditVerdict: 'allow' },
    { name: 'alpha', displayName: 'Alpha', sourceId: 's2', sourceLabel: 'Source 2', auditVerdict: 'warn' },
  ];
  assert.deepEqual(sortEntries(entries, 'name', 'asc').map((e) => e.name), ['alpha', 'zeta']);
  assert.deepEqual(sortEntries(entries, 'name', 'desc').map((e) => e.name), ['zeta', 'alpha']);
  assert.deepEqual(sortEntries(entries, 'source', 'asc').map((e) => e.name), ['zeta', 'alpha']);
  const chips = categoryChips(entries);
  assert.equal(chips.length, 2);
  assert.deepEqual(chips.map((c) => c.count), [1, 1]);
  const doc = fakeDoc();
  const row = renderCategoryRow(doc, { chips, total: 2, active: 's1', onPick: () => {} });
  const buttons = row.children;
  assert.equal(buttons.length, 3);
  assert.equal(buttons[0].attrs['data-chip'], 'all');
  assert.equal(buttons[1].attrs['aria-pressed'], 'true');
  assert.equal(buttons[2].attrs['aria-pressed'], 'false');
});

test('visual market: header shows count and emits sort changes', () => {
  const doc = fakeDoc();
  const changes = [];
  const head = renderMarketHeader(doc, { count: 7, sortKey: 'name', onSort: (key, dir) => changes.push([key, dir]) });
  assert.equal(head.className, SKIN_MARKET.head);
  assert.equal(head.children[0].textContent, '7');
  const sort = head.children[1];
  assert.equal(sort.className, SKIN_MARKET.sort);
  sort.value = 'source';
  sort.listeners.change();
  assert.deepEqual(changes, [['source', 'asc']]);
});

test('visual market: cards carry letter/name/badges/desc/install/progress and clamp', () => {
  const doc = fakeDoc();
  const previewed = [];
  const entries = [
    { id: 'a', name: 'alpha', displayName: 'Alpha', sourceLabel: 'Src', description: 'desc A', auditVerdict: 'allow', progress: 150 },
    { id: 'b', name: 'beta', displayName: 'Beta', sourceLabel: 'Src', description: 'desc B', auditVerdict: 'block', installed: { stale: true } },
  ];
  const grid = renderMarketCards(doc, entries, { preview: (id) => previewed.push(id) });
  assert.equal(grid.className, SKIN_MARKET.grid);
  const cards = grid.children;
  assert.equal(cards.length, 2);
  assert.equal(cards[0].attrs['data-letter'], 'A');
  const cardNodes = walk(cards[0]);
  assert.equal(cardNodes.find((n) => n.className === SKIN_MARKET.name).textContent, 'Alpha');
  assert.equal(cardNodes.find((n) => n.className === SKIN_MARKET.desc).textContent, 'desc A');
  assert.ok(cardNodes.some((n) => n.className === SKIN_MARKET.letter && n.textContent === 'A'));
  const install = cardNodes.find((n) => n.className === SKIN_MARKET.install);
  install.listeners.click();
  assert.deepEqual(previewed, ['a']);
  const cards2 = renderMarketCards(doc, entries, { preview: (id) => previewed.push(id) });
  assert.equal(cards2.children[0].children.find((n) => n.className === SKIN_MARKET.progress).attrs['aria-valuenow'], '100');
  const bar = walk(cards2.children[0]).find((n) => n.attrs['data-role'] === 'progress-bar');
  assert.equal(bar.style.width, '100%');
  const otherBar = walk(cards2.children[1]).find((n) => n.attrs['data-role'] === 'progress-bar');
  const before = otherBar.style.width;
  assert.equal(updateCardProgress(cards2.children[0], 42.6), 43);
  assert.equal(walk(cards2.children[0]).find((n) => n.attrs['data-role'] === 'progress-bar').style.width, '43%');
  assert.equal(otherBar.style.width, before);
  assert.equal(updateCardProgress(cards2.children[0], 999), 100);
});

test('visual market: cards use entry i18n for the UI language and fall back per field', () => {
  const doc = fakeDoc();
  const entry = {
    id: 'a', name: 'alpha-skill', displayName: 'Alpha', description: 'finds things', tags: ['search'],
    sourceLabel: 'Src', auditVerdict: 'allow',
    i18n: { zh: { displayName: '阿尔法', description: '查找东西' }, ja: { displayName: 'アルファ' } },
  };
  const zh = renderMarketCards(doc, [entry], { lang: 'zh' });
  const zhNodes = walk(zh.children[0]);
  assert.equal(zh.children[0].attrs['data-id'], 'a');
  assert.equal(zhNodes.find((n) => n.className === SKIN_MARKET.name).textContent, '阿尔法');
  assert.equal(zhNodes.find((n) => n.className === SKIN_MARKET.desc).textContent, '查找东西');
  assert.equal(zhNodes.find((n) => n.className === SKIN_MARKET.letter).textContent, '阿');
  assert.ok(zhNodes.find((n) => n.className === SKIN_MARKET.meta).textContent.includes('alpha-skill @ Src'));

  const ja = renderMarketCards(doc, [entry], { lang: 'ja-JP' });
  const jaNodes = walk(ja.children[0]);
  assert.equal(jaNodes.find((n) => n.className === SKIN_MARKET.name).textContent, 'アルファ');
  assert.equal(jaNodes.find((n) => n.className === SKIN_MARKET.desc).textContent, 'finds things');

  const en = renderMarketCards(doc, [entry], { lang: 'en' });
  const enNodes = walk(en.children[0]);
  assert.equal(enNodes.find((n) => n.className === SKIN_MARKET.name).textContent, 'Alpha');
  assert.equal(enNodes.find((n) => n.className === SKIN_MARKET.desc).textContent, 'finds things');

  const { i18n: _ignored, ...plain } = entry;
  const zhMissing = renderMarketCards(doc, [plain], { lang: 'zh' });
  const missingNodes = walk(zhMissing.children[0]);
  assert.equal(missingNodes.find((n) => n.className === SKIN_MARKET.name).textContent, 'Alpha');
  assert.equal(missingNodes.find((n) => n.className === SKIN_MARKET.desc).textContent, 'finds things');
  assert.equal(entry.displayName, 'Alpha', 'localization must not mutate the raw entry');
});

test('visual market: CSS pins 4/3/2/1 grid, outer list block, MCP card grid, 4px progress', () => {
  const css = marketSkinCss();
  assert.ok(css.includes('grid-template-columns:repeat(4,minmax(0,1fr))'));
  assert.ok(css.includes('@container (max-width:1199px)'));
  assert.ok(css.includes('@container (max-width:899px)'));
  assert.ok(css.includes('@container (max-width:599px)'));
  assert.ok(css.includes('@media (max-width:1199px)'));
  assert.ok(css.includes('@media (max-width:899px)'));
  assert.ok(css.includes('@media (max-width:599px)'));
  assert.ok(css.includes('@supports not (container-type:inline-size)'));
  assert.ok(css.includes(`.${SKIN_MARKET.root} .dshh-market-list{display:block;width:100%;min-width:0}`));
  assert.ok(!css.includes(`.${SKIN_MARKET.root} .dshh-market-list, .${SKIN_MARKET.grid}`), 'outer list no longer nested in the grid selector');
  assert.ok(css.includes(`.${SKIN_MARKET.grid}, .${SKIN_MARKET.root} .dshh-market-installs.${SKIN_MARKET.grid}{display:grid`));
  assert.ok(css.includes(`.${SKIN_MARKET.card}{box-sizing:border-box;position:relative;display:grid;grid-template-columns:36px minmax(0,1fr)`));
  assert.ok(css.includes('grid-template-rows:auto auto auto auto minmax(0,1fr) auto'));
  assert.ok(css.includes(`.${SKIN_MARKET.letter}{box-sizing:border-box;grid-column:1;grid-row:1 / span 2`));
  assert.ok(css.includes(`.${SKIN_MARKET.name}{grid-column:2;grid-row:1`));
  assert.ok(css.includes(`.${SKIN_MARKET.meta}{grid-column:2;grid-row:2`));
  assert.ok(css.includes(`.${SKIN_MARKET.desc}{grid-column:1/-1;grid-row:3`));
  assert.ok(css.includes(`.${SKIN_MARKET.badges}{grid-column:1/-1;grid-row:4`));
  assert.ok(css.includes(`.${SKIN_MARKET.install}{box-sizing:border-box;grid-column:1/-1;grid-row:5`));
  assert.ok(css.includes(`.${SKIN_MARKET.actions}{grid-column:1/-1;grid-row:5`));
  assert.ok(css.includes(`.${SKIN_MARKET.progress}{box-sizing:border-box;grid-column:1/-1;grid-row:6`));
  assert.ok(css.includes('height:4px'));
  assert.ok(css.includes('font-size:15px;font-weight:600'));
  assert.ok(css.includes('-webkit-line-clamp:2'));
  assert.ok(css.includes('content:attr(data-letter)'));
  assert.ok(css.includes('transition:width 200ms'));
  assert.ok(css.includes('@media (prefers-reduced-motion:reduce)'));
  assert.ok(css.includes(`.${SKIN_MARKET.detail}:focus-visible`));
  assert.ok(css.includes(`.${SKIN_MARKET.state}{grid-column:1/-1`));
  assert.ok(css.includes(`.${SKIN_MARKET.skeleton}{height:132px;min-height:132px;max-height:132px`));
  assert.ok(css.includes(`.${SKIN_MARKET.root} .dshh-market-installs > .dshh-dup-heading{grid-column:1/-1}`));
  assert.ok(!css.includes(`.${SKIN_MARKET.card}::before`), 'new cards render their own letter span, not a second pseudo letter');
  assert.doesNotThrow(() => assertNoRawColor(css));
  assert.ok(MARKET_SKIN_CSS.includes('dshh_v2_market'));
});

test('visual market: injects CSS once per document and refcounts disposal', () => {
  const doc = fakeDoc();
  const off1 = injectSkinMarketStyles(doc);
  const off2 = injectSkinMarketStyles(doc);
  const styles = doc.head.children.filter((c) => c.id === SKIN_MARKET_STYLE_ID);
  assert.equal(styles.length, 1);
  assert.equal(styles[0].textContent, MARKET_SKIN_CSS);
  off1();
  assert.equal(doc.head.children.some((c) => c.id === SKIN_MARKET_STYLE_ID), true);
  off2();
  assert.equal(doc.head.children.some((c) => c.id === SKIN_MARKET_STYLE_ID), false);
});