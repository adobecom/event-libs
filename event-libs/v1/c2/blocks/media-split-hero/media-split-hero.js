import { getEventConfig, LIBS } from '../../../utils/utils.js';

/*
 * C2 media-split-hero: a page opener with a coloured text panel (white heading, optional text and
 * button) beside a looping video or a picture, stacked (media first) below 1024px. First built for
 * the Adobe Summit migration POC, from the summit.adobe.com online-page openers
 * (section.marquee-module, red panel).
 *
 * Authoring (one row, two cells, either order):
 *   | Media Split Hero (media-end) |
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
