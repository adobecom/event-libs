import { createTag } from '../../../utils/utils.js';
import { onElementDetached } from '../../utils/element-detached.js';

export const TRAVEL = 364;
export const COLUMN_MOTION = [[0, -1], [-TRAVEL, 1], [0.3 * TRAVEL, -1]];
const MOTION_QUERY = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';

export function columnOffsets(progress) {
  const p = Math.min(1, Math.max(0, progress));
  return COLUMN_MOTION.map(([start, dir]) => Math.round((start + dir * TRAVEL * p) * 10) / 10);
}

export function scrollProgress(rect, viewportHeight) {
  return (viewportHeight - rect.top) / (viewportHeight + rect.height);
}

function buildQuote(cell) {
  const figure = createTag('figure', { class: 'quote-mosaic-quote' });
  const heading = cell?.querySelector('h1, h2, h3, h4, h5, h6');
  if (heading) {
    const text = heading.textContent.trim();
    const quote = createTag('blockquote', { class: 'quote-mosaic-text' });
    const open = text.match(/^[“"‘]/);
    if (open) quote.append(createTag('span', { class: 'quote-mosaic-open', 'aria-hidden': 'true' }, open[0]));
    quote.append(open ? text.slice(1) : text);
    figure.append(quote);
  }
  const cite = [...(cell?.querySelectorAll('p') || [])].map((p) => p.textContent.trim()).filter(Boolean).join(' ');
  if (cite) figure.append(createTag('figcaption', { class: 'quote-mosaic-cite' }, cite));
  return figure;
}

function buildColumns(cells) {
  const tiles = createTag('div', { class: 'quote-mosaic-columns', 'aria-hidden': 'true' });
  cells.forEach((cell, i) => {
    const pictures = [...cell.querySelectorAll('picture')];
    if (!pictures.length) return;
    const column = createTag('div', { class: `quote-mosaic-column column-${i + 1}` });
    pictures.forEach((pic) => {
      pic.querySelectorAll('img').forEach((img) => { img.alt = ''; });
      column.append(createTag('div', { class: 'quote-mosaic-tile' }, pic));
    });
    column.append(createTag('div', { class: 'quote-mosaic-tile repeat' }, pictures[0].cloneNode(true)));
    tiles.append(column);
  });
  return tiles;
}

function animate(el, columns) {
  const media = window.matchMedia(MOTION_QUERY);
  const listeners = new AbortController();
  let frame = 0;
  let active = false;
  let observer = null;
  const teardown = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    observer?.disconnect();
    listeners.abort();
  };
  const update = () => {
    frame = 0;
    if (!el.isConnected) { teardown(); return; }
    const offsets = media.matches
      ? columnOffsets(scrollProgress(el.getBoundingClientRect(), window.innerHeight))
      : null;
    columns.forEach((col, i) => {
      col.style.transform = offsets ? `translate3d(0, ${offsets[i] ?? 0}px, 0)` : '';
    });
  };
  const request = () => {
    if (!el.isConnected) { teardown(); return; }
    if (!frame) frame = requestAnimationFrame(update);
  };
  const onScroll = () => { if (active) request(); };
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver((entries) => {
      active = entries.some((e) => e.isIntersecting);
      if (active) request();
    }, { rootMargin: '100px 0px' });
    observer.observe(el);
  } else {
    active = true;
  }
  const { signal } = listeners;
  window.addEventListener('scroll', onScroll, { passive: true, signal });
  window.addEventListener('resize', request, { signal });
  media.addEventListener?.('change', request, { signal });
  update();
  return teardown;
}

export function slideIn(el) {
  if (!('IntersectionObserver' in window)) return undefined;
  el.classList.add('has-slide-in');
  const observer = new IntersectionObserver((entries, obs) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    el.classList.add('is-in-view');
    obs.disconnect();
  }, { threshold: 0.1 });
  observer.observe(el);
  return () => observer.disconnect();
}

export default function init(el) {
  const rows = [...el.querySelectorAll(':scope > div')];
  const quoteCell = rows[0]?.querySelector(':scope > div');
  const photoCells = rows.slice(1).flatMap((row) => [...row.querySelectorAll(':scope > div')]);
  const quote = buildQuote(quoteCell);
  const tiles = buildColumns(photoCells);
  el.replaceChildren(quote, tiles);
  const columns = [...tiles.children];
  const stopMotion = columns.length ? animate(el, columns) : null;
  const stopSlide = slideIn(el);
  onElementDetached(el, () => {
    stopMotion?.();
    stopSlide?.();
  });
}
