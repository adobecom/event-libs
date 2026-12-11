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
  if (el.classList.contains('courses')) await decorateCourseButtons(el);
}
