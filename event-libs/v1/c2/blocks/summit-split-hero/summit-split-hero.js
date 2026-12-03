import { getEventConfig, LIBS } from '../../../utils/utils.js';

/*
 * C2 summit-split-hero (Summit migration POC): the summit.adobe.com online-page opener (section.marquee-module
 * on /na/faq/online, /na/sponsors/online, /na/speakers/online): a red panel with the white
 * heading (+ optional text and button) beside a looping video, stacked (video first) below
 * 1024px.
 *
 * Authoring (one row, two cells, either order):
 *   | Summit Split Hero (media-end) |
 *   | video: a Milo autoplay video link (…/media_<hash>.mp4#_autoplay) or a picture |
 *   | <h1>heading</h1> optional paragraph(s), optional button (**[link](…#_button-fill)**) |
 * The video plays through Milo's own video handling (autoplay, loop, muted, pause button).
 * Options: `media-end` puts the video on the right from 1024px (speakers/online); default left.
 */

const MEDIA = 'picture, video, .video-container, a[href*=".mp4"]';

export function splitCells(el) {
  const cells = [...el.querySelectorAll(':scope > div > div')];
  const media = cells.find((c) => c.querySelector(MEDIA) && !c.querySelector('h1, h2, h3'));
  const text = cells.find((c) => c !== media && c.textContent.trim());
  return { media, text };
}

export default async function init(el) {
  const { media, text } = splitCells(el);
  if (media) media.classList.add('summit-split-hero-media');
  if (text) {
    text.classList.add('summit-split-hero-text');
    const miloLibs = getEventConfig()?.miloConfig?.miloLibs || LIBS;
    try {
      const { decorateButtons } = await import(`${miloLibs}/utils/decorate.js`);
      decorateButtons(text);
    } catch (e) {
      window.lana?.log(`summit-split-hero: could not decorate buttons: ${e.message}`, { tags: 'summit-split-hero' });
    }
  }
  el.replaceChildren(...[media, text].filter(Boolean));
}
