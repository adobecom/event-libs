import { getEventConfig, LIBS } from '../../../utils/utils.js';

const MEDIA = 'picture, video, .video-container, a[href*=".mp4"]';

export function splitCells(el) {
  const cells = [...el.querySelectorAll(':scope > div > div')];
  const media = cells.find((c) => c.querySelector(MEDIA) && !c.querySelector('h1, h2, h3'));
  const text = cells.find((c) => c !== media && c.textContent.trim());
  return { media, text };
}

export default async function init(el) {
  const { media, text } = splitCells(el);
  if (media) media.classList.add('media-split-hero-media');
  if (text) {
    text.classList.add('media-split-hero-text');
    const miloLibs = getEventConfig()?.miloConfig?.miloLibs || LIBS;
    try {
      const { decorateButtons } = await import(`${miloLibs}/utils/decorate.js`);
      decorateButtons(text);
    } catch (e) {
      window.lana?.log(`media-split-hero: could not decorate buttons: ${e.message}`, { tags: 'media-split-hero' });
    }
  }
  el.replaceChildren(...[media, text].filter(Boolean));
}
