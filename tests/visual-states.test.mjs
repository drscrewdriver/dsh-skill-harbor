import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EmptyVisual, ErrorVisual, ERROR_DEFAULT_ADVICE_KEY, SkeletonVisual, STATE,
  skeletonMetrics, statesCss,
} from '../src/client/visual/states.js';
import { CARD_METRICS, cardHeight } from '../src/client/visual/card.js';
import { ROW_METRICS, rowHeight } from '../src/client/visual/row.js';
import { SKELETON, SKELETON_SIZE, buttonClass, primitivesCss } from '../src/client/visual/primitives.js';
import { assertNoRawColor } from '../src/client/visual/tokens.js';

function node(tag) {
  return {
    tagName: tag, className: '', attrs: {}, children: [], listeners: {}, textContent: '',
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; },
    appendChild(child) { this.children.push(child); return child; },
    addEventListener(type, fn) { this.listeners[type] = fn; },
  };
}
const doc = { createElement: node };

test('visual states: EmptyVisual renders icon, title, hint and CTA', () => {
  let clicked = 0;
  const root = EmptyVisual(doc, { title: '还没有连接器', hint: '先导入一个连接器', actionLabel: '导入连接器', onAction: () => { clicked += 1; } });
  assert.equal(root.className, STATE.empty);
  assert.equal(root.attrs.role, 'status');
  assert.equal(root.attrs['data-state'], 'empty');
  assert.equal(root.children.length, 4);
  assert.equal(root.children[0].className, STATE.emptyIcon);
  assert.equal(root.children[0].textContent, '∅');
  assert.equal(root.children[1].textContent, '还没有连接器');
  assert.equal(root.children[2].textContent, '先导入一个连接器');
  const button = root.children[3];
  assert.ok(button.className.includes(buttonClass('primary')));
  assert.equal(button.textContent, '导入连接器');
  button.listeners.click();
  assert.equal(clicked, 1);
  const css = statesCss();
  assert.match(css, new RegExp(`\\.${STATE.emptyIcon}\\{[^}]*width:40px;height:40px`));
  assert.ok(css.includes('font-size:15px;font-weight:600'));
  assert.ok(css.includes('font-size:12px;line-height:18px'));
});

test('visual states: skeleton sizes equal the real card/row metrics', () => {
  assert.deepEqual(skeletonMetrics('card'), { height: cardHeight(), paddingY: CARD_METRICS.paddingY, paddingX: CARD_METRICS.paddingX });
  assert.deepEqual(skeletonMetrics('row'), { height: rowHeight(), paddingY: 0, paddingX: ROW_METRICS.paddingX });
  assert.equal(skeletonMetrics('row').height, 40);
  assert.deepEqual(skeletonMetrics('text'), { height: 18, paddingY: 0, paddingX: 0 });
  assert.equal(SKELETON_SIZE.card, cardHeight());
  assert.equal(SKELETON_SIZE.row, rowHeight());
  assert.equal(SKELETON_SIZE.text, 18);
  assert.ok(primitivesCss().includes(`.${SKELETON.card}{height:${cardHeight()}px`));
  assert.ok(primitivesCss().includes(`.${SKELETON.row}{height:${rowHeight()}px`));
  const card = SkeletonVisual(doc, 'card');
  assert.equal(card.className, `${SKELETON.base} ${SKELETON.card}`);
  assert.equal(card.attrs['data-skeleton'], 'card');
  assert.equal(card.attrs['aria-hidden'], 'true');
});

test('visual states: ErrorVisual always carries an executable advice key and retry', () => {
  let retried = 0;
  const root = ErrorVisual(doc, { title: '连接失败', reason: 'connection refused', adviceKey: 'check-daemon-and-retry', advice: '确认本地服务已启动后重试', retryLabel: '重试', onRetry: () => { retried += 1; } });
  assert.equal(root.className, STATE.error);
  assert.equal(root.attrs.role, 'alert');
  assert.equal(root.children[1].textContent, 'connection refused');
  const advice = root.children[2];
  assert.equal(advice.attrs['data-advice-key'], 'check-daemon-and-retry');
  assert.equal(advice.textContent, '确认本地服务已启动后重试');
  const retry = root.children[3];
  assert.ok(retry.className.includes(STATE.errorRetry));
  retry.listeners.click();
  assert.equal(retried, 1);
});

test('visual states: missing adviceKey falls back to a non-empty key', () => {
  const root = ErrorVisual(doc, { reason: 'boom' });
  const advice = root.children.find((c) => c.className === STATE.errorAdvice);
  assert.equal(advice.attrs['data-advice-key'], ERROR_DEFAULT_ADVICE_KEY);
  assert.ok(advice.attrs['data-advice-key'].length > 0);
  assert.equal(advice.textContent, ERROR_DEFAULT_ADVICE_KEY);
});

test('visual states: error surfaces use host state tokens, no raw colours', () => {
  const css = statesCss();
  assert.match(css, new RegExp(`\\.${STATE.error}\\{[^}]*background:var\\(--dsw-alias-state-error-tertiary`));
  assert.ok(css.includes('border:1px solid var(--dsw-alias-state-error-primary'));
  assert.doesNotThrow(() => assertNoRawColor(css));
});
