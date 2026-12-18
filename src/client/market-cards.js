/**
 * Card rendering for the harbor market (0.9.94 slice).
 *
 * Uses market-view.js models (gridModel/installPhase) and the existing
 * SKIN_MARKET class vocabulary. All top-level names live under the single
 * `marketCards` namespace so the classic-script inliner keeps its duplicate
 * identifier gate green alongside visual/skin-market.js.
 */
import { SKIN_MARKET, clampProgress, letterOf } from './visual/skin-market.js';
import { gridModel, installPhase } from './market-view.js';
import { pickLocalized } from './visual/skin-market-i18n.js';

export const marketCards = (() => {
  function marketCardsAppend(parent, child) {
    if (typeof parent.append === 'function') parent.append(child);
    else parent.appendChild(child);
    return child;
  }

  function marketCardsEl(doc, tag, className, textValue) {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (textValue !== undefined && textValue !== null) node.textContent = String(textValue);
    return node;
  }

  function marketCardsButton(doc, className, label, attrs, onClick) {
    const button = marketCardsEl(doc, 'button', className, label);
    button.setAttribute('type', 'button');
    for (const [key, value] of Object.entries(attrs ?? {})) {
      if (value !== undefined && value !== null) button.setAttribute(key, String(value));
    }
    button.addEventListener?.('click', () => onClick?.());
    return button;
  }

  function marketCardsProgress(handlers, id) {
    let phase = { phase: 'idle', ratio: 0, label: '', keepForm: false, retryable: false };
    if (typeof handlers?.jobFor === 'function') phase = installPhase(handlers.jobFor(id));
    let percent = 0;
    if (typeof handlers?.progressFor === 'function') percent = handlers.progressFor(id);
    else if (phase.phase !== 'idle' && phase.phase !== 'unknown') percent = phase.ratio * 100;
    return { percent: clampProgress(percent), phase: phase.phase };
  }

  /** `input` may be a gridModel result ({cards}) or a raw market state ({entries,...}). */
  function renderMarketCards(doc, input, handlers = {}) {
    let model = input;
    if (!model || !Array.isArray(model.cards)) {
      const state = input ?? {};
      const lang = handlers.lang ?? state.lang ?? 'zh';
      const entries = Array.isArray(state.entries)
        ? state.entries.map((entry) => pickLocalized(entry, lang))
        : [];
      model = gridModel({ ...state, entries });
    }
    const cards = Array.isArray(model.cards) ? model.cards : [];
    if (cards.length === 0) {
      return renderMarketState(doc, 'empty', {
        ...handlers,
        message: handlers.emptyMessage ?? model.emptyText ?? handlers.message,
      });
    }
    const grid = marketCardsEl(doc, 'div', SKIN_MARKET.grid);
    grid.setAttribute('data-kind', model.kind ?? 'ready');
    for (const card of cards) {
      const name = String(card.name ?? card.id ?? '');
      const letterText = letterOf({ displayName: name, name });
      const cardEl = marketCardsEl(doc, 'div', SKIN_MARKET.card);
      cardEl.setAttribute('data-id', String(card.id ?? ''));
      cardEl.setAttribute('data-letter', letterText);
      cardEl.setAttribute('data-installed', String(card.installed ?? 'no'));

      const letter = marketCardsEl(doc, 'span', SKIN_MARKET.letter, letterText);
      letter.setAttribute('aria-hidden', 'true');
      marketCardsAppend(cardEl, letter);
      marketCardsAppend(cardEl, marketCardsEl(doc, 'strong', SKIN_MARKET.name, name));
      marketCardsAppend(cardEl, marketCardsEl(doc, 'span', SKIN_MARKET.meta, card.meta ?? ''));

      const badges = marketCardsEl(doc, 'div', SKIN_MARKET.badges);
      for (const badge of Array.isArray(card.badges) ? card.badges : []) {
        const rawText = badge.text ?? '';
        const label = typeof handlers.badgeLabel === 'function' ? handlers.badgeLabel(rawText, badge) : rawText;
        const badgeEl = marketCardsEl(doc, 'span', 'dshh_v2_market_badge', label);
        badgeEl.setAttribute('data-tone', badge.tone ?? 'idle');
        marketCardsAppend(badges, badgeEl);
      }
      marketCardsAppend(cardEl, badges);
      const desc = card.desc || (card.pending === true ? (handlers.pendingDescription ?? '') : '');
      marketCardsAppend(cardEl, marketCardsEl(doc, 'p', SKIN_MARKET.desc, desc));

      const actions = marketCardsEl(doc, 'div', SKIN_MARKET.actions);
      marketCardsAppend(actions, marketCardsButton(doc, SKIN_MARKET.detail, handlers.detailLabel ?? '详情', {
        'data-action': 'market-card-detail', 'data-id': String(card.id ?? ''),
      }, () => { handlers.detail?.(card.id); }));
      const installable = card.installable === true;
      const preview = marketCardsButton(doc, SKIN_MARKET.install, handlers.previewLabel ?? '预览安装', {
        'data-action': 'market-card-preview', 'data-id': String(card.id ?? ''),
        'data-installable': installable ? 'true' : 'false',
      }, () => { if (installable && handlers.busy !== true) return handlers.preview?.(card.id); });
      if (!installable || handlers.busy === true) preview.setAttribute('disabled', 'disabled');
      if (!installable) preview.setAttribute('title', handlers.installedHint ?? '安装入口将在下个版本开放');
      marketCardsAppend(actions, preview);
      marketCardsAppend(cardEl, actions);

      const progress = marketCardsProgress(handlers, card.id);
      const progressEl = marketCardsEl(doc, 'div', SKIN_MARKET.progress);
      progressEl.setAttribute('role', 'progressbar');
      progressEl.setAttribute('aria-valuemin', '0');
      progressEl.setAttribute('aria-valuemax', '100');
      progressEl.setAttribute('aria-valuenow', String(progress.percent));
      progressEl.setAttribute('data-phase', progress.phase);
      const bar = marketCardsEl(doc, 'div', SKIN_MARKET.bar);
      bar.setAttribute('data-role', 'progress-bar');
      bar.style = bar.style ?? {};
      bar.style.width = `${progress.percent}%`;
      marketCardsAppend(progressEl, bar);
      marketCardsAppend(cardEl, progressEl);
      marketCardsAppend(grid, cardEl);
    }
    return grid;
  }

  /** loading = six same-height skeleton cards; error = retry; empty = refresh/add-source hints. */
  function renderMarketState(doc, kind, handlers = {}) {
    const stateName = kind === 'loading' || kind === 'error' || kind === 'empty' ? kind : 'empty';
    const root = marketCardsEl(doc, 'div', `${SKIN_MARKET.empty} ${SKIN_MARKET.state}`);
    root.setAttribute('data-state', stateName);
    if (stateName === 'loading') {
      const grid = marketCardsEl(doc, 'div', SKIN_MARKET.grid);
      for (let i = 0; i < 6; i += 1) {
        const skeleton = marketCardsEl(doc, 'div', `${SKIN_MARKET.card} ${SKIN_MARKET.skeleton}`);
        skeleton.setAttribute('data-skeleton', 'card');
        skeleton.setAttribute('aria-hidden', 'true');
        marketCardsAppend(grid, skeleton);
      }
      marketCardsAppend(root, grid);
      return root;
    }
    const message = stateName === 'error'
      ? (handlers.error ?? handlers.message ?? '加载失败')
      : (handlers.message ?? handlers.emptyMessage ?? '没有匹配的技能，刷新后重试或添加一个来源');
    marketCardsAppend(root, marketCardsEl(doc, 'p', SKIN_MARKET.stateText, message));
    const actions = marketCardsEl(doc, 'div', SKIN_MARKET.actions);
    if (stateName === 'error') {
      if (typeof handlers.onRetry === 'function') {
        marketCardsAppend(actions, marketCardsButton(doc, 'dshh-btn', handlers.retryLabel ?? '重试', { 'data-action': 'market-retry' }, handlers.onRetry));
      }
    } else {
      if (typeof handlers.onRefresh === 'function') {
        marketCardsAppend(actions, marketCardsButton(doc, SKIN_MARKET.detail, handlers.refreshLabel ?? '刷新', { 'data-action': 'market-empty-refresh' }, handlers.onRefresh));
      }
      if (typeof handlers.onAddSource === 'function') {
        marketCardsAppend(actions, marketCardsButton(doc, 'dshh-btn', handlers.addSourceLabel ?? '添加源', { 'data-action': 'market-empty-add-source' }, handlers.onAddSource));
      }
    }
    if (actions.children.length > 0) marketCardsAppend(root, actions);
    return root;
  }

  return { renderMarketCards, renderMarketState };
})();
