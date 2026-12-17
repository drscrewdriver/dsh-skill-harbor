/**
 * dsh-skill-harbor — unified motion, focus ring and reduced-motion rules (0.9.91).
 */
import { VISUAL, assertNoRawColor } from './tokens.js';

export const MOTION_STYLE_ID = 'dshh-v2-motion-style';

export const MOTION_TRANSITION_PROPERTIES = [
  'background-color', 'border-color', 'color', 'opacity', 'transform', 'box-shadow',
];

export function transitionFor(properties, duration = VISUAL.motion.hover) {
  const clean = (Array.isArray(properties) ? properties : [])
    .map((prop) => String(prop).trim())
    .filter((prop) => prop !== '' && !/\ball\b/i.test(prop));
  if (clean.length === 0) return 'none';
  return `${clean.join(', ')} ${duration} ${VISUAL.motion.easing}`;
}

export function motionCss() {
  const v = VISUAL;
  const m = v.motion;
  const rules = [];
  const add = (selector, body) => { rules.push(`${selector}{${body}}`); };
  add('.dshh_v2_transition', `transition-property:${MOTION_TRANSITION_PROPERTIES.join(',')};transition-duration:${m.hover};transition-timing-function:${m.easing}`);
  add('.dshh_v2_focusable:focus-visible, .dshh_v2_focus:focus-visible', 'outline:2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary, rgba(127,127,127,.6)));outline-offset:2px');
  add('.dshh_v2_shimmer', `background:linear-gradient(90deg, transparent, var(--dsw-alias-bg-module-platform, rgba(127,127,127,.08)), transparent);background-size:200% 100%;animation:dshh_v2_shimmer 1.4s linear infinite`);
  rules.push('@keyframes dshh_v2_shimmer{from{background-position:200% 0}to{background-position:-200% 0}}');
  rules.push('@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:0ms!important;animation-iteration-count:1!important;transition-duration:0ms!important;scroll-behavior:auto!important}.dshh_v2_shimmer,[data-skeleton]{animation:none!important}}');
  return assertNoRawColor(rules.join('\n'));
}

export const MOTION_CSS = motionCss();

const injected = new WeakMap();

export function injectMotionStyles(doc) {
  const host = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (host === undefined || host === null || typeof host.createElement !== 'function' || !host.head) return () => {};
  let live = injected.get(host);
  if (live === undefined) {
    const node = host.createElement('style');
    node.id = MOTION_STYLE_ID;
    node.textContent = motionCss();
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
