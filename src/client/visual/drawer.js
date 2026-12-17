/**
 * dsh-skill-harbor — visual drawer (0.9.86 slice).
 *
 * Right-side 420px overlay drawer (100% on narrow screens) with bg-overlay
 * scrim, translateX enter in motion.enter (0ms under reduced motion), Esc/scrim
 * close and focus restore. detail.js imports the v2 classes and focus helper.
 */
import { VISUAL, assertNoRawColor } from './tokens.js';

export const DRAWER_STYLE_ID = 'dshh-v2-drawer-style';

export const DRAWER = {
  overlay: 'dshh_v2_drawer_overlay',
  panel: 'dshh_v2_drawer',
  header: 'dshh_v2_drawer_header',
  title: 'dshh_v2_drawer_title',
  close: 'dshh_v2_drawer_close',
  body: 'dshh_v2_drawer_body',
};

/** Enter duration: motion.enter normally, zero under prefers-reduced-motion. */
export function drawerDuration(reducedMotion) {
  return reducedMotion ? VISUAL.motion.reduce : VISUAL.motion.enter;
}

/** Return focus to the element that opened the drawer. */
export function restoreFocus(previous) {
  if (previous === null || previous === undefined || typeof previous.focus !== 'function') return false;
  try {
    previous.focus();
    return true;
  } catch {
    return false;
  }
}

function el(doc, tag, className) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  return node;
}

export function DrawerVisual(doc, props = {}) {
  const overlay = el(doc, 'div', DRAWER.overlay);
  if (props.open === false) overlay.setAttribute('hidden', 'true');
  overlay.setAttribute('data-state', props.open === false ? 'closed' : 'open');
  const panel = el(doc, 'aside', DRAWER.panel);
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', props.title ?? '');
  const header = el(doc, 'header', DRAWER.header);
  const title = el(doc, 'h2', DRAWER.title);
  title.textContent = props.title ?? '';
  header.appendChild(title);
  if (typeof props.onClose === 'function') {
    const close = el(doc, 'button', DRAWER.close);
    close.setAttribute('type', 'button');
    close.setAttribute('title', props.closeLabel ?? '关闭');
    close.setAttribute('aria-label', props.closeLabel ?? '关闭');
    close.textContent = '✕';
    close.addEventListener?.('click', props.onClose);
    header.appendChild(close);
  }
  panel.appendChild(header);
  const body = el(doc, 'div', DRAWER.body);
  for (const child of props.children ?? []) {
    if (child !== null && child !== undefined) body.appendChild(child);
  }
  panel.appendChild(body);
  panel.addEventListener?.('click', (event) => event?.stopPropagation?.());
  overlay.appendChild(panel);
  overlay.addEventListener?.('click', (event) => {
    if (event?.target === overlay && typeof props.onClose === 'function') props.onClose();
  });
  return overlay;
}

export function drawerCss() {
  const v = VISUAL;
  const m = v.motion;
  const rules = [];
  const add = (selector, body) => { rules.push(`${selector}{${body}}`); };
  const focus = 'outline:2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary, rgba(127,127,127,.6)));outline-offset:2px';
  add(`.${DRAWER.overlay}`, `position:fixed;inset:0;z-index:20;display:flex;justify-content:flex-end;background:var(--dsw-alias-bg-overlay, rgba(15,23,42,.45));transition:opacity ${m.enter} ${m.easing}`);
  add(`.${DRAWER.overlay}[hidden]`, 'display:none');
  add(`.${DRAWER.panel}`, `box-sizing:border-box;position:relative;display:flex;flex-direction:column;gap:${v.space[8]};width:420px;max-width:100%;height:100%;padding:${v.space[16]};background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-base, #fff));color:var(--dsw-alias-label-primary, inherit);border-left:1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.2));box-shadow:${v.elevation.e3};transform:translateX(0);transition:transform ${m.enter} ${m.easing};animation:dshh_v2_drawer_enter ${m.enter} ${m.easing}`);
  add(`.${DRAWER.header}`, `display:flex;align-items:center;gap:${v.space[8]};min-width:0`);
  add(`.${DRAWER.title}`, `margin:0;flex:1 1 auto;min-width:0;font-size:${v.type.md};font-weight:${v.weight.semibold};line-height:${v.line.md};color:var(--dsw-alias-label-primary, inherit);overflow:hidden;text-overflow:ellipsis;white-space:nowrap`);
  add(`.${DRAWER.close}`, `box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;border:0;border-radius:${v.radius.sm};background:transparent;color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8));font:inherit;cursor:pointer;transition:background-color ${m.hover} ${m.easing},opacity ${m.hover} ${m.easing}`);
  add(`.${DRAWER.close}:hover`, 'background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10));color:var(--dsw-alias-label-primary, inherit)');
  add(`.${DRAWER.close}:active`, 'opacity:.86');
  add(`.${DRAWER.close}:focus-visible`, focus);
  add(`.${DRAWER.close}[disabled]`, 'opacity:.5;cursor:not-allowed');
  add(`.${DRAWER.body}`, `flex:1 1 auto;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:${v.space[8]}`);
  add(`.${DRAWER.panel} .dshh-detail-head`, 'display:flex;align-items:center;gap:' + v.space[8] + ';min-width:0');
  add(`.${DRAWER.panel} .dshh-detail-title`, `flex:1 1 auto;min-width:0;font-size:${v.type.md};font-weight:${v.weight.semibold};line-height:${v.line.md};overflow:hidden;text-overflow:ellipsis;white-space:nowrap`);
  add(`.${DRAWER.panel} .dshh-detail-close`, `box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border:0;border-radius:${v.radius.sm};background:transparent;color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8));cursor:pointer`);
  add(`.${DRAWER.panel} .dshh-detail-section`, 'flex:1 1 auto;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:' + v.space[6]);
  add(`.${DRAWER.panel} .dshh-detail-fact`, `display:flex;gap:${v.space[8]};font-size:${v.type.sm};line-height:${v.line.sm}`);
  add(`.${DRAWER.panel} .dshh-detail-fact-key`, 'flex:0 0 130px;color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8))');
  add(`.${DRAWER.panel} .dshh-detail-fact-value`, 'flex:1 1 auto;min-width:0;word-break:break-word;color:var(--dsw-alias-label-primary, inherit)');
  add(`.${DRAWER.panel} .dshh-detail-actions`, 'display:flex;justify-content:flex-end;gap:' + v.space[6]);
  add(`.${DRAWER.panel} .dshh-btn`, `height:28px;padding:0 ${v.space[12]};border:1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.35));border-radius:${v.radius.sm};background:transparent;color:var(--dsw-alias-label-primary, inherit);font:inherit;font-size:${v.type.sm};cursor:pointer`);
  add(`.${DRAWER.panel} .dshh-btn-danger`, 'border-color:var(--dsw-alias-state-error-primary, rgba(245,108,108,.45));color:var(--dsw-alias-state-error-primary, rgba(245,108,108,.95))');
  rules.push('@keyframes dshh_v2_drawer_enter{from{transform:translateX(100%);opacity:.6}to{transform:translateX(0);opacity:1}}');
  rules.push('@media (max-width:639px){.' + DRAWER.overlay + ' .' + DRAWER.panel + '{width:100%}}');
  rules.push('@container (max-width:639px){.' + DRAWER.overlay + ' .' + DRAWER.panel + '{width:100%}}');
  rules.push('@media (prefers-reduced-motion:reduce){.' + DRAWER.overlay + '{transition-duration:' + m.reduce + ';animation:none}.' + DRAWER.panel + '{transition-duration:' + m.reduce + ';animation:none}}');
  return assertNoRawColor(rules.join('\n'));
}

export const DRAWER_CSS = drawerCss();

const injected = new WeakMap();

export function injectDrawerStyles(doc) {
  const host = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (host === undefined || host === null || typeof host.createElement !== 'function' || !host.head) return () => {};
  let live = injected.get(host);
  if (live === undefined) {
    const node = host.createElement('style');
    node.id = DRAWER_STYLE_ID;
    node.textContent = drawerCss();
    host.head.appendChild(node);
    live = { node, refs: 0 };
    injected.set(host, live);
  }
  const record = live;
  record.refs += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    record.refs -= 1;
    if (record.refs > 0) return;
    injected.delete(host);
    try {
      const parent = record.node.parentNode;
      if (parent && typeof parent.removeChild === 'function') parent.removeChild(record.node);
    } catch { /* document gone */ }
  };
}
