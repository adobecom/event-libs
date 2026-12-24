import loadMiloC2Block from '../../utils/milo-c2-block.js';
import { onElementDetached } from '../../utils/element-detached.js';

const STACKED_VARIANTS = ['media-natural', 'media-portrait', 'featured', 'featured-stacked'];

function syncTile(el) {
  const overlay = !STACKED_VARIANTS.some((variant) => el.classList.contains(variant));
  el.classList.toggle('is-overlay', overlay);

  const media = el.querySelector('.media');
  media?.classList.toggle('parallax-featured-card-media', el.classList.contains('featured'));
  media?.querySelector('picture:not(.icon)')?.classList.toggle('parallax-scale-down', !el.classList.contains('featured-stacked'));

  const focusTile = overlay && !el.querySelector('a[href], button');
  const heading = focusTile && el.querySelector('h1, h2, h3, h4, h5, h6');
  if (focusTile) {
    el.tabIndex = 0;
    el.setAttribute('role', 'group');
  } else {
    el.removeAttribute('tabindex');
    el.removeAttribute('role');
  }
  if (heading) {
    heading.id ||= `photo-tile-${crypto.randomUUID()}`;
    el.setAttribute('aria-labelledby', heading.id);
  } else {
    el.removeAttribute('aria-labelledby');
  }
}

export default async function init(el) {
  const initBaseCard = await loadMiloC2Block('base-card');
  el.classList.add('base-card');
  initBaseCard(el);
  syncTile(el);

  // Milo replaces the active authored row and its variants at viewport breakpoints.
  const observer = new MutationObserver(() => syncTile(el));
  observer.observe(el, { childList: true });
  onElementDetached(el, () => observer.disconnect());
}
