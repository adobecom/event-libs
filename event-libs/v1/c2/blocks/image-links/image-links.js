import { createTag } from '../../../utils/utils.js';

const SIZES = ['large', 'medium', 'small'];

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

  // parallax-stagger-ltr is animated by Milo libs/c2/styles/styles.css
  list.classList.add('parallax-stagger-ltr');
  const hasHeader = header.textContent.trim() || header.querySelector('img, picture');
  el.replaceChildren(...(hasHeader ? [header] : []), list);
}
