/*
 * C2 promo-variants: alternative hero copy chosen by the URL hash, like the summit.adobe.com
 * pricing page (pricing.js): /pricing#tapa and /pricing#mailing show a promo heading and
 * description instead of the default ones.
 *
 * Authoring, in the hero's section, after the hero Rich Content:
 *   | Promo Variants |
 *   | tapa    | heading text | description (text, links) |
 *   | mailing | heading text | description (text, links) |
 * The hash is read once, on load (as on the source). When it matches a row's key, the section's
 * h1 and the paragraph after it take that row's heading and description; the hero's buttons stay.
 * The block itself never shows, and is removed once applied.
 */

const DESCRIPTION = ':is(p, div):not(.eyebrow, .action-area):not(:has(> a:only-child.con-button))';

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

/**
 * Milo decorates the hero Rich Content in parallel with this block, and its result would replace
 * copy swapped too early: wait until the section's Rich Content has loaded.
 */
function whenHeroReady(section, apply) {
  // ready once the hero Rich Content says it has loaded (a section without one: its h1 is there)
  const ready = () => {
    const rc = section.querySelector('.rich-content');
    return section.querySelector('h1') && (!rc || rc.dataset.blockStatus === 'loaded');
  };
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    apply();
  };
  if (ready()) { run(); return; }
  const observer = new MutationObserver(() => {
    if (!ready()) return;
    observer.disconnect();
    run();
  });
  observer.observe(section, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-block-status'] });
  // fallback if the status never arrives
  setTimeout(() => { observer.disconnect(); if (section.querySelector('h1')) run(); }, 5000);
}

export default function init(el) {
  el.hidden = true;
  const section = el.closest('.section') || el.parentElement;
  const key = decodeURIComponent(window.location.hash.slice(1)).toLowerCase();
  const variant = key && readVariants(el).find((v) => v.key === key);
  el.remove();
  if (variant && section) whenHeroReady(section, () => applyVariant(section, variant));
}
