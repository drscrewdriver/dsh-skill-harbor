import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROW, ROW_CSS, ROW_HEIGHT, ROW_METRICS, rowClass, rowCss, rowHeight } from '../src/client/visual/row.js';
import { VISUAL, assertNoRawColor } from '../src/client/visual/tokens.js';

test('visual row: 40px height and a 20px lead', () => {
  assert.equal(ROW_HEIGHT, 40);
  assert.equal(rowHeight(), 40);
  assert.equal(ROW_METRICS.height, 40);
  assert.equal(ROW_METRICS.lead, 20);
  assert.ok(rowCss().includes('height:40px;min-height:40px'));
  assert.ok(rowCss().includes(`width:${ROW_METRICS.lead}px;height:${ROW_METRICS.lead}px`));
});

test('visual row: title 13px/500 and sub 12px tertiary', () => {
  const css = rowCss();
  assert.match(css, new RegExp(`\\.${ROW.title}\\{[^}]*font-size:${VISUAL.type.base};font-weight:${VISUAL.weight.medium}`));
  assert.match(css, new RegExp(`\\.${ROW.sub}\\{[^}]*font-size:${VISUAL.type.sm};font-weight:${VISUAL.weight.regular};line-height:${VISUAL.line.sm};color:var\\(--dsw-alias-label-tertiary`));
  assert.ok(css.includes(`.${ROW.trailing}`));
});

test('visual row: hover changes only background-color', () => {
  const hover = new RegExp(`\\.${ROW.base}:hover\\{([^}]*)\\}`).exec(rowCss())?.[1] ?? '';
  assert.match(hover, /^background-color:var\(--dsw-alias-interactive-bg-hover, /);
  assert.equal(/box-shadow|border|opacity|transform|(^|;)color:/.test(hover), false);
  assert.ok(rowCss().includes('background-color:var(--dsw-alias-interactive-bg-hover'));
});

test('visual row: selected class is exclusive with a 2px left bar', () => {
  assert.equal(rowClass(), ROW.base);
  assert.equal(rowClass(false), ROW.base);
  assert.equal(rowClass(true), `${ROW.base} ${ROW.selected}`);
  assert.deepEqual(rowClass(true).split(' '), [ROW.base, ROW.selected]);
  const css = rowCss();
  assert.match(css, new RegExp(`\\.${ROW.selected}::before\\{[^}]*width:2px`));
  assert.ok(css.includes('background:var(--dsw-alias-brand-primary'));
  assert.ok(css.includes(`.${ROW.selected}{background:var(--dsw-alias-bg-layer-2`));
});

test('visual row: no raw colours outside var fallbacks', () => {
  assert.doesNotThrow(() => assertNoRawColor(rowCss()));
  assert.ok(ROW_CSS.includes('dshh_v2_row'));
});
