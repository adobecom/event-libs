import { createTag } from '../../../v1/utils/utils.js';

export const variants = { A: 'Event home', B: 'Community workspace', C: 'Discovery journal' };

export default function createSwitcher(current, onChange) {
  const switcher = createTag('nav', { class: 'prototype-switcher', 'aria-label': 'Prototype layout variants' });
  switcher.innerHTML = `<button type="button" aria-label="Previous variant" data-direction="-1">&larr;</button><span><small>LAYOUT STUDY ${Object.keys(variants).indexOf(current) + 1} / 3</small><strong>${current} &middot; ${variants[current]}</strong></span><button type="button" aria-label="Next variant" data-direction="1">&rarr;</button>`;
  switcher.addEventListener('click', (event) => {
    const direction = event.target.closest('[data-direction]')?.dataset.direction;
    if (direction) {
      onChange(Number(direction));
      switcher.querySelector(`[data-direction="${direction}"]`)?.focus();
    }
  });
  return switcher;
}
