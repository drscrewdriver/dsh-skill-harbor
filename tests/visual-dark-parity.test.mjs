import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DARK_PAIRS, DARK_PARITY_CSS, DARK_PARITY_STYLE_ID, MIN_DARK_CONTRAST, contrastRatio,
  darkPairFailures, darkParityCss, injectDarkParityStyles, relativeLuminance,
} from '../src/client/visual/dark-parity.js';
import { assertNoRawColor } from '../src/client/visual/tokens.js';

test('visual dark parity: luminance and contrast math', () => {
  assert.ok(Math.abs(contrastRatio([255, 255, 255], [0, 0, 0]) - 21) < 1e-6);
  assert.ok(Math.abs(relativeLuminance([255, 255, 255]) - 1) < 1e-6);
  assert.ok(Math.abs(relativeLuminance([0, 0, 0])) < 1e-6);
});

test('visual dark parity: every pair meets 4.5 contrast', () => {
  assert.equal(MIN_DARK_CONTRAST, 4.5);
  assert.deepEqual(darkPairFailures(), []);
  for (const pair of DARK_PAIRS) {
    assert.ok(contrastRatio(pair.fg, pair.bg) >= 4.5, `${pair.name} contrast`);
  }
});

test('visual dark parity: dark badge/text/border rules without raw hex', () => {
  const css = darkParityCss();
  assert.ok(css.includes("[data-theme='dark']"));
  assert.ok(css.includes('@media (prefers-color-scheme:dark)'));
  assert.ok(css.includes('.dshh-state-ok'));
  assert.ok(css.includes('.dshh-state-warn'));
  assert.ok(css.includes('.dshh-state-error'));
  assert.ok(css.includes('.dshh-dup-meta'));
  assert.ok(css.includes('.dshh-market-row'));
  assert.equal(/#[0-9a-f]{3,8}\b/i.test(css), false);
  assert.doesNotThrow(() => assertNoRawColor(css));
  assert.ok(DARK_PARITY_CSS.includes('dark'));
});

test('visual dark parity: injects CSS once per document and refcounts disposal', () => {
  function node(tag) {
    const n = { tagName: tag, id: '', textContent: '', parentNode: null, children: [],
      appendChild(kid) { kid.parentNode = this; this.children.push(kid); return kid; },
      removeChild(kid) { const i = this.children.indexOf(kid); if (i >= 0) this.children.splice(i, 1); kid.parentNode = null; } };
    return n;
  }
  const head = node('head');
  const doc = { head, createElement: (tag) => node(tag) };
  const off1 = injectDarkParityStyles(doc);
  const off2 = injectDarkParityStyles(doc);
  assert.equal(head.children.filter((c) => c.id === DARK_PARITY_STYLE_ID).length, 1);
  off1();
  assert.equal(head.children.some((c) => c.id === DARK_PARITY_STYLE_ID), true);
  off2();
  assert.equal(head.children.some((c) => c.id === DARK_PARITY_STYLE_ID), false);
});
