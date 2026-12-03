import { createTag } from '../../../utils/utils.js';

/*
 * C2 summit-price-table (Summit migration POC): a grey pricing panel with one row per pass, like the
 * summit.adobe.com pricing tables (.pricing-table-module: "Full conference passes",
 * "Preconference and add-ons").
 *
 * Authoring:
 *   | Summit Price Table |
 *   | title: heading + optional note (one cell)                                   |
 *   | pass name (first paragraph) + note | price (first paragraph) + label | ... |  (up to 4 prices)
 * Rows alternate white / panel grey. Prices line up in four right-aligned columns from 1024px
 * (a row with fewer prices fills the last columns); below 1024px they wrap under the pass name
 * (a single price stays beside it).
 */

export const MAX_PRICES = 4;

function splitCell(cell) {
  const parts = [...cell.children].filter((n) => n.textContent.trim());
  if (!parts.length && cell.textContent.trim()) {
    const p = createTag('p');
    p.append(...cell.childNodes);
    return [p];
  }
  return parts;
}

function buildTitle(cell) {
  const title = createTag('div', { class: 'summit-price-table-title' });
  title.append(...cell.childNodes);
  const heading = title.querySelector('h1, h2, h3, h4, h5, h6');
  if (heading) heading.classList.add('summit-price-table-heading');
  return title;
}

function buildPrice(cell) {
  const [price, ...label] = splitCell(cell);
  const item = createTag('li', { class: 'summit-price-table-price' });
  if (price) item.append(createTag('span', { class: 'summit-price-table-amount' }, [...price.childNodes]));
  if (label.length) {
    const date = createTag('span', { class: 'summit-price-table-label' });
    label.forEach((p, i) => {
      if (i) date.append(createTag('br'));
      date.append(...p.childNodes);
    });
    item.append(date);
  }
  return item;
}

function buildRow(cells) {
  const [infoCell, ...priceCells] = cells;
  const row = createTag('li', { class: 'summit-price-table-row' });
  const [name, ...notes] = splitCell(infoCell);
  const info = createTag('div', { class: 'summit-price-table-info' });
  if (name) info.append(createTag('p', { class: 'summit-price-table-name' }, [...name.childNodes]));
  notes.forEach((p) => {
    p.classList.add('summit-price-table-note');
    info.append(p);
  });
  row.append(info);
  const prices = priceCells.filter((c) => c.textContent.trim()).slice(0, MAX_PRICES).map(buildPrice);
  if (prices.length) {
    const list = createTag('ul', { class: `summit-price-table-prices prices-${prices.length}` }, prices);
    row.append(list);
    if (prices.length === 1) row.classList.add('single');
  }
  return row;
}

export default function init(el) {
  const rows = [...el.querySelectorAll(':scope > div')];
  const out = [];
  let body = rows;
  const firstCells = rows[0] ? [...rows[0].children] : [];
  if (firstCells.length === 1 && firstCells[0].querySelector('h1, h2, h3, h4, h5, h6')) {
    out.push(buildTitle(firstCells[0]));
    body = rows.slice(1);
  }
  const list = createTag('ul', { class: 'summit-price-table-rows' });
  body.forEach((row) => {
    const cells = [...row.children];
    if (cells.length && cells[0].textContent.trim()) list.append(buildRow(cells));
  });
  out.push(list);
  el.replaceChildren(...out);
}
