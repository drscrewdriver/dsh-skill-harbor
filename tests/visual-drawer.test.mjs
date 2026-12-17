import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DRAWER, DRAWER_CSS, DRAWER_STYLE_ID, DrawerVisual, drawerCss, drawerDuration,
  injectDrawerStyles, restoreFocus,
} from '../src/client/visual/drawer.js';
import { DETAIL_CLASS, createDrawer } from '../src/client/detail.js';
import { VISUAL, assertNoRawColor } from '../src/client/visual/tokens.js';

function node(tag) {
  const n = {
    tagName: tag, attrs: {}, children: [], listeners: {}, text: '', _text: '', parentNode: null, id: '',
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; },
    append(...kids) { for (const k of kids) { k.parentNode = this; this.children.push(k); } },
    appendChild(kid) { kid.parentNode = this; this.children.push(kid); return kid; },
    replaceChildren(...kids) { for (const k of kids) k.parentNode = this; this.children = kids; },
    removeChild(kid) { const i = this.children.indexOf(kid); if (i >= 0) this.children.splice(i, 1); kid.parentNode = null; },
    remove() { this.parentNode?.removeChild(this); },
    addEventListener(type, fn) { this.listeners[type] = fn; },
    click(event) { this.listeners.click?.(event ?? { target: this }); },
    get textContent() { return this._text !== '' ? this._text : this.children.map((c) => c.textContent).join(''); },
    set textContent(v) { this._text = String(v); },
  };
  Object.defineProperty(n, 'className', { get() { return this.attrs.class; }, set(v) { this.attrs.class = String(v); } });
  return n;
}
function fakeDoc() {
  const head = node('head');
  const doc = {
    head, activeElement: null,
    createElement: (tag) => node(tag),
    createTextNode: (text) => { const n = node('#text'); n.textContent = text; return n; },
    addEventListener() {},
    getElementById: (id) => head.children.find((c) => c.id === id) ?? null,
  };
  return doc;
}
function walk(n, out = []) {
  out.push(n);
  for (const c of n.children ?? []) if (c && typeof c === 'object') walk(c, out);
  return out;
}

test('visual drawer: duration uses motion.enter and motion.reduce', () => {
  assert.equal(drawerDuration(false), VISUAL.motion.enter);
  assert.equal(drawerDuration(false), '180ms');
  assert.equal(drawerDuration(true), VISUAL.motion.reduce);
  assert.equal(drawerDuration(true), '0ms');
});

test('visual drawer: restoreFocus calls focus and tolerates missing targets', () => {
  let calls = 0;
  assert.equal(restoreFocus({ focus: () => { calls += 1; } }), true);
  assert.equal(calls, 1);
  assert.equal(restoreFocus(null), false);
  assert.equal(restoreFocus({}), false);
  assert.equal(restoreFocus({ focus: () => { throw new Error('gone'); } }), false);
});

test('visual drawer: DrawerVisual renders scrim, dialog, title and close', () => {
  const doc = fakeDoc();
  let closed = 0;
  const child = node('p'); child.textContent = 'detail';
  const overlay = DrawerVisual(doc, { title: 'Files', children: [child], onClose: () => { closed += 1; }, closeLabel: '关闭' });
  assert.equal(overlay.className, DRAWER.overlay);
  const all = walk(overlay);
  const panel = all.find((n) => n.className === DRAWER.panel);
  assert.equal(panel.attrs.role, 'dialog');
  assert.equal(panel.attrs['aria-modal'], 'true');
  assert.equal(all.find((n) => n.className === DRAWER.title).textContent, 'Files');
  assert.ok(all.some((n) => n.textContent === 'detail'));
  overlay.click({ target: overlay });
  assert.equal(closed, 1);
  const close = all.find((n) => n.className === DRAWER.close);
  close.click();
  assert.equal(closed, 2);
  const hidden = DrawerVisual(doc, { open: false, title: 'x' });
  assert.equal(hidden.attrs.hidden, 'true');
});

test('visual drawer: 420px/100% layout, translateX, reduced-motion and hidden rules', () => {
  const css = drawerCss();
  assert.ok(css.includes('width:420px;max-width:100%'));
  assert.ok(css.includes('background:var(--dsw-alias-bg-overlay'));
  assert.ok(css.includes('translateX(0)'));
  assert.ok(css.includes('translateX(100%)'));
  assert.ok(css.includes('180ms'));
  assert.ok(css.includes('@media (max-width:639px)'));
  assert.ok(css.includes('@media (prefers-reduced-motion:reduce)'));
  assert.ok(css.includes('transition-duration:0ms'));
  assert.ok(css.includes('[hidden]{display:none}'));
  assert.doesNotThrow(() => assertNoRawColor(css));
  assert.ok(DRAWER_CSS.includes('dshh_v2_drawer'));
});

test('visual drawer: injects CSS once per document and refcounts disposal', () => {
  const doc = fakeDoc();
  const off1 = injectDrawerStyles(doc);
  const off2 = injectDrawerStyles(doc);
  const styles = doc.head.children.filter((c) => c.id === DRAWER_STYLE_ID);
  assert.equal(styles.length, 1);
  assert.equal(styles[0].textContent, DRAWER_CSS);
  off1();
  assert.equal(doc.head.children.some((c) => c.id === DRAWER_STYLE_ID), true);
  off2();
  assert.equal(doc.head.children.some((c) => c.id === DRAWER_STYLE_ID), false);
});

test('visual drawer: detail.js uses v2 classes and restores focus on close', () => {
  const doc = fakeDoc();
  let focused = 0;
  doc.activeElement = { focus: () => { focused += 1; } };
  const drawer = createDrawer({ doc });
  assert.ok(drawer.node.className.includes(DETAIL_CLASS.overlay));
  assert.ok(drawer.node.className.includes(DRAWER.overlay));
  assert.ok(drawer.panel.className.includes(DETAIL_CLASS.panel));
  assert.ok(drawer.panel.className.includes(DRAWER.panel));
  assert.equal(doc.head.children.some((c) => c.id === DRAWER_STYLE_ID), true);
  drawer.open({ name: 'x', path: '/x', writable: false });
  drawer.close();
  assert.equal(focused, 1);
  assert.equal(drawer.isOpen(), false);
});
