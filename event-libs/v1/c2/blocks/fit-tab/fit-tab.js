import loadMiloC2Block from '../../utils/milo-c2-block.js';

export default async function init(el) {
  const initTabs = await loadMiloC2Block('tabs');
  el.classList.add('tabs');
  await initTabs(el);
}
