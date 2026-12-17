/**
 * dsh-skill-harbor — visual header and tabs (0.9.85 slice).
 *
 * Native-DOM header with a 20px icon, 18/600 title, 12px subtitle, actions and
 * close; tab bar in underline/pills variants with sticky positioning and a count
 * badge that is not rendered for zero; narrow screens hide tab labels into an
 * icon rail. `injectHeaderStyles` is the thin stylesheet hook used by page.js.
 */
import { VISUAL, assertNoRawColor } from './tokens.js';

export const HEADER_STYLE_ID = 'dshh-v2-header-style';

export const HEADER = {
  base: 'dshh_v2_header',
  icon: 'dshh_v2_header_icon',
  head: 'dshh_v2_header_head',
  title: 'dshh_v2_header_title',
  subtitle: 'dshh_v2_header_sub',
  actions: 'dshh_v2_header_actions',
  close: 'dshh_v2_header_close',
  refresh: 'dshh_v2_header_refresh',
};

export const TABS = {
  bar: 'dshh_v2_tabbar',
  underline: 'dshh_v2_tabbar_underline',
  pills: 'dshh_v2_tabbar_pills',
  narrow: 'dshh_v2_tabbar_narrow',
  tab: 'dshh_v2_tab',
  tabNarrow: 'dshh_v2_tab_narrow',
  active: 'dshh_v2_tab_active',
  icon: 'dshh_v2_tab_icon',
  label: 'dshh_v2_tab_label',
  count: 'dshh_v2_tab_count',
};

/** Underline or pills variant, plus the narrow icon-rail switch. */
export function tabbarClass(variant = 'underline', narrow = false) {
  const names = [TABS.bar, variant === 'pills' ? TABS.pills : TABS.underline];
  if (narrow) names.push(TABS.narrow);
  return names.join(' ');
}

/** Zero / missing counts never render a badge. */
export function tabCountBadge(doc, count, tone = 'idle') {
  if (count === undefined || count === null || !Number.isFinite(count) || count === 0) return null;
  const badge = doc.createElement('span');
  badge.className = TABS.count;
  badge.setAttribute('data-tone', tone);
  badge.textContent = String(count);
  return badge;
}

function el(doc, tag, className) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  return node;
}

export function HeaderVisual(doc, props = {}) {
  const root = el(doc, 'header', HEADER.base);
  if (props.icon) {
    const icon = el(doc, 'span', HEADER.icon);
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = String(props.icon);
    root.appendChild(icon);
  }
  const head = el(doc, 'div', HEADER.head);
  const title = el(doc, 'h1', HEADER.title);
  title.textContent = props.title ?? '';
  title.setAttribute('title', props.title ?? '');
  head.appendChild(title);
  if (props.subtitle !== undefined && props.subtitle !== null) {
    const subtitle = el(doc, 'p', HEADER.subtitle);
    subtitle.textContent = String(props.subtitle);
    subtitle.setAttribute('title', String(props.subtitle));
    head.appendChild(subtitle);
  }
  root.appendChild(head);

  const actions = [];
  if (typeof props.onRefresh === 'function') {
    const refresh = el(doc, 'button', `${HEADER.refresh}`);
    refresh.setAttribute('type', 'button');
    refresh.textContent = props.refreshLabel ?? '刷新';
    refresh.addEventListener?.('click', props.onRefresh);
    actions.push(refresh);
  }
  if (typeof props.onClose === 'function') {
    const close = el(doc, 'button', HEADER.close);
    close.setAttribute('type', 'button');
    close.setAttribute('title', props.closeLabel ?? '关闭');
    close.setAttribute('aria-label', props.closeLabel ?? '关闭');
    close.textContent = '✕';
    close.addEventListener?.('click', props.onClose);
    actions.push(close);
  }
  if (actions.length > 0) {
    const box = el(doc, 'div', HEADER.actions);
    for (const action of actions) box.appendChild(action);
    root.appendChild(box);
  }
  return root;
}

export function TabBarVisual(doc, props = {}) {
  const variant = props.variant ?? 'underline';
  const narrow = props.narrow === true;
  const node = el(doc, 'div', tabbarClass(variant, narrow));
  node.setAttribute('role', 'tablist');
  node.setAttribute('data-variant', variant);
  const buttons = new Map();
  const tabs = Array.isArray(props.tabs) ? props.tabs : [];
  let current = props.active ?? (tabs[0]?.key ?? '');

  function setActive(key) {
    if (!buttons.has(key)) return false;
    current = key;
    for (const [name, button] of buttons) {
      button.setAttribute('aria-selected', name === key ? 'true' : 'false');
      const active = name === key;
      if (button.classList && typeof button.classList.add === 'function' && typeof button.classList.remove === 'function') {
        if (active) button.classList.add(TABS.active);
        else button.classList.remove(TABS.active);
      } else {
        const base = `${TABS.tab}${narrow ? ' ' + TABS.tabNarrow : ''}`;
        button.className = active ? `${base} ${TABS.active}` : base;
      }
    }
    return true;
  }

  for (const tab of tabs) {
    const button = el(doc, 'button', `${TABS.tab}${narrow ? ' ' + TABS.tabNarrow : ''}`);
    button.setAttribute('type', 'button');
    button.setAttribute('role', 'tab');
    button.setAttribute('data-tab', tab.key);
    button.setAttribute('id', `dshh_tab_${tab.key}`);
    button.setAttribute('title', tab.label ?? tab.key);
    button.setAttribute('aria-label', tab.label ?? tab.key);
    if (tab.icon !== undefined && tab.icon !== null) {
      const icon = el(doc, 'span', TABS.icon);
      icon.setAttribute('aria-hidden', 'true');
      if (typeof tab.icon === 'string') icon.textContent = tab.icon;
      else icon.appendChild(tab.icon);
      button.appendChild(icon);
    }
    const label = el(doc, 'span', TABS.label);
    label.textContent = String(tab.label ?? tab.key);
    button.appendChild(label);
    const badge = tabCountBadge(doc, tab.count, tab.tone ?? 'idle');
    if (badge !== null) button.appendChild(badge);
    button.addEventListener?.('click', () => {
      setActive(tab.key);
      if (typeof props.onSelect === 'function') props.onSelect(tab.key);
    });
    buttons.set(tab.key, button);
    node.appendChild(button);
  }
  setActive(current);
  return { node, buttons, has: (key) => buttons.has(key), setActive, activeTab: () => current };
}

export function headerCss() {
  const v = VISUAL;
  const m = v.motion;
  const rules = [];
  const add = (selector, body) => { rules.push(`${selector}{${body}}`); };
  const focus = 'outline:2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary, rgba(127,127,127,.6)));outline-offset:2px';

  add(`.${HEADER.base}`, `box-sizing:border-box;display:flex;align-items:flex-start;gap:${v.space[8]};min-width:0`);
  add(`.${HEADER.icon}`, `box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;width:20px;height:20px;border-radius:${v.radius.sm};color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9));font-size:${v.type.lg};line-height:${v.line.md}`);
  add(`.${HEADER.head}`, 'box-sizing:border-box;display:flex;flex-direction:column;gap:2px;flex:1 1 auto;min-width:0');
  add(`.${HEADER.title}`, `margin:0;font-size:${v.type.lg};font-weight:${v.weight.semibold};line-height:${v.line.md};color:var(--dsw-alias-label-primary, inherit);overflow:hidden;text-overflow:ellipsis;white-space:nowrap`);
  add(`.${HEADER.subtitle}`, `margin:0;font-size:${v.type.sm};font-weight:${v.weight.regular};line-height:${v.line.sm};color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8));overflow:hidden;text-overflow:ellipsis;white-space:nowrap`);
  add(`.${HEADER.actions}`, 'display:flex;align-items:center;gap:4px;flex:none;margin-left:auto');
  add(`.${HEADER.close}`, `box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;width:24px;height:24px;border:0;border-radius:${v.radius.sm};background:transparent;color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8));font:inherit;cursor:pointer;transition:background-color ${m.hover} ${m.easing},opacity ${m.hover} ${m.easing}`);
  add(`.${HEADER.close}:hover`, 'background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10));color:var(--dsw-alias-label-primary, inherit)');
  add(`.${HEADER.close}:active`, 'opacity:.86');
  add(`.${HEADER.close}:focus-visible`, focus);
  add(`.${HEADER.close}[disabled]`, 'opacity:.5;cursor:not-allowed');
  add(`.${HEADER.refresh}`, `box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;height:24px;padding:0 ${v.space[8]};border:1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.35));border-radius:${v.radius.sm};background:transparent;color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9));font:inherit;font-size:${v.type.sm};cursor:pointer;transition:background-color ${m.hover} ${m.easing},opacity ${m.hover} ${m.easing}`);
  add(`.${HEADER.refresh}:hover`, 'background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10))');
  add(`.${HEADER.refresh}:active`, 'opacity:.86');
  add(`.${HEADER.refresh}:focus-visible`, focus);
  add(`.${HEADER.refresh}[disabled]`, 'opacity:.5;cursor:not-allowed');

  add(`.${TABS.bar}`, `box-sizing:border-box;position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:${v.space[4]};min-width:0;border-bottom:1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.25));padding-bottom:2px;background:var(--dsw-alias-bg-base, transparent)`);
  add(`.${TABS.tab}`, `box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:${v.space[6]};height:28px;padding:0 ${v.space[12]};border:0;border-radius:${v.radius.sm};background:transparent;color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9));font:inherit;font-size:${v.type.sm};font-weight:${v.weight.regular};line-height:${v.line.sm};cursor:pointer;white-space:nowrap;transition:background-color ${m.hover} ${m.easing},box-shadow ${m.hover} ${m.easing},color ${m.hover} ${m.easing}`);
  add(`.${TABS.tab}:hover`, 'background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10))');
  add(`.${TABS.tab}:active`, 'opacity:.86');
  add(`.${TABS.tab}:focus-visible`, focus);
  add(`.${TABS.tab}[disabled]`, 'opacity:.5;cursor:not-allowed');
  add(`.${TABS.underline} .${TABS.active}`, 'color:var(--dsw-alias-label-primary, inherit);font-weight:' + v.weight.semibold + ';box-shadow:inset 0 -2px 0 var(--dsw-alias-brand-primary, rgba(127,127,127,.6))');
  add(`.${TABS.pills} .${TABS.tab}`, `border-radius:${v.radius.pill}`);
  add(`.${TABS.pills} .${TABS.active}`, 'color:var(--dsw-alias-label-primary, inherit);font-weight:' + v.weight.semibold + ';background:var(--dsw-alias-bg-layer-2, rgba(127,127,127,.10));box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l2, rgba(127,127,127,.35))');
  add(`.${TABS.icon}`, 'display:inline-flex;align-items:center;justify-content:center;font-size:13px;line-height:1;color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9))');
  add(`.${TABS.label}`, 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap');
  add(`.${TABS.count}`, `box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;min-width:16px;height:16px;padding:0 ${v.space[4]};border-radius:${v.radius.pill};font-size:${v.type.xs};font-weight:${v.weight.semibold};line-height:1;color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9));background:var(--dsw-alias-bg-module-platform, rgba(127,127,127,.12))`);
  add(`.${TABS.count}:empty`, 'display:none');
  add(`.${TABS.narrow} .${TABS.label}`, 'display:none');
  add(`.${TABS.tabNarrow}`, `padding:0 ${v.space[6]}`);
  return assertNoRawColor(rules.join('\n'));
}

export const HEADER_CSS = headerCss();

const injected = new WeakMap();

/** Inject the header/tab stylesheet once per document (refcounted). */
export function injectHeaderStyles(doc) {
  const host = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (host === undefined || host === null || typeof host.createElement !== 'function' || !host.head) return () => {};
  let live = injected.get(host);
  if (live === undefined) {
    const node = host.createElement('style');
    node.id = HEADER_STYLE_ID;
    node.textContent = headerCss();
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
