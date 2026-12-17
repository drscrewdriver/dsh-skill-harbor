/**
 * dsh-skill-harbor — empty / loading / error states (0.9.84 slice).
 *
 * Native-DOM builders: each accepts a document and returns a node. The card
 * skeleton matches the real card height/padding and the row skeleton matches
 * the 40px row; ErrorVisual always carries an executable advice key plus the
 * reason and retry action.
 */
import { VISUAL, assertNoRawColor } from './tokens.js';
import { CARD_METRICS, cardHeight } from './card.js';
import { ROW_METRICS, rowHeight } from './row.js';
import { buttonClass, skeletonClass } from './primitives.js';

export const ERROR_DEFAULT_ADVICE_KEY = 'retry-then-check-connection';

export const STATE = {
  empty: 'dshh_v2_state_empty',
  emptyIcon: 'dshh_v2_state_empty_icon',
  emptyTitle: 'dshh_v2_state_empty_title',
  emptyHint: 'dshh_v2_state_empty_hint',
  error: 'dshh_v2_state_error',
  errorTitle: 'dshh_v2_state_error_title',
  errorReason: 'dshh_v2_state_error_reason',
  errorAdvice: 'dshh_v2_state_error_advice',
  errorRetry: 'dshh_v2_state_error_retry',
};

/** Metrics shared with the real card/row so a skeleton never shifts layout. */
export function skeletonMetrics(kind) {
  if (kind === 'card') {
    return { height: cardHeight(), paddingY: CARD_METRICS.paddingY, paddingX: CARD_METRICS.paddingX };
  }
  if (kind === 'row') {
    return { height: rowHeight(), paddingY: 0, paddingX: ROW_METRICS.paddingX };
  }
  return { height: 18, paddingY: 0, paddingX: 0 };
}

function el(doc, tag, className) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  return node;
}

function append(parent, child) {
  if (child !== null && child !== undefined) parent.appendChild(child);
  return child;
}

export function EmptyVisual(doc, props = {}) {
  const root = el(doc, 'div', STATE.empty);
  root.setAttribute('role', 'status');
  root.setAttribute('data-state', 'empty');
  const icon = el(doc, 'span', STATE.emptyIcon);
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = props.icon ?? '∅';
  append(root, icon);
  const title = el(doc, 'p', STATE.emptyTitle);
  title.textContent = props.title ?? '';
  append(root, title);
  if (props.hint) {
    const hint = el(doc, 'p', STATE.emptyHint);
    hint.textContent = props.hint;
    append(root, hint);
  }
  if (props.actionLabel && typeof props.onAction === 'function') {
    const button = el(doc, 'button', buttonClass('primary'));
    button.setAttribute('type', 'button');
    button.textContent = props.actionLabel;
    button.addEventListener?.('click', props.onAction);
    append(root, button);
  }
  return root;
}

export function SkeletonVisual(doc, kind = 'text') {
  const node = el(doc, 'div', skeletonClass(kind));
  node.setAttribute('data-skeleton', kind);
  node.setAttribute('aria-hidden', 'true');
  return node;
}

export function ErrorVisual(doc, props = {}) {
  const root = el(doc, 'div', STATE.error);
  root.setAttribute('role', 'alert');
  root.setAttribute('data-state', 'error');
  if (props.title) {
    const title = el(doc, 'p', STATE.errorTitle);
    title.textContent = props.title;
    append(root, title);
  }
  const reason = el(doc, 'p', STATE.errorReason);
  reason.textContent = props.reason ?? '';
  append(root, reason);
  const adviceKey = props.adviceKey && props.adviceKey.length > 0 ? props.adviceKey : ERROR_DEFAULT_ADVICE_KEY;
  const advice = el(doc, 'p', STATE.errorAdvice);
  advice.setAttribute('data-advice-key', adviceKey);
  advice.textContent = props.advice ?? adviceKey;
  append(root, advice);
  if (typeof props.onRetry === 'function' && props.retryLabel) {
    const retry = el(doc, 'button', `${buttonClass('ghost')} ${STATE.errorRetry}`);
    retry.setAttribute('type', 'button');
    retry.textContent = props.retryLabel;
    retry.addEventListener?.('click', props.onRetry);
    append(root, retry);
  }
  return root;
}

export function statesCss() {
  const v = VISUAL;
  const rules = [];
  const add = (selector, body) => { rules.push(`${selector}{${body}}`); };
  add(`.${STATE.empty}`, `box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${v.space[8]};min-height:160px;padding:${v.space[24]} ${v.space[12]};text-align:center`);
  add(`.${STATE.emptyIcon}`, `box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:${v.radius.pill};background:var(--dsw-alias-bg-module-platform, rgba(127,127,127,.10));color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8));font-size:${v.type.lg};line-height:${v.line.xl}`);
  add(`.${STATE.emptyTitle}`, `margin:0;font-size:${v.type.md};font-weight:${v.weight.semibold};line-height:${v.line.md};color:var(--dsw-alias-label-primary, inherit)`);
  add(`.${STATE.emptyHint}`, `margin:0;max-width:360px;font-size:${v.type.sm};line-height:${v.line.sm};color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8))`);
  add(`.${STATE.error}`, `box-sizing:border-box;display:flex;flex-direction:column;align-items:flex-start;gap:${v.space[6]};padding:${v.space[16]};border:1px solid var(--dsw-alias-state-error-primary, rgba(245,108,108,.45));border-radius:${v.radius.md};background:var(--dsw-alias-state-error-tertiary, rgba(245,108,108,.10))`);
  add(`.${STATE.errorTitle}`, `margin:0;font-size:${v.type.base};font-weight:${v.weight.semibold};line-height:${v.line.base};color:var(--dsw-alias-state-error-primary, rgba(245,108,108,.95))`);
  add(`.${STATE.errorReason}`, `margin:0;font-size:${v.type.base};line-height:${v.line.base};color:var(--dsw-alias-label-primary, inherit);word-break:break-word`);
  add(`.${STATE.errorAdvice}`, `margin:0;font-size:${v.type.sm};line-height:${v.line.sm};color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9))`);
  add(`.${STATE.errorRetry}`, 'align-self:flex-start');
  return assertNoRawColor(rules.join('\n'));
}

export const STATES_CSS = statesCss();
