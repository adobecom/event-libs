import { createTag, createOptimizedPicture, loadStyle } from '../../../utils/utils.js';
import { deriveSessionState, getNowMs, shouldAvoidStreamEnd } from '../../../utils/session-state.js';
import { subscribe, registerStreamIds } from '../../../services/sessions/poller.js';

const VARIANTS = ['media-square', 'media-standard', 'media-standard-rev', 'standard-m', 'media-wide', 'media-tall', 'media-auto'];
const DEFAULT_VARIANT = 'media-standard';
const BLOCK_CSS_URL = new URL('./event-card.css', import.meta.url).href;

const CTA_STATE_ATTR = { upcoming: 'ctaPrior', live: 'ctaDuring', 'on-demand': 'ctaAfter' };

function refreshCtaText(el, cta, getLiveStreamActiveIds, resolveCardAction) {
  const state = deriveSessionState({
    startTimeUtc: el.dataset.startTimeUtc,
    endTimeUtc: el.dataset.endTimeUtc,
    mrStreamId: shouldAvoidStreamEnd() ? undefined : el.dataset.mrStreamId,
  }, getLiveStreamActiveIds(), getNowMs());
  const text = cta.dataset[CTA_STATE_ATTR[state]];
  if (text) cta.textContent = text;

  const action = resolveCardAction(el.dataset);
  if (action.type === 'navigate') cta.href = action.url;

  return state;
}

function scheduleBoundary(atMs, onBoundary) {
  if (!Number.isFinite(atMs)) return;
  const delay = atMs - getNowMs();
  setTimeout(onBoundary, Math.max(delay, 0));
}

function attachLiveCtaText(el, cta, getLiveStreamActiveIds, resolveCardAction) {
  const mrStreamId = shouldAvoidStreamEnd() ? undefined : el.dataset.mrStreamId;
  const startMs = Date.parse(el.dataset.startTimeUtc);
  const endMs = Date.parse(el.dataset.endTimeUtc);
  const refresh = () => refreshCtaText(el, cta, getLiveStreamActiveIds, resolveCardAction);

  const state = refresh();

  if (state === 'upcoming') {
    scheduleBoundary(startMs, refresh);
  }

  if (mrStreamId) {
    registerStreamIds([mrStreamId]);
    subscribe(refresh, [mrStreamId]);
  } else if (state !== 'on-demand') {
    scheduleBoundary(endMs + 1, refresh);
  }
}

function getVariant(el) {
  return VARIANTS.find((variant) => el.classList.contains(variant)) || DEFAULT_VARIANT;
}

function isSameOrigin(url) {
  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

function buildPicture(url, alt) {
  if (isSameOrigin(url)) return createOptimizedPicture(url, alt, true, false);
  return createTag('picture', {}, createTag('img', { src: url, loading: 'lazy', alt }));
}

function buildMedia(mediaWrapper) {
  const img = mediaWrapper?.querySelector('img');
  if (img) {
    return createTag('div', { class: 'card-media' }, buildPicture(img.src, img.alt || ''));
  }

  const url = mediaWrapper?.querySelector(':scope > div')?.textContent.trim();
  if (!url) return null;
  return createTag('div', { class: 'card-media' }, buildPicture(url, ''));
}

function buildTextNodes(contentWrapper) {
  const textRoot = contentWrapper?.querySelector(':scope > div') || contentWrapper;
  const paragraphs = [...(textRoot?.querySelectorAll(':scope > p') || [])];
  const [titleEl, descEl, ctaP] = paragraphs;
  const nodes = [];
  const title = titleEl?.textContent.trim() || '';

  if (title) {
    nodes.push(createTag('p', { class: 'card-title' }, title));
  }
  if (descEl?.textContent.trim()) {
    nodes.push(createTag('p', { class: 'card-description' }, descEl.textContent.trim()));
  }
  return { nodes, ctaP, title };
}

function isLinkOnly(el) {
  const link = el.querySelector(':scope > a, :scope > strong > a, :scope > em > a');
  return el.tagName === 'P' && !!link && el.textContent.trim() === link.textContent.trim();
}

/*
 * Opt-in `card-rich` content: keeps the authored structure instead of reading the first three
 * paragraphs by position. First heading (or first paragraph) is the title, other paragraphs are
 * descriptions, lists are kept as `.card-list`, and the last link-only paragraph is the CTA.
 */
function buildRichTextNodes(contentWrapper) {
  const textRoot = contentWrapper?.querySelector(':scope > div') || contentWrapper;
  const children = [...(textRoot?.children || [])];
  const ctaP = [...children].reverse().find(isLinkOnly);
  const titleEl = children.find((child) => /^H[1-6]$/.test(child.tagName))
    || children.find((child) => child.tagName === 'P' && child !== ctaP);
  const nodes = [];
  children.forEach((child) => {
    if (child === ctaP || !child.textContent.trim()) return;
    if (child === titleEl) {
      child.classList.add('card-title');
      nodes.push(child);
    } else if (child.matches('ul, ol')) {
      child.classList.add('card-list');
      nodes.push(child);
    } else if (child.tagName === 'P') {
      child.classList.add('card-description');
      nodes.push(child);
    }
  });
  return { nodes, ctaP, title: titleEl?.textContent.trim() || '' };
}

function buildBody(contentWrapper, rich) {
  const { nodes, ctaP, title } = rich
    ? buildRichTextNodes(contentWrapper)
    : buildTextNodes(contentWrapper);
  const body = createTag('div', { class: 'card-body' }, nodes);
  const cta = ctaP?.querySelector('a');
  if (cta) {
    const cardCta = createTag('a', {
      class: 'card-cta',
      href: cta.href,
    }, cta.textContent.trim());
    Object.assign(cardCta.dataset, cta.dataset);
    const daaLl = cta.hasAttribute('daa-ll')
      ? cta.getAttribute('daa-ll')
      : `${cta.textContent.trim()}-1|${title}`;
    cardCta.setAttribute('daa-ll', daaLl);
    body.append(cardCta);
  }
  return body;
}

export default async function init(el) {
  loadStyle(BLOCK_CSS_URL);

  const [mediaWrapper, contentWrapper] = [...el.querySelectorAll(':scope > div')];
  const variant = getVariant(el);
  const media = buildMedia(mediaWrapper);

  if (!media) {
    el.remove();
    return;
  }

  const body = buildBody(contentWrapper, el.classList.contains('card-rich'));
  el.innerHTML = '';
  el.append(media, body);
  el.dataset.cardVariant = variant;

  if (el.dataset.sessionId) {
    const {
      default: attachSessionRouting,
      getLiveStreamActiveIds,
      resolveCardAction,
    } = await import('../../../utils/session-routing.js');
    attachSessionRouting(el);

    if (!el.hasAttribute('daa-ll')) {
      const title = body.querySelector('.card-title')?.textContent.trim() || '';
      el.setAttribute('daa-ll', `Session-Card-1|${title}`);
    }

    const cta = body.querySelector('.card-cta');
    if (cta) attachLiveCtaText(el, cta, getLiveStreamActiveIds, resolveCardAction);
  }
}
