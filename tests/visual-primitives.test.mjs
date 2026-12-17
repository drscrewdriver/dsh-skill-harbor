import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BADGE, BADGE_TONE_TOKENS, BADGE_TONES, BUTTON, BUTTON_VARIANTS, CHIP, DIVIDER, KBD,
  LEADING, PRIMITIVE_ROOTS, PRIMITIVES_CSS, SKELETON, SPINNER,
  badgeClass, buttonClass, primitivesCss, skeletonClass,
} from '../src/client/visual/primitives.js';
import { VISUAL, assertNoRawColor } from '../src/client/visual/tokens.js';

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('visual primitives: every primitive carries the four interaction states', () => {
  const css = primitivesCss();
  for (const root of PRIMITIVE_ROOTS) {
    const cls = escapeRe(root);
    assert.match(css, new RegExp(`\\.${cls}:hover\\b`), root + ':hover');
    assert.match(css, new RegExp(`\\.${cls}:active\\b`), root + ':active');
    assert.match(css, new RegExp(`\\.${cls}:focus-visible\\b`), root + ':focus-visible');
    assert.match(css, new RegExp(`\\.${cls}\\[disabled\\]`), root + '[disabled]');
  }
});

test('visual primitives: hover transitions use VISUAL.motion.hover', () => {
  const css = primitivesCss();
  for (const root of PRIMITIVE_ROOTS) {
    const block = new RegExp(`\\.${escapeRe(root)}\\{[^}]*\\}`).exec(css)?.[0] ?? '';
    assert.ok(block.includes('transition:'), root + ' missing transition');
    assert.ok(block.includes(VISUAL.motion.hover), root + ' missing motion.hover');
  }
  assert.equal(/transition:\s*all/.test(css), false);
});

test('visual primitives: five badge tones use tertiary surface + primary text', () => {
  assert.deepEqual(BADGE_TONES, ['ok', 'warn', 'err', 'idle', 'info']);
  for (const tone of BADGE_TONES) {
    const cls = BADGE.tones[tone];
    const tokens = BADGE_TONE_TOKENS[tone];
    assert.ok(primitivesCss().includes(`.${cls}{background:${tokens.bg};color:${tokens.fg}}`), tone);
    if (tone !== 'idle') {
      assert.match(tokens.bg, /var\(--dsw-alias-state-[a-z]+-tertiary,/);
      assert.match(tokens.fg, /var\(--dsw-alias-state-[a-z]+-primary,/);
    }
  }
});

test('visual primitives: class helpers and all eight primitives are exported', () => {
  assert.equal(buttonClass(), BUTTON.base);
  assert.equal(buttonClass('primary'), `${BUTTON.base} ${BUTTON.primary}`);
  for (const variant of BUTTON_VARIANTS) assert.ok(buttonClass(variant).includes(BUTTON[variant]));
  assert.equal(badgeClass('warn'), `${BADGE.base} ${BADGE.tones.warn}`);
  assert.equal(skeletonClass('row'), `${SKELETON.base} ${SKELETON.row}`);
  assert.equal(skeletonClass(), `${SKELETON.base} ${SKELETON.text}`);
  assert.equal([CHIP, LEADING, DIVIDER, KBD, SPINNER].length, 5);
});

test('visual primitives: no raw colours outside var fallbacks', () => {
  assert.doesNotThrow(() => assertNoRawColor(primitivesCss()));
  assert.ok(PRIMITIVES_CSS.includes('dshh_v2_btn'));
});
