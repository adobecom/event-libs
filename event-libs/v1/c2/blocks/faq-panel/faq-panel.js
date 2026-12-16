import { createTag, getEventConfig, LIBS } from '../../../utils/utils.js';

/*
 * C2 faq-panel: an FAQ panel. First built for the Adobe Summit migration POC, from the
 * summit.adobe.com FAQ page (.faq-accordion-container): a grey panel with the group title, then
 * either an open card of
 * questions and answers ("Top questions") or category rows that open to their questions and
 * answers (all closed by default).
 *
 * Authoring:
 *   | FAQ Panel |
 *   | <h2>group title</h2>                                         |
 *   | <h3>category</h3>   | <h4>question</h4> answer… <h4>…</h4> … |   (one row per category)
 *   | <h4>question</h4> answer… (one cell: shown open, no category) |
 * Questions are the h4 headings; everything up to the next h4 is the answer (paragraphs, lists,
 * links). Content before a category's first h4 is kept as its intro. Categories use native
 * <details>/<summary> (keyboard and screen-reader support).
 *
 *   | <h3>group heading</h3> (one cell, heading only) |   (e.g. "Morning sessions": a heading
 *     inside the panel; the rows after it form a new list)
 *
 * `nested` option (`FAQ Panel (nested)`, e.g. /na/certifications): inside an open category, each
 * h4 (an exam) is itself a closed row that opens to its answer, like the source's nested
 * certification accordions.
 * `courses` option (`FAQ Panel (courses)`, e.g. /na/preconference): rows are courses (h3 title |
 * description, product, Register button); labels in the display font, and em/strong links become
 * Milo buttons (Register = outline), like the source course lists.
 */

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

/*
 * Deep links: every category (h3) and question (h4) has an id, so `page#id` opens its row (and
 * the row around it) and scrolls to it, and opening a category puts its id in the address bar.
 * Authored heading ids are kept; otherwise the id is a slug of the text. An `ids-<prefix>` option
 * puts `<prefix>-` in front of the new ids (e.g. `ids-full-day` gives `#full-day-<title>`, the
 * ids of the source preconference page).
 */
export const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// room for the sticky global navigation above a row scrolled into view
const SCROLL_OFFSET = 120;

function uniqueId(base) {
  let id = base;
  for (let n = 2; document.getElementById(id); n += 1) id = `${base}-${n}`;
  return id;
}

/**
 * Page position from the layout boxes (offsetTop), not getBoundingClientRect: the rows' scroll
 * entry (rise and fade in) starts them translated down, and a position read during it would land
 * the row under the sticky navigation once the animation ends.
 */
export function layoutTop(el) {
  let top = 0;
  for (let node = el; node; node = node.offsetParent) top += node.offsetTop;
  return top;
}

function scrollToRow(target, behavior) {
  const top = layoutTop(target) - SCROLL_OFFSET;
  window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion() ? 'instant' : behavior });
}

const USER_SCROLL = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
export const SETTLE_MS = 3000;

/**
 * Blocks and images above the row can still change height after the first scroll, which would
 * leave the row under the sticky navigation. Until SETTLE_MS has passed, or the visitor scrolls, keep the row
 * SCROLL_OFFSET below the top whenever the page above it changes size.
 */
function settleOnRow(target) {
  let timer;
  let observer;
  const stop = () => {
    observer?.disconnect();
    clearTimeout(timer);
    USER_SCROLL.forEach((type) => window.removeEventListener(type, stop));
  };
  const settle = () => {
    if (Math.abs(layoutTop(target) - window.scrollY - SCROLL_OFFSET) > 2) scrollToRow(target, 'instant');
  };
  USER_SCROLL.forEach((type) => window.addEventListener(type, stop, { passive: true }));
  if (window.ResizeObserver) {
    observer = new ResizeObserver(settle);
    observer.observe(document.body);
  }
  timer = setTimeout(() => { settle(); stop(); }, SETTLE_MS);
}

function openFromHash(el) {
  const id = decodeURIComponent(window.location.hash.slice(1));
  if (!id) return false;
  const target = el.querySelector(`[id="${CSS.escape(id)}"]`);
  if (!target) return false;
  for (let d = target.closest('details'); d && el.contains(d); d = d.parentElement.closest('details')) {
    d.dataset.fromHash = 'true';
    d.open = true;
  }
  scrollToRow(target, 'instant');
  settleOnRow(target);
  return true;
}

function addDeepLinks(el) {
  const prefixOption = [...el.classList].find((c) => c.startsWith('ids-'));
  const prefix = prefixOption ? `${prefixOption.slice(4)}-` : '';
  el.querySelectorAll('.faq-panel-category, .faq-panel-question').forEach((heading) => {
    // authored ids are kept, unless an ids-<prefix> option asks for prefixed ids
    if (heading.id && !prefix) return;
    const slug = slugify(heading.textContent);
    if (!slug) return;
    heading.removeAttribute('id');
    heading.id = uniqueId(`${prefix}${slug}`);
  });
  const courses = el.classList.contains('courses');
  el.querySelectorAll('details').forEach((details) => {
    details.addEventListener('toggle', () => {
      const fromHash = details.dataset.fromHash === 'true';
      delete details.dataset.fromHash;
      if (!details.open || fromHash) return;
      const heading = details.querySelector(':scope > summary :is(.faq-panel-category, .faq-panel-question)');
      if (heading?.id && window.location.hash !== `#${heading.id}`) {
        window.history.pushState(null, '', `#${heading.id}`);
      }
      // courses: bring the opened course to the top of the screen (source preconference page)
      if (courses) setTimeout(() => scrollToRow(details, 'smooth'), 360);
    });
  });
  openFromHash(el);
  window.addEventListener('hashchange', () => openFromHash(el));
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
    // a blank authoring row (cells without text) is skipped instead of failing the whole block
    if (!filled.length) return;
    if (filled.length === 1 && headingOnly(filled[0])) {
      const heading = filled[0].firstElementChild;
      list = null;
      // row 1 h1/h2 = the panel title
      if (i === 0 && /^H[12]$/.test(heading.tagName)) {
        heading.classList.add('faq-panel-title');
        out.push(heading);
        return;
      }
      // an h3-only row = a group heading inside the panel; its rows follow it in the same group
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
      return;
    }
    const items = buildItems([...filled[0].childNodes]);
    if (items.length) out.push(createTag('div', { class: 'faq-panel-card' }, items));
  });
  el.replaceChildren(...out);
  // Same scroll entry as Milo's C2 faq block: each visible row rises and fades in (Milo C2 styles
  // run the animation and skip it for reduced motion).
  el.querySelectorAll('.faq-panel-row, :scope > .faq-panel-card').forEach((row) => {
    row.classList.add('parallax-move-up', 'parallax-opacity');
  });
  addDeepLinks(el);
  if (el.classList.contains('courses')) await decorateCourseButtons(el);
}
