import { createTag } from '../../../utils/utils.js';

/*
 * C2 image-links: linked logo grid (sponsor tiers, partner logos).
 *
 * Authoring matches the C1 block (event-libs/v1/blocks/image-links):
 *   | Image Links (large | medium | small | ticker) |
 *   | title row: heading, optional text (may be empty) |
 *   | [logo](https://partner) | [logo](https://partner) | ... |
 * Row 1 is always the title row. Every following cell that holds an image becomes one logo;
 * the image sits inside a link or next to one, and its alt text names the link.
 * Variants: `large` | `medium` (default) | `small` set the tile size; `ticker` scrolls the
 * logos in one row with a pause/play button (static grid with reduced motion).
 * Logos are never cropped (object-fit: contain).
 * Tier grids (not `ticker`) get Milo C2's `parallax-stagger-ltr` scroll entry on the logo list.
 */

const SIZES = ['large', 'medium', 'small'];
// width of one ticker tile (.image-links.ticker .image-links-item in image-links.css)
const TICKER_ITEM_WIDTH = 180;

function getLogo(cell) {
  const img = cell.querySelector('img');
  if (!img) return null;
  const picture = img.closest('picture') || img;
  const link = cell.querySelector('a[href]');
  const name = img.getAttribute('alt')?.trim() || link?.textContent.trim() || '';
  return { picture, img, link, name };
}

function buildItem({ picture, img, link, name }) {
  if (!img.getAttribute('alt')) img.setAttribute('alt', name);
  // Reuse the authored (or hydrated) anchor so target, rel, title and other link attributes stay.
  let tile;
  if (link) {
    link.classList.add('image-links-tile');
    link.replaceChildren(picture);
    tile = link;
  } else {
    tile = createTag('span', { class: 'image-links-tile' }, picture);
  }
  return createTag('li', { class: 'image-links-item' }, tile);
}

function decorateTicker(el, list) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const track = createTag('div', { class: 'image-links-track' }, list);
  // A hidden copy makes the loop seamless; assistive tech reads the first copy only.
  const copy = list.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  copy.querySelectorAll('a').forEach((a) => a.setAttribute('tabindex', '-1'));
  track.append(copy);
  const viewport = createTag('div', { class: 'image-links-viewport' }, track);

  const button = createTag('button', {
    class: 'image-links-toggle',
    type: 'button',
    'aria-pressed': 'false',
  }, 'Pause logo animation');
  const setPaused = (paused) => {
    el.classList.toggle('is-paused', paused);
    button.setAttribute('aria-pressed', String(paused));
    button.textContent = paused ? 'Play logo animation' : 'Pause logo animation';
  };
  button.addEventListener('click', () => setPaused(!el.classList.contains('is-paused')));
  const applyMotion = () => {
    button.hidden = reduceMotion.matches || el.classList.contains('is-static');
    if (reduceMotion.matches) setPaused(true);
  };
  // A list narrower than the ticker would leave an empty gap before the loop restarts: show it
  // as a static row instead (re-checked on resize). The width comes from the item count, not
  // the rendered row, so switching modes cannot change the result.
  const count = list.children.length;
  const applyFit = () => {
    const width = el.clientWidth;
    if (!width) return;
    const gap = parseFloat(getComputedStyle(el).getPropertyValue('--il-gap')) || 8;
    const listWidth = count * TICKER_ITEM_WIDTH + Math.max(0, count - 1) * gap;
    const isStatic = listWidth <= width;
    if (isStatic === el.classList.contains('is-static')) return;
    el.classList.toggle('is-static', isStatic);
    applyMotion();
  };
  reduceMotion.addEventListener('change', applyMotion);
  applyMotion();
  // toggle on the next frame, so the layout change is not made inside the observer callback
  applyFit();
  if ('ResizeObserver' in window) new ResizeObserver(() => requestAnimationFrame(applyFit)).observe(el);
  return [viewport, button];
}

export default function init(el) {
  const rows = [...el.querySelectorAll(':scope > div')];
  if (!rows.length) {
    el.remove();
    return;
  }
  if (!SIZES.some((size) => el.classList.contains(size))) el.classList.add('medium');

  const headerRow = rows.shift();
  const header = createTag('div', { class: 'image-links-header' });
  [...headerRow.children].forEach((cell) => header.append(...cell.childNodes));

  const logos = rows.flatMap((row) => [...row.children].map(getLogo).filter(Boolean));
  if (!logos.length) {
    el.remove();
    return;
  }

  const list = createTag('ul', { class: 'image-links-container' });
  logos.forEach((logo) => list.append(buildItem(logo)));

  const isTicker = el.classList.contains('ticker');
  // Same scroll entry as Milo C2 card grids: the logos slide up into place one after another, left
  // to right (Milo C2 styles run it from 768px and skip it for reduced motion; image-links.css
  // gives Milo the column count). The ticker already moves, so it keeps still logos.
  if (!isTicker) list.classList.add('parallax-stagger-ltr');
  const content = isTicker ? decorateTicker(el, list) : [list];
  const hasHeader = header.textContent.trim() || header.querySelector('img, picture');
  el.replaceChildren(...(hasHeader ? [header] : []), ...content);
}
