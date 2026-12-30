import { createTag, getMetadata } from '../../../utils/utils.js';
import { initTierOneEventConfig } from '../../../utils/tier-1-event-config.js';
import { readBackgroundConfig } from '../../utils/background-config.js';
import { renderGdprCopy, renderClosedCaption, renderLegalDisclaimer } from './disclaimer-cc-legal.js';
import { renderDescriptionClamp } from './description-clamp.js';
import { renderQuickFacts } from './quick-facts.js';
import { renderShare } from './share.js';
import { renderFavorite } from './favorite.js';
import { mountSessionState, readStatusLabels } from './session-state-view.js';
import { onElementDetached } from '../../utils/element-detached.js';

export default async function init(el) {
  const background = readBackgroundConfig(el);
  const statusLabels = readStatusLabels(el);
  el.replaceChildren();
  if (background) {
    el.style.background = background;
    el.closest('main')?.style.setProperty('--session-details-bg', background);
  }

  initTierOneEventConfig();

  const eyebrow = createTag('div', { class: 'session-eyebrow' });
  const statusSlot = createTag('span', {
    class: 'session-status-slot', role: 'status', 'aria-live': 'polite',
  });
  eyebrow.append(statusSlot);
  el.append(eyebrow);

  const title = getMetadata('title') || getMetadata('en-title');
  if (title) el.append(createTag('h1', { class: 'session-title' }, title));

  const gdpr = renderGdprCopy();
  if (gdpr) el.append(gdpr);
  const closedCaption = renderClosedCaption();
  if (closedCaption) el.append(closedCaption);

  const primaryCtaSlot = createTag('span', { class: 'session-primary-cta' });
  const favorite = renderFavorite();
  const share = renderShare();
  const actions = createTag('div', { class: 'session-actions' });
  actions.append(primaryCtaSlot);
  if (favorite) actions.append(favorite);
  if (share) actions.append(share);
  el.append(actions);

  // mountSessionState may return a teardown (clears the IPOD re-render timer and unsubscribes the
  // MobileRider poll for livestreamed sessions); run it when the block is detached to avoid leaks.
  const stopSessionState = mountSessionState({
    statusSlot, primaryCtaSlot, ccEl: closedCaption, shareEl: share, statusLabels,
  });
  if (stopSessionState) onElementDetached(el, stopSessionState);

  const description = renderDescriptionClamp();
  if (description) el.append(description);
  const quickFacts = renderQuickFacts();
  if (quickFacts) el.append(quickFacts);
  const legal = renderLegalDisclaimer();
  if (legal) el.append(legal);
}
