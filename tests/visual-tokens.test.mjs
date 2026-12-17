import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VISUAL, assertNoRawColor, tokenCss } from '../src/client/visual/tokens.js';

test('visual tokens v2: six-step type scale, line heights and weights', () => {
  assert.deepEqual(Object.values(VISUAL.type), ['11px', '12px', '13px', '15px', '18px', '24px']);
  assert.deepEqual(Object.values(VISUAL.line), ['16px', '18px', '20px', '22px', '32px']);
  assert.deepEqual(Object.values(VISUAL.weight), [400, 500, 600]);
});

test('visual tokens v2: four radii and the spacing scale', () => {
  assert.deepEqual(Object.values(VISUAL.radius), ['8px', '12px', '16px', '999px']);
  assert.deepEqual(Object.values(VISUAL.space), ['2px', '4px', '6px', '8px', '12px', '16px', '20px', '24px', '32px']);
});

test('visual tokens v2: all three elevations use host tokens with fallback', () => {
  for (const [level, value] of Object.entries(VISUAL.elevation)) {
    assert.match(value, /^var\(--dsw-alias-elevation-\d+, .+\)$/, level);
  }
  assert.ok(tokenCss().includes(VISUAL.elevation.e1));
  assert.ok(tokenCss().includes(VISUAL.elevation.e3));
});

test('visual tokens v2: motion and grid contracts', () => {
  assert.equal(VISUAL.motion.hover, '120ms');
  assert.equal(VISUAL.motion.enter, '180ms');
  assert.equal(VISUAL.motion.progress, '200ms');
  assert.equal(VISUAL.motion.reduce, '0ms');
  assert.equal(VISUAL.grid.template, 'repeat(auto-fill, minmax(280px, 1fr))');
  assert.equal(VISUAL.grid.gap, '12px');
});

test('visual tokens v2: rejects raw colours outside var fallbacks', () => {
  assert.throws(() => assertNoRawColor('.x{color:#fff}'), /raw colour/);
  assert.throws(() => assertNoRawColor('.x{background:rgb(1 2 3)}'), /raw colour/);
  assert.doesNotThrow(() => assertNoRawColor('.x{box-shadow:var(--dsw-alias-elevation-1, rgba(0,0,0,.1))}'));
  assert.doesNotThrow(() => assertNoRawColor(tokenCss()));
  assert.equal(/transition:\s*all/.test(tokenCss()), false);
});
