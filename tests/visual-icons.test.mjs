import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ICON_NAMES, ICON_SIZES, ICON_VIEWBOX, ICONS, assertIconClean, iconCss, iconMarkup, iconSize, renderIcon,
} from '../src/client/visual/icons.js';

function fakeDoc() {
  const make = (tag) => ({
    tagName: tag, attrs: {}, children: [],
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; },
    createElementNS(ns, t) { return make(t); },
    appendChild(kid) { kid.parentNode = this; this.children.push(kid); return kid; },
    append(kid) { kid.parentNode = this; this.children.push(kid); },
  });
  return { createElement: (tag) => make(tag), createElementNS: (ns, tag) => make(tag) };
}

test('visual icons: sizes are exactly 16/18/20 and fall back to 16', () => {
  assert.deepEqual(ICON_SIZES, [16, 18, 20]);
  assert.equal(iconSize(16), 16);
  assert.equal(iconSize(18), 18);
  assert.equal(iconSize(20), 20);
  assert.equal(iconSize(17), 16);
  assert.equal(iconSize(undefined), 16);
});

test('visual icons: markup uses viewBox 0 0 24 24 and currentColor for every icon', () => {
  assert.equal(ICON_VIEWBOX, '0 0 24 24');
  assert.ok(ICON_NAMES.length >= 8);
  for (const name of ICON_NAMES) {
    assert.ok(String(ICONS[name]).length > 0);
    for (const size of ICON_SIZES) {
      const svg = iconMarkup(name, size);
      assert.ok(svg.includes(`width="${size}" height="${size}"`));
      assert.ok(svg.includes('viewBox="0 0 24 24"'));
      assert.ok(svg.includes('stroke="currentColor"'));
      assert.ok(svg.includes('fill="none"'));
      assert.equal(/#[0-9a-f]{3,8}\b/i.test(svg), false);
      assert.equal(/fill="#[^"]*"/i.test(svg), false);
    }
  }
  const fallback = iconMarkup('does-not-exist', 18);
  assert.ok(fallback.includes(ICONS.alert));
  assert.equal(assertIconClean(), true);
});

test('visual icons: renderIcon builds one path element with attributes', () => {
  const doc = fakeDoc();
  const svg = renderIcon(doc, 'search', 20);
  assert.equal(svg.tagName, 'svg');
  assert.equal(svg.attrs.width, '20');
  assert.equal(svg.attrs.height, '20');
  assert.equal(svg.attrs.viewBox, '0 0 24 24');
  assert.equal(svg.attrs.stroke, 'currentColor');
  assert.equal(svg.attrs.fill, 'none');
  assert.equal(svg.children.length, 1);
  assert.equal(svg.children[0].tagName, 'path');
  assert.equal(svg.children[0].attrs.d, ICONS.search);
  assert.equal(renderIcon(doc, 'search', 99).attrs.width, '16');
});

test('visual icons: CSS exposes the three size classes with currentColor', () => {
  const css = iconCss();
  assert.ok(css.includes('.dshh_v2_icon_16{width:16px;height:16px}'));
  assert.ok(css.includes('.dshh_v2_icon_18{width:18px;height:18px}'));
  assert.ok(css.includes('.dshh_v2_icon_20{width:20px;height:20px}'));
  assert.ok(css.includes('color:currentColor'));
  assert.equal(/#[0-9a-f]{3,8}\b/i.test(css), false);
});
