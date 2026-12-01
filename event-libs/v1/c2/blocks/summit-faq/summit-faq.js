import { createTag } from '../../../utils/utils.js';

/*
 * C2 summit-faq (EMA POC): one FAQ group panel like the summit.adobe.com FAQ page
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
 * links). Categories use native <details>/<summary> (keyboard and screen-reader support).
 */

const QUESTION = 'h4, h5, h6';

export function buildItems(nodes) {
  const items = [];
  nodes.forEach((node) => {
    if (node.nodeType !== 1) {
      if (node.textContent.trim() && items.length) items[items.length - 1].answer.append(node);
      return;
    }
    if (node.matches(QUESTION)) {
      const question = createTag('h4', { class: 'summit-faq-question' });
      question.append(...node.childNodes);
      items.push({ question, answer: createTag('div', { class: 'summit-faq-answer' }) });
    } else if (items.length) {
      items[items.length - 1].answer.append(node);
    }
  });
  return items.map(({ question, answer }) => createTag('div', { class: 'summit-faq-item' }, [question, answer]));
}

function buildCategory(titleCell, bodyCell) {
  const heading = titleCell.querySelector('h1, h2, h3, h4, h5, h6');
  const label = createTag('h3', { class: 'summit-faq-category' });
  label.append(...(heading || titleCell).childNodes);
  const summary = createTag('summary', { class: 'summit-faq-trigger' }, [label, createTag('span', { class: 'summit-faq-icon', 'aria-hidden': 'true' })]);
  const body = createTag('div', { class: 'summit-faq-body' }, buildItems([...bodyCell.childNodes]));
  return createTag('li', { class: 'summit-faq-row' }, createTag('details', { class: 'summit-faq-details' }, [summary, body]));
}

export default function init(el) {
  const rows = [...el.querySelectorAll(':scope > div')];
  const out = [];
  let list = null;
  rows.forEach((row, i) => {
    const cells = [...row.children];
    if (!cells.length) return;
    const filled = cells.filter((c) => c.textContent.trim());
    if (i === 0 && filled.length === 1 && cells[0].querySelector('h1, h2, h3') && !cells[0].querySelector(QUESTION)) {
      const title = cells[0].querySelector('h1, h2, h3');
      title.classList.add('summit-faq-title');
      out.push(title);
      return;
    }
    if (filled.length >= 2) {
      if (!list) {
        list = createTag('ul', { class: 'summit-faq-rows' });
        out.push(list);
      }
      list.append(buildCategory(cells[0], cells[1]));
      return;
    }
    const items = buildItems([...filled[0].childNodes]);
    if (items.length) out.push(createTag('div', { class: 'summit-faq-card' }, items));
  });
  el.replaceChildren(...out);
}
