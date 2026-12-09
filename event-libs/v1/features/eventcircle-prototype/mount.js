import { createTag } from '../../utils/utils.js';
import { logError } from '../../utils/lana-log.js';
import { PREVIEW_BRANCH } from './preview.js';
import createSwitcher, { variants } from '../../../tools/da-apps/eventcircle-prototype/switcher.js';

export default function mount() {
  const main = document.querySelector('main');
  if (!main || document.querySelector('[data-eventcircle-preview]')) return;
  const base = `https://${PREVIEW_BRANCH}--event-libs--adobecom.aem.live`;
  const url = new URL(`${base}/event-libs/tools/da-apps/eventcircle-prototype.html`);
  const params = new URL(window.location.href).searchParams;
  let current = Object.hasOwn(variants, params.get('variant')) ? params.get('variant') : 'A';
  url.searchParams.set('variant', current);
  url.searchParams.set('eventcircle', 'prototype');
  url.searchParams.set('embedded', '1');
  const container = createTag('section', {
    id: 'eventcircle-branch-preview', 'data-eventcircle-preview': '', class: 'eventcircle-preview-host',
  });
  const status = createTag('p', { role: 'status' });
  status.textContent = 'Loading EventCircle prototype. All community actions are simulated.';
  const frame = createTag('iframe', {
    src: url.href, title: 'EventCircle interactive prototype - simulated community',
    style: 'width:100%;height:900px;border:0;display:block;',
    sandbox: 'allow-scripts allow-same-origin allow-modals',
  });
  container.append(status, frame);
  const firstSection = main.firstElementChild;
  if (firstSection) firstSection.insertAdjacentElement('afterend', container);
  else main.append(container);

  const styles = createTag('link', {
    rel: 'stylesheet', href: new URL('./mount.css', import.meta.url).href,
  });
  document.head.append(styles);
  const controller = new AbortController();
  let switcher;
  const updateVariant = (next, send = true) => {
    current = next;
    const page = new URL(window.location.href);
    page.searchParams.set('variant', current);
    window.history.replaceState(null, '', page);
    const nextSwitcher = createSwitcher(current, (delta) => {
      const keys = Object.keys(variants);
      updateVariant(keys[(keys.indexOf(current) + delta + keys.length) % keys.length]);
    });
    if (switcher) switcher.replaceWith(nextSwitcher);
    else container.append(nextSwitcher);
    switcher = nextSwitcher;
    if (send) frame.contentWindow.postMessage({ type: 'eventcircle:variant', variant: current }, base);
  };
  updateVariant(current, false);

  const timeout = window.setTimeout(() => {
    status.textContent = 'EventCircle did not respond. The new branch may still be publishing; reload after it is available.';
    logError('eventcircle,prototype', 'EventCircle preview frame did not respond within 20 seconds');
  }, 20000);
  window.addEventListener('message', (event) => {
    if (event.origin !== base || event.source !== frame.contentWindow) return;
    if (event.data?.type !== 'eventcircle:state') return;
    if (Number.isFinite(event.data.height)) {
      frame.style.height = `${Math.max(400, Math.min(60000, event.data.height))}px`;
    }
    if (Object.hasOwn(variants, event.data.variant) && event.data.variant !== current) {
      updateVariant(event.data.variant, false);
    }
    status.hidden = true;
    window.clearTimeout(timeout);
  }, { signal: controller.signal });
  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
      || event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), dialog')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const keys = Object.keys(variants);
      updateVariant(keys[(keys.indexOf(current) + (event.key === 'ArrowRight' ? 1 : -1) + keys.length) % keys.length]);
    }
  }, { signal: controller.signal });

  // The hero can arrive later through chrono-box; never replace or intercept the real RSVP.
  const observer = new MutationObserver(() => {
    if (!container.isConnected) {
      observer.disconnect();
      controller.abort();
      window.clearTimeout(timeout);
      styles.remove();
      document.querySelectorAll('.eventcircle-preview-invite').forEach((el) => el.remove());
      return;
    }
    main.querySelectorAll('a[href*="rsvp-form"], a[data-modal-hash*="rsvp-form"]').forEach((rsvp) => {
      const actionArea = rsvp.closest('.action-area') || rsvp.parentElement;
      if (actionArea.querySelector('.eventcircle-preview-invite')) return;
      const invite = createTag('aside', { class: 'eventcircle-preview-invite' });
      invite.innerHTML = '<strong>Your ticket is just the beginning.</strong><p>Meet fellow creatives, swap ideas, and keep learning together after Test circle.</p><a href="#eventcircle-branch-preview">Explore your optional event circle &rarr;</a><small>Prototype only. Joining and attendee identity are simulated.</small>';
      actionArea.append(invite);
    });
  });
  observer.observe(main, { childList: true, subtree: true });
  // Trigger the same path for a hero that has already loaded.
  container.append(createTag('span', { hidden: '', 'aria-hidden': 'true' }));
  frame.addEventListener('load', () => {
    frame.contentWindow.postMessage({ type: 'eventcircle:variant', variant: current }, base);
  }, { signal: controller.signal });
}
