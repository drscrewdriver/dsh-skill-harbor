import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SEVERITY_TONE_TABLE, SKIN_STATUS_STYLE_ID, STATUS_SKIN_CSS,
  injectSkinStatusStyles, severityRank, severityTone, statusSkinCss,
} from '../src/client/visual/skin-status.js';
import { STATUS_STATES, renderStatusBar, statusTiles } from '../src/client/status.js';
import { assertNoRawColor } from '../src/client/visual/tokens.js';

function node(tag) {
  const n = {
    tagName: tag, attrs: {}, children: [], listeners: {}, _text: '', parentNode: null, id: '', value: '',
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); },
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

test('visual status: severity -> tone mapping covers every status state', () => {
  for (const state of STATUS_STATES) {
    assert.ok(SEVERITY_TONE_TABLE[state], `table entry for ${state}`);
    assert.equal(typeof severityTone(state), 'string');
    assert.equal(typeof severityRank(state), 'number');
  }
  assert.equal(severityTone('ok'), 'ok');
  assert.equal(severityTone('warn'), 'warn');
  assert.equal(severityTone('error'), 'err');
  assert.equal(severityTone('unknown'), 'idle');
  assert.equal(severityTone('bogus'), 'idle');
  assert.equal(severityRank('error'), 2);
  assert.equal(severityRank('unknown'), 3);
});

test('visual status: rendered tiles carry severity tones and inject styles', () => {
  const doc = fakeDoc();
  const bar = renderStatusBar(doc, statusTiles({ gateway: 'up', listener: { port: 3000, state: 'listening' }, budget: null }, { now: 1 }));
  assert.equal(bar.className, 'dshh-status-bar');
  const tiles = bar.children;
  assert.equal(tiles.length, 3);
  assert.equal(tiles[0].attrs['data-kind'], 'gateway');
  assert.equal(tiles[0].attrs['data-tone'], 'ok');
  assert.equal(tiles[1].attrs['data-tone'], 'ok');
  assert.equal(tiles[2].attrs['data-tone'], 'idle');
  assert.equal(doc.head.children.some((c) => c.id === SKIN_STATUS_STYLE_ID), true);
});

test('visual status: CSS pins 3-tile grid, border tones, stale and responsive rules', () => {
  const css = statusSkinCss();
  assert.ok(css.includes('grid-template-columns:repeat(3,minmax(0,1fr))'));
  assert.ok(css.includes('border-left-width:3px'));
  assert.ok(css.includes('.dshh-status-tile[data-tone="ok"]'));
  assert.ok(css.includes('.dshh-status-tile[data-tone="warn"]'));
  assert.ok(css.includes('.dshh-status-tile[data-tone="err"]'));
  assert.ok(css.includes('.dshh-status-tile[data-tone="idle"]'));
  assert.ok(css.includes('.dshh-status-stale'));
  assert.ok(css.includes('@container (max-width:639px)'));
  assert.ok(css.includes('@supports not (container-type:inline-size)'));
  assert.ok(css.includes('@media (prefers-reduced-motion:reduce)'));
  assert.doesNotThrow(() => assertNoRawColor(css));
  assert.ok(STATUS_SKIN_CSS.includes('dshh-status-tile'));
});

test('visual status: injects CSS once per document and refcounts disposal', () => {
  const doc = fakeDoc();
  const off1 = injectSkinStatusStyles(doc);
  const off2 = injectSkinStatusStyles(doc);
  const styles = doc.head.children.filter((c) => c.id === SKIN_STATUS_STYLE_ID);
  assert.equal(styles.length, 1);
  assert.equal(styles[0].textContent, STATUS_SKIN_CSS);
  off1();
  assert.equal(doc.head.children.some((c) => c.id === SKIN_STATUS_STYLE_ID), true);
  off2();
  assert.equal(doc.head.children.some((c) => c.id === SKIN_STATUS_STYLE_ID), false);
});
