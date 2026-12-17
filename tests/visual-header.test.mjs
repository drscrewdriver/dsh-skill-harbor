import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  HEADER, HEADER_CSS, HEADER_STYLE_ID, HeaderVisual, TABS, TabBarVisual,
  headerCss, injectHeaderStyles, tabCountBadge, tabbarClass,
} from '../src/client/visual/header.js';
import { createPage } from '../src/client/page.js';
import { createShell } from '../src/client/shell.js';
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
    click() { this.listeners.click?.(); },
    get textContent() { return this._text !== '' ? this._text : this.children.map((c) => c.textContent).join(''); },
    set textContent(v) { this._text = String(v); },
  };
  Object.defineProperty(n, 'className', {
    get() { return this.attrs.class; },
    set(v) { this.attrs.class = String(v); },
  });
  n.classList = {
    add(name) { const list = (n.attrs.class || '').split(/\s+/).filter(Boolean); if (!list.includes(name)) list.push(name); n.attrs.class = list.join(' '); },
    remove(name) { n.attrs.class = (n.attrs.class || '').split(/\s+/).filter((x) => x && x !== name).join(' '); },
    contains(name) { return (n.attrs.class || '').split(/\s+/).includes(name); },
  };
  return n;
}
function fakeDoc() {
  const head = node('head');
  const doc = {
    head, body: node('body'),
    createElement: (tag) => node(tag),
    createTextNode: (text) => { const n = node('#text'); n.textContent = text; return n; },
    getElementById: (id) => head.children.find((c) => c.id === id) ?? null,
  };
  return doc;
}
function walk(n, out = []) {
  out.push(n);
  for (const c of n.children ?? []) if (c && typeof c === 'object') walk(c, out);
  return out;
}

test('visual header: underline/pills variants and narrow switch', () => {
  assert.equal(tabbarClass(), `${TABS.bar} ${TABS.underline}`);
  assert.equal(tabbarClass('pills'), `${TABS.bar} ${TABS.pills}`);
  assert.equal(tabbarClass('underline', true), `${TABS.bar} ${TABS.underline} ${TABS.narrow}`);
  assert.equal(tabbarClass('pills', true), `${TABS.bar} ${TABS.pills} ${TABS.narrow}`);
});

test('visual header: zero or missing counts do not render a badge', () => {
  const doc = fakeDoc();
  assert.equal(tabCountBadge(doc, 0), null);
  assert.equal(tabCountBadge(doc, undefined), null);
  assert.equal(tabCountBadge(doc, null), null);
  assert.equal(tabCountBadge(doc, Number.NaN), null);
  const badge = tabCountBadge(doc, 3, 'warn');
  assert.equal(badge.className, TABS.count);
  assert.equal(badge.attrs['data-tone'], 'warn');
  assert.equal(badge.textContent, '3');
});

test('visual header: renders icon, 18/600 title, subtitle, refresh and close', () => {
  const doc = fakeDoc();
  const calls = [];
  const head = HeaderVisual(doc, { title: '技能港湾', subtitle: '本机', icon: '◈', refreshLabel: '刷新', closeLabel: '关闭', onRefresh: () => calls.push('refresh'), onClose: () => calls.push('close') });
  assert.equal(head.className, HEADER.base);
  const nodes = walk(head);
  assert.equal(nodes.find((n) => n.className === HEADER.icon)?.textContent, '◈');
  assert.equal(nodes.find((n) => n.className === HEADER.title)?.textContent, '技能港湾');
  assert.equal(nodes.find((n) => n.className === HEADER.subtitle)?.textContent, '本机');
  const refresh = nodes.find((n) => n.className === HEADER.refresh);
  const close = nodes.find((n) => n.className === HEADER.close);
  assert.equal(refresh.textContent, '刷新');
  assert.equal(close.attrs['aria-label'], '关闭');
  refresh.click(); close.click();
  assert.deepEqual(calls, ['refresh', 'close']);
  const css = headerCss();
  assert.match(css, new RegExp(`\\.${HEADER.icon}\\{[^}]*width:20px;height:20px`));
  assert.ok(css.includes('font-size:18px;font-weight:600'));
  assert.ok(css.includes('font-size:12px'));
  assert.ok(css.includes('position:sticky;top:0'));
});

test('visual header: tab bar renders active state, counts, zero omission and switches', () => {
  const doc = fakeDoc();
  const selected = [];
  const tabs = [
    { key: 'skills', label: '已安装', icon: '◇', count: 0 },
    { key: 'market', label: '市场', icon: '◈', count: 2, tone: 'warn' },
  ];
  const bar = TabBarVisual(doc, { tabs, active: 'skills', variant: 'pills', narrow: true, onSelect: (key) => selected.push(key) });
  assert.equal(bar.node.attrs.role, 'tablist');
  assert.equal(bar.node.attrs['data-variant'], 'pills');
  assert.ok(bar.node.className.includes(TABS.pills));
  assert.ok(bar.node.className.includes(TABS.narrow));
  const buttons = walk(bar.node).filter((n) => n.attrs.role === 'tab');
  assert.equal(buttons.length, 2);
  assert.equal(buttons[0].attrs['data-tab'], 'skills');
  assert.equal(buttons[0].attrs['aria-selected'], 'true');
  assert.ok(buttons[0].className.includes(TABS.active));
  assert.ok(buttons[0].className.includes(TABS.tabNarrow));
  assert.equal(buttons[0].children.length, 2, 'zero count renders no badge');
  assert.equal(buttons[1].children.length, 3, 'count > 0 renders a badge');
  assert.equal(buttons[1].children[2].className, TABS.count);
  assert.equal(buttons[1].children[2].attrs['data-tone'], 'warn');
  buttons[1].click();
  assert.deepEqual(selected, ['market']);
  assert.equal(buttons[0].attrs['aria-selected'], 'false');
  assert.equal(buttons[0].className.includes(TABS.active), false);
  assert.equal(buttons[1].attrs['aria-selected'], 'true');
  assert.ok(buttons[1].className.includes(TABS.active));
  const css = headerCss();
  assert.ok(css.includes(`.${TABS.pills} .${TABS.active}`));
  assert.ok(css.includes(`.${TABS.narrow} .${TABS.label}`));
  assert.ok(css.includes('display:none'));
});

test('visual header: injects CSS once per document and refcounts disposal', () => {
  const doc = fakeDoc();
  const off1 = injectHeaderStyles(doc);
  const off2 = injectHeaderStyles(doc);
  const styles = doc.head.children.filter((c) => c.id === HEADER_STYLE_ID);
  assert.equal(styles.length, 1);
  assert.equal(styles[0].textContent, HEADER_CSS);
  off1();
  assert.equal(doc.head.children.some((c) => c.id === HEADER_STYLE_ID), true);
  off2();
  assert.equal(doc.head.children.some((c) => c.id === HEADER_STYLE_ID), false);
});

test('visual header: page.js wires the v2 header, tab bar and stylesheet', () => {
  const doc = fakeDoc();
  const t = (key) => key;
  const view = createPage({ doc, t, title: 'Harbor', subtitle: 'Local', items: [] });
  const nodes = walk(view.shell.node);
  assert.ok(nodes.some((n) => n.className === HEADER.base), 'page header is the v2 header');
  assert.ok(nodes.some((n) => String(n.className).includes(TABS.bar)), 'page tab bar is the v2 tab bar');
  assert.equal(doc.head.children.some((c) => c.id === HEADER_STYLE_ID), true);
  view.setTab('market');
  assert.equal(view.tab(), 'market');
});

test('visual header: createShell stays backward compatible without overrides', () => {
  const doc = fakeDoc();
  const shell = createShell({ doc, tabs: [{ key: 'a', label: 'A' }], title: 'Old' });
  const nodes = walk(shell.node);
  assert.ok(nodes.some((n) => n.className === 'dshh-shell-head'));
  assert.ok(nodes.some((n) => n.className === 'dshh-shell-tabs'));
});

test('visual header: no raw colours outside var fallbacks', () => {
  assert.doesNotThrow(() => assertNoRawColor(headerCss()));
});
