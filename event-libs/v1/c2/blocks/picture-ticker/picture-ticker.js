import { createTag } from '../../../utils/utils.js';
import loadMiloC2Block from '../../utils/milo-c2-block.js';

export default async function init(el) {
  const initLogoTicker = await loadMiloC2Block('logo-ticker');
  el.classList.add('logo-ticker');
  el.classList.remove('pictures');

  // Stock Milo accepts icon elements. Adapt the input, keeping the picture and its alt text.
  el.firstElementChild?.querySelectorAll('picture:not(span.icon *)').forEach((picture) => {
    const wrapper = createTag('span', { class: 'icon picture-ticker-logo' });
    picture.before(wrapper);
    wrapper.append(picture);
  });
  initLogoTicker(el);
}
