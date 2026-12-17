import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARD, CARD_CSS, CARD_METRICS, GRID_TEMPLATE, cardCss, cardHeight, columnsFor } from '../src/client/visual/card.js';
import { VISUAL, assertNoRawColor } from '../src/client/visual/tokens.js';

test('visual card: grid template and gap pinned to VISUAL', () => {
  assert.equal(GRID_TEMPLATE, VISUAL.grid.template);
  assert.equal(GRID_TEMPLATE, 'repeat(auto-fill, minmax(280px, 1fr))');
  assert.ok(cardCss().includes(`grid-template-columns:${GRID_TEMPLATE};gap:${VISUAL.grid.gap}`));
});

test('visual card: 320/640/960 map to 1/2/3 columns', () => {
  assert.equal(columnsFor(320), 1);
  assert.equal(columnsFor(640), 2);
  assert.equal(columnsFor(960), 3);
  assert.equal(columnsFor(0), 1);
  assert.equal(columnsFor(639), 1);
  assert.equal(columnsFor(959), 2);
  assert.equal(columnsFor(Number.NaN), 1);
});

test('visual card: whole-card click overlay and focus ring exist', () => {
  const css = cardCss();
  assert.match(css, /::after\{[^}]*position:absolute;inset:0/);
  assert.ok(css.includes(':focus-within'));
  assert.ok(css.includes('outline-offset:2px'));
  assert.ok(css.includes(`.${CARD.clickable}::after`));
});

test('visual card: border-box, shared metrics and container fallbacks', () => {
  const css = cardCss();
  assert.match(css, new RegExp(`\\.${CARD.base}\\{[^}]*box-sizing:border-box`));
  assert.match(css, new RegExp(`\\.${CARD.grid}\\{[^}]*box-sizing:border-box`));
  assert.equal(cardHeight(), CARD_METRICS.minHeight);
  assert.equal(CARD_METRICS.paddingX, 16);
  assert.equal(CARD_METRICS.paddingY, 14);
  assert.ok(css.includes('@container (max-width:959px)'));
  assert.ok(css.includes('@container (max-width:639px)'));
  assert.ok(css.includes('@supports not (container-type:inline-size)'));
  assert.ok(CARD_CSS.includes('repeat(2,minmax(0,1fr))'));
});

test('visual card: no raw colours outside var fallbacks', () => {
  assert.doesNotThrow(() => assertNoRawColor(cardCss()));
});
