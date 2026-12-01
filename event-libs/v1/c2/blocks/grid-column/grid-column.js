import { LIBS } from '../../../utils/utils.js';
import { logDebug } from '../../../utils/lana-log.js';

function isFragmentPath(href) {
  try {
    return new URL(href).pathname.includes('/fragments/');
  } catch {
    return false;
  }
}

export default async function init(el) {
  const link = el.querySelector('a');
  if (!link) return;
  // Only load a genuine /fragments/ link (matched on the pathname, so a /fragments/ in a query or
  // hash can't slip through) — fragment-loading a dynamic link (e.g. a playlist's session-row link)
  // re-decorates and re-renders it, looping indefinitely. Plain links are valid content and stay
  // rendered as authored.
  if (!isFragmentPath(link.href)) {
    logDebug('grid-column-c2', `leaving non-fragment link as authored - ${link.href}`);
    return;
  }
  const { default: loadFragment } = await import(`${LIBS}/blocks/fragment/fragment.js`);
  await loadFragment(link);
}
