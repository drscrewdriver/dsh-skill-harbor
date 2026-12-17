import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SKIN_VAULT, SKIN_VAULT_STYLE_ID, VAULT_SKIN_CSS, cellLegend, injectSkinVaultStyles,
  matrixCoord, renderVaultLegend, vaultCellTone, vaultSkinCss,
} from '../src/client/visual/skin-vault.js';
import { matrixModel, renderVaultMatrix } from '../src/client/vault-view.js';
import { assertNoRawColor } from '../src/client/visual/tokens.js';

function node(tag) {
  const n = {
    tagName: tag, attrs: {}, children: [], listeners: {}, _text: '', parentNode: null, id: '',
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
function walk(n, out = []) { out.push(n); for (const c of n.children ?? []) if (c && typeof c === 'object') walk(c, out); return out; }

test('visual vault: matrix coordinates are pure and clamp', () => {
  assert.deepEqual(matrixCoord(0, 3), { row: 0, col: 0 });
  assert.deepEqual(matrixCoord(4, 3), { row: 1, col: 1 });
  assert.deepEqual(matrixCoord(8, 3), { row: 2, col: 2 });
  assert.deepEqual(matrixCoord(5, 0), { row: 5, col: 0 });
  assert.deepEqual(matrixCoord(-2, 3), { row: 0, col: 0 });
  assert.deepEqual(matrixCoord(Number.NaN, 3), { row: 0, col: 0 });
});

test('visual vault: cell tones and legend models cover all three states', () => {
  assert.equal(vaultCellTone('present'), 'ok');
  assert.equal(vaultCellTone('missing'), 'plain');
  assert.equal(vaultCellTone('unknown'), 'unknown');
  assert.equal(vaultCellTone('anything'), 'unknown');
  const legend = cellLegend();
  assert.deepEqual(legend.map((x) => x.state), ['present', 'missing', 'unknown']);
  const doc = fakeDoc();
  const nodeEl = renderVaultLegend(doc);
  assert.equal(nodeEl.className, SKIN_VAULT.legend);
  const nodes = walk(nodeEl);
  assert.equal(nodes.filter((n) => n.className === SKIN_VAULT.legendItem).length, 3);
  assert.ok(nodes.some((n) => String(n.className).includes(SKIN_VAULT.toneOk)));
});

test('visual vault: matrix cells get coordinates and hover titles, stylesheet injected', () => {
  const doc = fakeDoc();
  const model = matrixModel({
    columns: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }],
    rows: [{ name: 'skill', cells: [{ agent: 'a', state: 'present' }, { agent: 'b', state: 'missing' }] }],
  });
  const table = renderVaultMatrix(doc, model, {});
  assert.equal(table.className, 'dshh-vlt-matrix');
  const cells = walk(table).filter((n) => String(n.className).includes('dshh-vlt-cell'));
  assert.equal(cells.length, 2);
  assert.equal(cells[0].attrs['data-coord'], '0:0');
  assert.equal(cells[1].attrs['data-coord'], '0:1');
  assert.equal(cells[0].attrs['data-row'], '0');
  assert.equal(cells[0].attrs['data-col'], '0');
  assert.match(cells[0].attrs.title, /skill · a · present/);
  assert.equal(doc.head.children.some((c) => c.id === SKIN_VAULT_STYLE_ID), true);
});

test('visual vault: CSS pins cell density, states, sticky and legend; no raw colours', () => {
  const css = vaultSkinCss();
  assert.ok(css.includes('min-width:48px;min-height:32px;padding:6px 8px'));
  assert.ok(css.includes('.dshh-vlt-cell:hover'));
  assert.ok(css.includes('.dshh-vlt-cell[data-state="present"]'));
  assert.ok(css.includes('.dshh-vlt-cell[data-state="missing"]'));
  assert.ok(css.includes('.dshh-vlt-cell[data-state="unknown"]'));
  assert.ok(css.includes('.dshh-vlt-sticky{position:sticky'));
  assert.ok(css.includes(`.${SKIN_VAULT.legend}`));
  assert.ok(css.includes('@media (max-width:639px)'));
  assert.ok(css.includes('@media (prefers-reduced-motion:reduce)'));
  assert.doesNotThrow(() => assertNoRawColor(css));
  assert.ok(VAULT_SKIN_CSS.includes('dshh-vlt-cell'));
});

test('visual vault: injects CSS once per document and refcounts disposal', () => {
  const doc = fakeDoc();
  const off1 = injectSkinVaultStyles(doc);
  const off2 = injectSkinVaultStyles(doc);
  const styles = doc.head.children.filter((c) => c.id === SKIN_VAULT_STYLE_ID);
  assert.equal(styles.length, 1);
  assert.equal(styles[0].textContent, VAULT_SKIN_CSS);
  off1();
  assert.equal(doc.head.children.some((c) => c.id === SKIN_VAULT_STYLE_ID), true);
  off2();
  assert.equal(doc.head.children.some((c) => c.id === SKIN_VAULT_STYLE_ID), false);
});
