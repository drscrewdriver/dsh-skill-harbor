import { test } from 'node:test';
import assert from 'node:assert/strict';
import { marketCards } from '../src/client/market-cards.js';
import { SKIN_MARKET, marketSkinCss } from '../src/client/visual/skin-market.js';
import { gridModel } from '../src/client/market-view.js';

function fakeNode(tag) {
  const node = {
    tagName: tag, className: '', textContent: '', children: [], attrs: {}, listeners: {}, style: {}, parentNode: null,
    setAttribute(name, value) { this.attrs[name] = String(value); },
    getAttribute(name) { return this.attrs[name] ?? null; },
    append(...kids) { for (const kid of kids) { kid.parentNode = this; this.children.push(kid); } },
    appendChild(kid) { kid.parentNode = this; this.children.push(kid); return kid; },
    addEventListener(name, fn) { this.listeners[name] = fn; },
  };
  return node;
}
function fakeDoc() {
  return {
    createElement: (tag) => fakeNode(tag),
    createTextNode: (text) => { const node = fakeNode('#text'); node.textContent = text; return node; },
  };
}
function walk(node, out = []) {
  out.push(node);
  for (const child of node.children ?? []) walk(child, out);
  return out;
}
function hasClass(node, cls) { return String(node.className).split(/\s+/).includes(cls); }
function byAction(root, action) { return walk(root).find((node) => node.attrs['data-action'] === action); }

const ENTRIES = [
  { id: 'a', name: 'alpha-skill', displayName: 'Alpha', description: 'finds things', sourceId: 'dir', sourceLabel: '本地目录', version: '1.2.3', license: 'MIT', source: 'github', auditVerdict: 'allow', bytes: 2048 },
  { id: 'b', name: 'beta-skill', displayName: 'Beta', description: 'writes notes', sourceId: 'npm', sourceLabel: 'npm', auditVerdict: 'review', installed: { stale: true } },
];

test('cards render letter/name/meta/badges/description/actions from gridModel', () => {
  const doc = fakeDoc();
  const seen = [];
  const grid = marketCards.renderMarketCards(doc, gridModel({ entries: ENTRIES }), {
    previewLabel: '预览安装', detailLabel: '详情',
    preview: (id) => seen.push(['preview', id]), detail: (id) => seen.push(['detail', id]),
  });
  assert.equal(grid.className, SKIN_MARKET.grid);
  assert.equal(grid.attrs['data-kind'], 'ready');
  assert.equal(grid.children.length, 2);
  const card = grid.children[0];
  assert.equal(card.className, SKIN_MARKET.card);
  assert.equal(card.attrs['data-id'], 'a');
  assert.equal(card.attrs['data-letter'], 'A');
  const nodes = walk(card);
  assert.equal(nodes.find((n) => n.className === SKIN_MARKET.letter).textContent, 'A');
  assert.equal(nodes.find((n) => n.className === SKIN_MARKET.name).textContent, 'Alpha');
  const meta = nodes.find((n) => n.className === SKIN_MARKET.meta).textContent;
  assert.ok(meta.includes('alpha-skill @ 本地目录'));
  assert.ok(meta.includes('1.2.3'));
  assert.ok(meta.includes('MIT'));
  assert.ok(meta.includes('github'));
  assert.equal(nodes.find((n) => n.className === SKIN_MARKET.desc).textContent, 'finds things');
  const badges = nodes.filter((n) => n.className === 'dshh_v2_market_badge');
  assert.ok(badges.some((n) => n.textContent === 'allow' && n.attrs['data-tone'] === 'ok'));
  assert.ok(badges.some((n) => n.textContent === 'installed' ? false : n.textContent === '2KB'));
  const actionBox = nodes.find((n) => n.className === SKIN_MARKET.actions);
  assert.equal(actionBox.children.length, 2);
  byAction(card, 'market-card-detail').listeners.click();
  byAction(card, 'market-card-preview').listeners.click();
  assert.deepEqual(seen, [['detail', 'a'], ['preview', 'a']]);
});

test('cards also accept a raw state and compute gridModel themselves', () => {
  const doc = fakeDoc();
  const grid = marketCards.renderMarketCards(doc, { entries: ENTRIES, query: 'notes' }, {});
  assert.equal(grid.children.length, 1);
  assert.equal(grid.children[0].attrs['data-id'], 'b');
  assert.equal(grid.attrs['data-kind'], 'ready');
});

test('installed cards disable preview and do not call the handler', () => {
  const doc = fakeDoc();
  const seen = [];
  const grid = marketCards.renderMarketCards(doc, gridModel({ entries: ENTRIES }), { preview: (id) => seen.push(id) });
  const installed = grid.children[1];
  const button = byAction(installed, 'market-card-preview');
  assert.equal(button.attrs['data-installable'], 'false');
  assert.equal(button.attrs.disabled, 'disabled');
  button.listeners.click();
  assert.deepEqual(seen, []);
  assert.equal(button.textContent, '预览安装');
});

test('busy disables every preview button; detail stays available', () => {
  const doc = fakeDoc();
  const grid = marketCards.renderMarketCards(doc, gridModel({ entries: ENTRIES }), { busy: true });
  for (const card of grid.children) {
    assert.equal(byAction(card, 'market-card-preview').attrs.disabled, 'disabled');
    assert.equal(byAction(card, 'market-card-detail').attrs.disabled, undefined);
  }
});

test('4px progress uses installPhase and progressFor, clamped to 0..100', () => {
  const doc = fakeDoc();
  const running = marketCards.renderMarketCards(doc, gridModel({ entries: ENTRIES }), {
    jobFor: (id) => id === 'a' ? { state: 'running', progress: 0.5 } : null,
  });
  const progressA = walk(running.children[0]).find((n) => n.className === SKIN_MARKET.progress);
  assert.equal(progressA.attrs.role, 'progressbar');
  assert.equal(progressA.attrs['aria-valuenow'], '50');
  assert.equal(progressA.attrs['data-phase'], 'running');
  assert.equal(walk(progressA).find((n) => n.attrs['data-role'] === 'progress-bar').style.width, '50%');
  const byHandler = marketCards.renderMarketCards(doc, gridModel({ entries: ENTRIES }), { progressFor: () => 250 });
  assert.equal(walk(byHandler.children[0]).find((n) => n.attrs['data-role'] === 'progress-bar').style.width, '100%');
  assert.ok(marketSkinCss().includes(`.${SKIN_MARKET.bar}{box-sizing:border-box;height:4px`));
  assert.ok(marketSkinCss().includes('transition:width 200ms'));
});

test('loading renders six skeleton cards with the real card class and equal height CSS', () => {
  const doc = fakeDoc();
  const root = marketCards.renderMarketState(doc, 'loading', {});
  assert.equal(root.attrs['data-state'], 'loading');
  const skeletons = walk(root).filter((n) => n.attrs['data-skeleton'] === 'card');
  assert.equal(skeletons.length, 6);
  for (const skeleton of skeletons) {
    assert.ok(hasClass(skeleton, SKIN_MARKET.card));
    assert.ok(hasClass(skeleton, SKIN_MARKET.skeleton));
    assert.equal(skeleton.attrs['aria-hidden'], 'true');
  }
  assert.ok(marketSkinCss().includes(`.${SKIN_MARKET.skeleton}{height:132px;min-height:132px;max-height:132px`));
});

test('error state shows the message and a working retry action', () => {
  const doc = fakeDoc();
  let retried = 0;
  const root = marketCards.renderMarketState(doc, 'error', { error: 'network down', onRetry: () => { retried += 1; } });
  assert.equal(root.attrs['data-state'], 'error');
  const nodes = walk(root);
  assert.ok(nodes.some((n) => n.className === SKIN_MARKET.stateText && n.textContent === 'network down'));
  const retry = byAction(root, 'market-retry');
  assert.equal(retry.textContent, '重试');
  retry.listeners.click();
  assert.equal(retried, 1);
});

test('empty state hints at refresh/add-source and wires both actions', () => {
  const doc = fakeDoc();
  const seen = [];
  const root = marketCards.renderMarketState(doc, 'empty', {
    message: '目录为空：刷新或添加源后再试',
    refreshLabel: '刷新', addSourceLabel: '添加源',
    onRefresh: () => seen.push('refresh'), onAddSource: () => seen.push('add-source'),
  });
  assert.equal(root.attrs['data-state'], 'empty');
  assert.ok(walk(root).some((n) => n.className === SKIN_MARKET.stateText && n.textContent.includes('刷新或添加源')));
  byAction(root, 'market-empty-refresh').listeners.click();
  byAction(root, 'market-empty-add-source').listeners.click();
  assert.deepEqual(seen, ['refresh', 'add-source']);
});

test('empty model falls back to the empty state with the model text', () => {
  const doc = fakeDoc();
  const root = marketCards.renderMarketCards(doc, gridModel({ entries: ENTRIES, query: 'nope' }), {});
  assert.equal(root.attrs['data-state'], 'empty');
  assert.ok(walk(root).some((n) => n.className === SKIN_MARKET.stateText && n.textContent.includes('没有匹配的技能')));
});
