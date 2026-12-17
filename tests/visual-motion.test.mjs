import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MOTION_CSS, MOTION_STYLE_ID, MOTION_TRANSITION_PROPERTIES, injectMotionStyles, motionCss, transitionFor,
} from '../src/client/visual/motion.js';
import { assertNoRawColor } from '../src/client/visual/tokens.js';

const here = dirname(fileURLToPath(import.meta.url));

test('visual motion: explicit transition properties and no all', () => {
  assert.ok(MOTION_TRANSITION_PROPERTIES.includes('opacity'));
  const rule = transitionFor(['opacity', 'transform'], '120ms');
  assert.match(rule, /opacity, transform/);
  assert.match(rule, /120ms/);
  assert.equal(/\ball\b/.test(rule), false);
  assert.equal(transitionFor(['all']), 'none');
  assert.equal(/\ball\b/.test(transitionFor(['all', 'color'])), false);
});

test('visual motion: focus ring, shimmer and reduced-motion stop', () => {
  const css = motionCss();
  assert.ok(css.includes('var(--dsw-focus-ring-color'));
  assert.ok(css.includes(':focus-visible'));
  assert.ok(css.includes('animation:dshh_v2_shimmer'));
  assert.ok(css.includes('@media (prefers-reduced-motion:reduce)'));
  assert.ok(css.includes('animation:none!important'));
  assert.ok(css.includes('transition-duration:0ms!important'));
  assert.equal(/transition\s*:\s*all/i.test(css), false);
  assert.doesNotThrow(() => assertNoRawColor(css));
  assert.ok(MOTION_CSS.includes('dshh_v2_transition'));
});

test('visual motion: zero transition: all across visual modules', () => {
  const dir = join(here, '..', 'src', 'client', 'visual');
  const offenders = [];
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.js')) continue;
    const text = readFileSync(join(dir, name), 'utf8');
    if (/transition\s*:\s*all/i.test(text)) offenders.push(name);
  }
  assert.deepEqual(offenders, []);
});

test('visual motion: injects CSS once per document and refcounts disposal', () => {
  function node(tag) {
    const n = { tagName: tag, id: '', textContent: '', parentNode: null, children: [],
      appendChild(kid) { kid.parentNode = this; this.children.push(kid); return kid; },
      removeChild(kid) { const i = this.children.indexOf(kid); if (i >= 0) this.children.splice(i, 1); kid.parentNode = null; } };
    return n;
  }
  const head = node('head');
  const doc = { head, createElement: (tag) => node(tag) };
  const off1 = injectMotionStyles(doc);
  const off2 = injectMotionStyles(doc);
  assert.equal(head.children.filter((c) => c.id === MOTION_STYLE_ID).length, 1);
  off1();
  assert.equal(head.children.some((c) => c.id === MOTION_STYLE_ID), true);
  off2();
  assert.equal(head.children.some((c) => c.id === MOTION_STYLE_ID), false);
});
