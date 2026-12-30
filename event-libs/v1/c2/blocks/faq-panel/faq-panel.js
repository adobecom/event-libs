import { createTag, getEventConfig, LIBS } from '../../../utils/utils.js';
import fragmentId from '../../utils/fragment-id.js';
import { onElementDetached } from '../../utils/element-detached.js';

const QUESTION = 'h4, h5, h6';

const icon = () => createTag('span', { class: 'faq-panel-icon', 'aria-hidden': 'true' });

function buildSub(question, answer) {
  const summary = createTag('summary', { class: 'faq-panel-trigger' }, [question, icon()]);
  return createTag('details', { class: 'faq-panel-item faq-panel-sub' }, [summary, answer]);
}

export function buildItems(nodes, { nested = false } = {}) {
  const intro = [];
  const items = [];
  nodes.forEach((node) => {
    if (node.nodeType === 1 && node.matches(QUESTION)) {
      const question = createTag('h4', { class: 'faq-panel-question' });
      if (node.id) question.id = node.id;
      question.append(...node.childNodes);
      items.push({ question, answer: createTag('div', { class: 'faq-panel-answer' }) });
      return;
    }
    if (node.nodeType !== 1 && !node.textContent.trim()) return;
    if (items.length) items[items.length - 1].answer.append(node);
    else intro.push(node);
  });
  const built = items.map(({ question, answer }) => (nested
    ? buildSub(question, answer)
    : createTag('div', { class: 'faq-panel-item' }, [question, answer])));
  return intro.length ? [createTag('div', { class: 'faq-panel-intro' }, intro), ...built] : built;
}

function buildCategory(titleCell, bodyCell, nested) {
  const heading = titleCell.querySelector('h1, h2, h3, h4, h5, h6');
  const label = createTag('h3', { class: 'faq-panel-category' });
  if (heading?.id) label.id = heading.id;
  label.append(...(heading || titleCell).childNodes);
  const summary = createTag('summary', { class: 'faq-panel-trigger' }, [label, icon()]);
  const body = createTag('div', { class: 'faq-panel-body' }, buildItems([...bodyCell.childNodes], { nested }));
  return createTag('li', { class: 'faq-panel-row' }, createTag('details', { class: 'faq-panel-details' }, [summary, body]));
}

const headingOnly = (cell) => cell.children.length > 0
  && [...cell.children].every((c) => /^H[1-3]$/.test(c.tagName));

async function decorateCourseButtons(el) {
  const miloLibs = getEventConfig()?.miloConfig?.miloLibs || LIBS;
  try {
    const { decorateButtons } = await import(`${miloLibs}/utils/decorate.js`);
    el.querySelectorAll('.faq-panel-body').forEach((body) => decorateButtons(body));
  } catch (e) {
    window.lana?.log(`faq-panel: could not decorate buttons: ${e.message}`, { tags: 'faq-panel' });
  }
}

export const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const STICKY_NAV_OFFSET = 120;
const ROW_OPEN_TRANSITION_MS = 360;

function uniqueId(base) {
  let id = base;
  for (let n = 2; document.getElementById(id); n += 1) id = `${base}-${n}`;
  return id;
}

/**
 * offsetTop, not getBoundingClientRect: the latter includes the translate of Milo's
 * parallax-move-up scroll entry (libs/c2/styles/styles.css).
 */
export function layoutTop(el) {
  let top = 0;
  for (let node = el; node; node = node.offsetParent) top += node.offsetTop;
  return top;
}

function scrollToRow(target, behavior) {
  const top = layoutTop(target) - STICKY_NAV_OFFSET;
  window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion() ? 'instant' : behavior });
}

const USER_SCROLL = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
export const SETTLE_MS = 3000;

function settleOnRow(target) {
  let timer;
  let observer;
  const stop = () => {
    observer?.disconnect();
    clearTimeout(timer);
    USER_SCROLL.forEach((type) => window.removeEventListener(type, stop));
  };
  const settle = () => {
    if (Math.abs(layoutTop(target) - window.scrollY - STICKY_NAV_OFFSET) > 2) scrollToRow(target, 'instant');
  };
  USER_SCROLL.forEach((type) => window.addEventListener(type, stop, { passive: true }));
  if (window.ResizeObserver) {
    observer = new ResizeObserver(settle);
    observer.observe(document.body);
  }
  timer = setTimeout(() => { settle(); stop(); }, SETTLE_MS);
  return stop;
}

function openFromHash(el) {
  const id = fragmentId();
  if (!id) return null;
  const target = el.querySelector(`[id="${CSS.escape(id)}"]`);
  if (!target) return null;
  for (let d = target.closest('details'); d && el.contains(d); d = d.parentElement.closest('details')) {
    d.dataset.fromHash = 'true';
    d.open = true;
  }
  scrollToRow(target, 'instant');
  return settleOnRow(target);
}

function addDeepLinks(el) {
  const prefixOption = [...el.classList].find((c) => c.startsWith('ids-'));
  const prefix = prefixOption ? `${prefixOption.slice(4)}-` : '';
  el.querySelectorAll('.faq-panel-category, .faq-panel-question').forEach((heading) => {
    if (heading.id && !prefix) return;
    const slug = slugify(heading.textContent);
    if (!slug) return;
    heading.removeAttribute('id');
    heading.id = uniqueId(`${prefix}${slug}`);
  });
  const courses = el.classList.contains('courses');
  const listeners = new AbortController();
  const timers = new Set();
  const { signal } = listeners;
  el.querySelectorAll('details').forEach((details) => {
    details.addEventListener('toggle', () => {
      const fromHash = details.dataset.fromHash === 'true';
      delete details.dataset.fromHash;
      if (!details.open || fromHash) return;
      const heading = details.querySelector(':scope > summary :is(.faq-panel-category, .faq-panel-question)');
      if (heading?.id && window.location.hash !== `#${heading.id}`) {
        window.history.pushState(null, '', `#${heading.id}`);
      }
      if (courses) {
        const timer = setTimeout(() => {
          timers.delete(timer);
          scrollToRow(details, 'smooth');
        }, ROW_OPEN_TRANSITION_MS);
        timers.add(timer);
      }
    }, { signal });
  });
  let stop = null;
  const onHashChange = () => {
    stop?.();
    stop = openFromHash(el);
  };
  onHashChange();
  window.addEventListener('hashchange', onHashChange, { signal });
  onElementDetached(el, () => {
    listeners.abort();
    timers.forEach((timer) => clearTimeout(timer));
    stop?.();
  });
}

export default async function init(el) {
  const nested = el.classList.contains('nested');
  const rows = [...el.querySelectorAll(':scope > div')];
  const out = [];
  let list = null;
  let group = null;
  rows.forEach((row, i) => {
    const cells = [...row.children];
    if (!cells.length) return;
    const filled = cells.filter((c) => c.textContent.trim());
    if (!filled.length) return;
    if (filled.length === 1 && headingOnly(filled[0])) {
      const heading = filled[0].firstElementChild;
      list = null;
      if (i === 0 && /^H[12]$/.test(heading.tagName)) {
        heading.classList.add('faq-panel-title');
        out.push(heading);
        return;
      }
      heading.classList.add('faq-panel-group-title');
      group = createTag('div', { class: 'faq-panel-group' }, heading);
      out.push(group);
      return;
    }
    if (filled.length >= 2) {
      if (!list) {
        list = createTag('ul', { class: 'faq-panel-rows' });
        if (group) group.append(list);
        else out.push(list);
      }
      list.append(buildCategory(filled[0], filled[1], nested));
    }
  });
  el.replaceChildren(...out);
  // parallax-move-up and parallax-opacity are animated by Milo libs/c2/styles/styles.css
  el.querySelectorAll('.faq-panel-row').forEach((row) => {
    row.classList.add('parallax-move-up', 'parallax-opacity');
  });
  addDeepLinks(el);
  if (el.classList.contains('courses')) await decorateCourseButtons(el);
}
