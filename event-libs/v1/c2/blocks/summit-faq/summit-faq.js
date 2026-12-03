import { createTag, getEventConfig, LIBS } from '../../../utils/utils.js';

/*
 * C2 summit-faq (Summit migration POC): one FAQ group panel like the summit.adobe.com FAQ page
 * (.faq-accordion-container): a grey panel with the group title, then either an open card of
 * questions and answers ("Top questions") or category rows that open to their questions and
 * answers (all closed by default).
 *
 * Authoring:
 *   | Summit FAQ |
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
 * `nested` option (`Summit FAQ (nested)`, e.g. /na/certifications): inside an open category, each
 * h4 (an exam) is itself a closed row that opens to its answer, like the source's nested
 * certification accordions.
 * `courses` option (`Summit FAQ (courses)`, e.g. /na/preconference): rows are courses (h3 title |
 * description, product, Register button); labels in the display font, and em/strong links become
 * Milo buttons (Register = outline), like the source course lists.
 */

const QUESTION = 'h4, h5, h6';

const icon = () => createTag('span', { class: 'summit-faq-icon', 'aria-hidden': 'true' });

function buildSub(question, answer) {
  const summary = createTag('summary', { class: 'summit-faq-trigger' }, [question, icon()]);
  return createTag('details', { class: 'summit-faq-item summit-faq-sub' }, [summary, answer]);
}

export function buildItems(nodes, { nested = false } = {}) {
  const intro = [];
  const items = [];
  nodes.forEach((node) => {
    if (node.nodeType === 1 && node.matches(QUESTION)) {
      const question = createTag('h4', { class: 'summit-faq-question' });
      question.append(...node.childNodes);
      items.push({ question, answer: createTag('div', { class: 'summit-faq-answer' }) });
      return;
    }
    if (node.nodeType !== 1 && !node.textContent.trim()) return;
    if (items.length) items[items.length - 1].answer.append(node);
    else intro.push(node);
  });
  const built = items.map(({ question, answer }) => (nested
    ? buildSub(question, answer)
    : createTag('div', { class: 'summit-faq-item' }, [question, answer])));
  return intro.length ? [createTag('div', { class: 'summit-faq-intro' }, intro), ...built] : built;
}

function buildCategory(titleCell, bodyCell, nested) {
  const heading = titleCell.querySelector('h1, h2, h3, h4, h5, h6');
  const label = createTag('h3', { class: 'summit-faq-category' });
  label.append(...(heading || titleCell).childNodes);
  const summary = createTag('summary', { class: 'summit-faq-trigger' }, [label, icon()]);
  const body = createTag('div', { class: 'summit-faq-body' }, buildItems([...bodyCell.childNodes], { nested }));
  return createTag('li', { class: 'summit-faq-row' }, createTag('details', { class: 'summit-faq-details' }, [summary, body]));
}

const headingOnly = (cell) => cell.children.length > 0
  && [...cell.children].every((c) => /^H[1-3]$/.test(c.tagName));

async function decorateCourseButtons(el) {
  const miloLibs = getEventConfig()?.miloConfig?.miloLibs || LIBS;
  try {
    const { decorateButtons } = await import(`${miloLibs}/utils/decorate.js`);
    el.querySelectorAll('.summit-faq-body').forEach((body) => decorateButtons(body));
  } catch (e) {
    window.lana?.log(`summit-faq: could not decorate buttons: ${e.message}`, { tags: 'summit-faq' });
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
    if (filled.length === 1 && headingOnly(filled[0])) {
      const heading = filled[0].firstElementChild;
      list = null;
      // row 1 h1/h2 = the panel title
      if (i === 0 && /^H[12]$/.test(heading.tagName)) {
        heading.classList.add('summit-faq-title');
        out.push(heading);
        return;
      }
      // an h3-only row = a group heading inside the panel; its rows follow it in the same group
      heading.classList.add('summit-faq-group-title');
      group = createTag('div', { class: 'summit-faq-group' }, heading);
      out.push(group);
      return;
    }
    if (filled.length >= 2) {
      if (!list) {
        list = createTag('ul', { class: 'summit-faq-rows' });
        if (group) group.append(list);
        else out.push(list);
      }
      list.append(buildCategory(cells[0], cells[1], nested));
      return;
    }
    const items = buildItems([...filled[0].childNodes]);
    if (items.length) out.push(createTag('div', { class: 'summit-faq-card' }, items));
  });
  el.replaceChildren(...out);
  if (el.classList.contains('courses')) await decorateCourseButtons(el);
}
