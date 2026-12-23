import { LIBS } from '../../utils/utils.js';
import { logWarning } from '../../utils/lana-log.js';

export default async function init(el) {
  // Milo loads /fragments/ links inside a block before the block itself, so the authored link is
  // usually gone by now and any link found here belongs to the loaded content.
  if (el.querySelector('.fragment, [data-path]')) return;
  const link = el.querySelector('a');
  if (!link) return;
  if (!link.href.includes('/fragments/')) {
    logWarning('grid-column', `link is missing the required /fragments/ path segment - ${link.href}`);
  }
  const { default: loadFragment } = await import(`${LIBS}/blocks/fragment/fragment.js`);
  await loadFragment(link);
}
