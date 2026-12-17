import fragmentId from '../../utils/fragment-id.js';

const DESCRIPTION = ':is(p, div):not(.eyebrow, .action-area):not(:has(> a:only-child.con-button))';
const BLOCK_STATUS_TIMEOUT_MS = 5000;

export function readVariants(el) {
  return [...el.querySelectorAll(':scope > div')].map((row) => {
    const [key, heading, description] = [...row.children];
    return {
      key: key?.textContent.trim().toLowerCase().replace(/^#/, ''),
      heading,
      description,
    };
  }).filter((v) => v.key && v.heading);
}

export function applyVariant(section, variant) {
  const h1 = section.querySelector('h1');
  if (!h1) return false;
  h1.textContent = variant.heading.textContent.trim();
  let description = h1.nextElementSibling;
  while (description && !description.matches(DESCRIPTION)) description = description.nextElementSibling;
  if (description && variant.description) {
    const source = variant.description.querySelector('p') || variant.description;
    description.replaceChildren(...source.childNodes);
  }
  return true;
}

function whenHeroReady(section, apply) {
  const ready = () => {
    const rc = section.querySelector('.rich-content');
    return section.querySelector('h1') && (!rc || rc.dataset.blockStatus === 'loaded');
  };
  if (ready()) { apply(); return; }
  let timeout;
  const observer = new MutationObserver(() => {
    if (!ready()) return;
    observer.disconnect();
    clearTimeout(timeout);
    if (section.isConnected) apply();
  });
  observer.observe(section, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-block-status'] });
  timeout = setTimeout(() => {
    observer.disconnect();
    if (section.isConnected && section.querySelector('h1')) apply();
  }, BLOCK_STATUS_TIMEOUT_MS);
}

export default function init(el) {
  el.hidden = true;
  const section = el.closest('.section') || el.parentElement;
  const key = fragmentId().toLowerCase();
  const variant = key && readVariants(el).find((v) => v.key === key);
  el.remove();
  if (variant && section) whenHeroReady(section, () => applyVariant(section, variant));
}
