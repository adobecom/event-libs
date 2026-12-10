import { logError } from '../../utils/lana-log.js';
import { createTag } from '../../utils/utils.js';

export const PREVIEW_BRANCH = 'eventcircle-poc';
export const PREVIEW_HOST = 'main--da-events--adobecom.aem.live';
export const PREVIEW_PATH = '/drafts/strata/dme-create-now-dev-space/test-circle/bucuresti/ro/2026-12-10';

export function shouldMountEventCirclePreview(url) {
  return url.hostname === PREVIEW_HOST
    && [PREVIEW_PATH, `${PREVIEW_PATH}.html`].includes(url.pathname)
    && url.searchParams.get('eventlibs') === PREVIEW_BRANCH;
}

export default async function initEventCirclePreview(parent) {
  // if (!shouldMountEventCirclePreview(new URL(window.location.href))) return;
  if (parent !== document || document.querySelector('[data-eventcircle-preview]')) return;
  try {
    const { default: mount } = await import('./mount.js');
    mount();
  } catch (error) {
    logError('eventcircle,prototype', 'Unable to load the EventCircle branch preview', error);
    const message = createTag('p', { role: 'alert' });
    message.textContent = 'The EventCircle prototype could not load. Check the preview branch and reload.';
    document.querySelector('main')?.prepend(message);
  }
}
