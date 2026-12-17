import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SKILLS_SKIN, SKILLS_SKIN_CSS, SKILLS_SKIN_STYLE_ID, injectSkinSkillsStyles,
  renderSkillRow, selectionCount, skillStatus, skillsSkinCss, statusToneClass, toggleSelection,
} from '../src/client/visual/skin-skills.js';
import { assertNoRawColor } from '../src/client/visual/tokens.js';

function node(tag) {
  const n = {
    tagName: tag, attrs: {}, children: [], listeners: {}, _text: '', parentNode: null, id: '', checked: false,
    setAttribute(k, v) { this.attrs[k] = String(v); },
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
function walk(n, out = []) { out.push(n); for (const c of n.children ?? []) if (c && typeof c === 'object') walk(c, out); return out; }

test('visual skills: batch selection toggle is pure and counts arrays/sets', () => {
  const original = ['a'];
  const added = toggleSelection(original, 'b');
  assert.deepEqual(original, ['a'], 'input is not mutated');
  assert.deepEqual(added, ['a', 'b']);
  assert.deepEqual(toggleSelection(added, 'a'), ['b']);
  assert.deepEqual(toggleSelection(new Set(['x']), 'y'), ['x', 'y']);
  assert.equal(selectionCount(['a', 'b']), 2);
  assert.equal(selectionCount(new Set(['a'])), 1);
  assert.equal(selectionCount(null), 0);
});

test('visual skills: status mapping covers linked/provider/writable/readonly/disabled', () => {
  assert.deepEqual(skillStatus({ fileState: 'linked' }), { tone: 'ok', key: 'linked' });
  assert.deepEqual(skillStatus({ fileState: 'provider-file' }), { tone: 'idle', key: 'provider' });
  assert.deepEqual(skillStatus({ writable: true }), { tone: 'ok', key: 'writable' });
  assert.deepEqual(skillStatus({ writable: false }), { tone: 'warn', key: 'readonly' });
  assert.deepEqual(skillStatus({ disabled: true }), { tone: 'idle', key: 'disabled' });
  assert.equal(statusToneClass('ok'), `${SKILLS_SKIN.status} ${SKILLS_SKIN.statusOk}`);
  assert.equal(statusToneClass('warn'), `${SKILLS_SKIN.status} ${SKILLS_SKIN.statusWarn}`);
  assert.equal(statusToneClass('err'), `${SKILLS_SKIN.status} ${SKILLS_SKIN.statusErr}`);
  assert.equal(statusToneClass('idle'), `${SKILLS_SKIN.status} ${SKILLS_SKIN.statusIdle}`);
});

test('visual skills: row renders checkbox, title/meta, status badge and handlers', () => {
  const doc = fakeDoc();
  let opened = null;
  let toggled = null;
  const row = renderSkillRow(doc, { name: 'alpha', source: 'user-dsh', fileState: 'linked', modelInvocable: true }, {
    selected: true, onOpen: (skill) => { opened = skill; }, onToggle: (checked, id) => { toggled = [checked, id]; },
  });
  assert.ok(row.className.includes(SKILLS_SKIN.row));
  assert.ok(row.className.includes(SKILLS_SKIN.selected));
  assert.equal(row.attrs['data-skill'], 'alpha');
  assert.equal(row.attrs['data-selected'], 'true');
  const nodes = walk(row);
  const check = nodes.find((n) => n.className === SKILLS_SKIN.check);
  assert.equal(check.attrs.type, 'checkbox');
  assert.equal(check.checked, true);
  check.checked = false;
  check.listeners.change();
  assert.deepEqual(toggled, [false, 'alpha']);
  const main = nodes.find((n) => n.className === SKILLS_SKIN.main);
  main.listeners.click();
  assert.equal(opened.name, 'alpha');
  assert.equal(nodes.find((n) => n.className === SKILLS_SKIN.name).textContent, 'alpha');
  assert.ok(nodes.find((n) => n.className === SKILLS_SKIN.meta).textContent.includes('user-dsh'));
  const badge = nodes.find((n) => String(n.className).includes(SKILLS_SKIN.status));
  assert.equal(badge.textContent, 'linked');
  assert.equal(badge.attrs['data-tone'], 'ok');
});

test('visual skills: CSS pins 40px rows, selected bar, 13-500 title and badge tones', () => {
  const css = skillsSkinCss();
  assert.ok(css.includes('min-height:40px'));
  assert.ok(css.includes('font-size:13px;font-weight:500'));
  assert.ok(css.includes('font-size:12px;font-weight:400;line-height:18px'));
  assert.ok(css.includes(`.${SKILLS_SKIN.selected}`));
  assert.ok(css.includes('inset 2px 0 0 var(--dsw-alias-brand-primary'));
  assert.ok(css.includes('.dshh_v2_skill_status_ok'));
  assert.ok(css.includes('.dshh_v2_skill_status_warn'));
  assert.ok(css.includes('.dshh_v2_skill_status_err'));
  assert.ok(css.includes('.dshh_v2_skill_status_idle'));
  assert.ok(css.includes('@container (max-width:639px)'));
  assert.ok(css.includes('accent-color:var(--dsw-alias-brand-primary'));
  assert.doesNotThrow(() => assertNoRawColor(css));
  assert.ok(SKILLS_SKIN_CSS.includes('dshh_v2_skill_row'));
});

test('visual skills: injects CSS once per document and refcounts disposal', () => {
  const doc = fakeDoc();
  const off1 = injectSkinSkillsStyles(doc);
  const off2 = injectSkinSkillsStyles(doc);
  const styles = doc.head.children.filter((c) => c.id === SKILLS_SKIN_STYLE_ID);
  assert.equal(styles.length, 1);
  assert.equal(styles[0].textContent, SKILLS_SKIN_CSS);
  off1();
  assert.equal(doc.head.children.some((c) => c.id === SKILLS_SKIN_STYLE_ID), true);
  off2();
  assert.equal(doc.head.children.some((c) => c.id === SKILLS_SKIN_STYLE_ID), false);
});
