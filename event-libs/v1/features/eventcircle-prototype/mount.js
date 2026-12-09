import { createTag } from '../../utils/utils.js';
import { logError } from '../../utils/lana-log.js';
import BlockMediator from '../../deps/block-mediator.min.js';
import { PREVIEW_BRANCH } from './preview.js';
import createSwitcher, { variants } from '../../../tools/da-apps/eventcircle-prototype/switcher.js';
import invitation, { createLauncher } from '../../../tools/da-apps/eventcircle-prototype/invitation.js';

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
  container.innerHTML = invitation();
  const invite = container.firstElementChild;
  invite.remove();
  const dialog = createTag('dialog', {
    id: 'eventcircle-community-popup', class: 'eventcircle-popup eventcircle-side-rail', 'aria-labelledby': 'eventcircle-popup-title',
  });
  dialog.innerHTML = '<header class="eventcircle-popup-header"><div><h2 id="eventcircle-popup-title">EventCircle</h2><p>Simulated attendee community. Changes reset on reload.</p></div><button class="eventcircle-popup-close" aria-label="Close event circle" autofocus>&times;</button></header>';
  const frame = createTag('iframe', {
    title: 'EventCircle interactive prototype - simulated community',
    sandbox: 'allow-scripts allow-same-origin allow-modals allow-forms',
  });
  dialog.append(status, frame);
  const launcher = createLauncher();
  container.append(dialog, launcher);
  const firstSection = main.firstElementChild;
  if (firstSection) firstSection.insertAdjacentElement('afterend', container);
  else main.append(container);

  const styles = createTag('link', {
    rel: 'stylesheet', href: new URL('./mount.css', import.meta.url).href,
  });
  document.head.append(styles);
  const controller = new AbortController();
  let switcher;
  let opener;
  let timeout;
  let joined = false;
  let ready = false;
  const updateLauncher = () => {
    invite.hidden = joined;
    launcher.hidden = !joined || dialog.open;
  };
  const sendSurface = () => {
    frame.contentWindow.postMessage({ type: 'eventcircle:surface', surface: 'rail' }, base);
  };
  const sendProfile = () => {
    if (!frame.hasAttribute('src')) return;
    const profile = BlockMediator.get('imsProfile');
    let username = null;
    if (profile && !profile.noProfile && profile.account_type !== 'guest') {
      username = [profile.displayName, profile.name,
        [profile.first_name, profile.last_name].filter((part) => typeof part === 'string').join(' ')]
        .find((name) => typeof name === 'string' && name.trim())?.trim() || null;
    }
    frame.contentWindow.postMessage({ type: 'eventcircle:profile', username }, base);
  };
  const unsubscribeProfile = BlockMediator.subscribe('imsProfile', sendProfile);
  const openCommunity = (trigger) => {
    if (dialog.open) return;
    opener = trigger;
    dialog.showModal();
    updateLauncher();
    document.documentElement.classList.add('eventcircle-popup-open');
    if (ready) sendSurface();
    if (!frame.hasAttribute('src')) {
      frame.src = url.href;
      timeout = window.setTimeout(() => {
        status.textContent = 'EventCircle did not respond. The new branch may still be publishing; reload after it is available.';
        logError('eventcircle,prototype', 'EventCircle preview frame did not respond within 20 seconds');
      }, 20000);
    }
  };
  dialog.querySelector('.eventcircle-popup-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('eventcircle-popup-open');
    updateLauncher();
    const fallback = joined ? launcher : invite.querySelector('.eventcircle-explore');
    const target = opener?.isConnected && !opener.closest('[hidden]') ? opener : fallback;
    if (target?.isConnected) target.focus();
  });
  main.addEventListener('click', (event) => {
    const trigger = event.target.closest('.rsvp-circle-teaser [data-action="explore-circle"], .eventcircle-launcher');
    if (!trigger) return;
    const rail = trigger === launcher;
    if (rail && !joined) return;
    event.preventDefault();
    openCommunity(trigger);
  }, { signal: controller.signal });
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
    else dialog.append(nextSwitcher);
    switcher = nextSwitcher;
    if (send && frame.hasAttribute('src')) {
      frame.contentWindow.postMessage({ type: 'eventcircle:variant', variant: current }, base);
    }
  };
  updateVariant(current, false);

  window.addEventListener('message', (event) => {
    if (event.origin !== base || event.source !== frame.contentWindow) return;
    if (event.data?.type === 'eventcircle:close') {
      if (dialog.open) dialog.close();
      return;
    }
    if (event.data?.type !== 'eventcircle:state') return;
    ready = true;
    if (typeof event.data.joined === 'boolean') {
      joined = event.data.joined;
      updateLauncher();
    }
    if (Object.hasOwn(variants, event.data.variant) && event.data.variant !== current) {
      updateVariant(event.data.variant, false);
    }
    status.hidden = true;
    window.clearTimeout(timeout);
  }, { signal: controller.signal });
  window.addEventListener('keydown', (event) => {
    if (!dialog.open || event.defaultPrevented || event.altKey || event.ctrlKey
      || event.metaKey || event.shiftKey
      || event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), dialog:not(.eventcircle-popup)')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const keys = Object.keys(variants);
      updateVariant(keys[(keys.indexOf(current) + (event.key === 'ArrowRight' ? 1 : -1) + keys.length) % keys.length]);
    }
  }, { signal: controller.signal });

  // Keep one invitation inside the marquee, including after chrono-box fragment swaps.
  const placeInvitation = () => {
    const foreground = main.querySelector('.marquee > .foreground');
    if (!foreground) {
      invite.remove();
      return;
    }
    if (invite.parentElement !== foreground) foreground.append(invite);
  };
  const observer = new MutationObserver(() => {
    if (!container.isConnected) {
      observer.disconnect();
      controller.abort();
      unsubscribeProfile();
      window.clearTimeout(timeout);
      if (dialog.open) dialog.close();
      document.documentElement.classList.remove('eventcircle-popup-open');
      styles.remove();
      invite.remove();
      return;
    }
    placeInvitation();
  });
  observer.observe(main, { childList: true, subtree: true });
  placeInvitation();
  frame.addEventListener('load', () => {
    if (!frame.hasAttribute('src')) return;
    frame.contentWindow.postMessage({ type: 'eventcircle:variant', variant: current }, base);
    sendSurface();
    sendProfile();
  }, { signal: controller.signal });
}
