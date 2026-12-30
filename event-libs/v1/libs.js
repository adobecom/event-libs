const EVENT_BLOCKS = [
  'bento-cards',
  'chrono-box',
  'daa-injection',
  'event-agenda',
  'event-map',
  'event-partners',
  'event-product-blades',
  'event-schema',
  'event-subscription-form',
  'events-form',
  'grid-column',
  'mobile-rider',
  'preview-bar',
  'profile-cards',
  'sessions-hub',
  'promotional-content',
  'venue-additional-info',
  'youtube-chat',
  'image-links',
  'venue-map',
];

const EVENT_BLOCKS_C2 = [
  'event-card',
  'event-carousel',
  'upcoming-sessions',
  'featured-sessions',
  'chrono-box',
  'grid-column',
  'mobile-rider',
  'session-video-player',
  'session-video-playlist',
  'event-marquee',
  'sessions-guide',
  'sessions-guide-full-page',
  'session-broadcast',
  'session-state-demo',
  'in-person-banner',
  'event-session-details',
  'event-featured-products',
  'event-speakers',
  'event-session-resources',
  'event-youtube',
  'count-up',
  'quote-mosaic',
  'pricing-panel',
  'faq-panel',
  'sponsor-form',
  'promo-variants',
  'photo-tile',
  'fit-tab',
  'picture-ticker',
];

// Only the utilities scripts.js actually needs directly
import {
  getEventServiceEnv,
  getMetadata,
  setMetadata,
  getSusiOptions,
  setEventConfig,
  updateEventConfig,
  getEventConfig,
} from './utils/utils.js';

// Pre-load the most commonly used functions from decorate.js to reduce initial network load
import {
  decorateEvent,
  getNonProdData,
  validatePageAndRedirect,
  processAutoBlockLinks,
} from './utils/decorate.js';

import { registerHydrator } from './hydrate/hydrate.js';
import repeatTemplate from './hydrate/repeat-template.js';

// The files that the imports above depend on. Listing them lets the browser request them all at
// once instead of finding them one level at a time. Every event page loads these before it paints,
// so keep the list short; test/unit/libs.test.js checks that it's complete.
import './utils/constances.js';
import './deps/block-mediator.min.js';
import './utils/lana-log.js';
import './utils/esp-controller.js';
import './utils/data-utils.js';
import './utils/dictionary-manager.js';
import './utils/date-time-helper.js';
import './utils/tier-1-event-config.js';
import './hydrate/log.js';
import './hydrate/image-links.js';
import './c2/utils/youtube-launch-seed.js';
import './c2/utils/summit-blocks.js';

// Core exports - always available (synchronous)
export {
  getEventServiceEnv,
  getMetadata,
  setMetadata,
  getSusiOptions,
  setEventConfig,
  updateEventConfig,
  getEventConfig,
  decorateEvent,
  getNonProdData,
  validatePageAndRedirect,
  processAutoBlockLinks,
  registerHydrator,
  repeatTemplate,
  EVENT_BLOCKS,
  EVENT_BLOCKS_C2,
};

// Lazy-loaded delayed actions for event pages
export const eventsDelayedActions = async () => {
  const { lazyCaptureProfile } = await import('./utils/profile.js');
  lazyCaptureProfile();

  if (getMetadata('meta-pixel')) {
    const { default: initMetaPixel } = await import('../scripts/meta-pixel.js');
    initMetaPixel();
  }
};

// Unlike eventsDelayedActions, this must run on any page (no event-id required) --
// consumer sites should call it unconditionally, independent of event-specific
// decoration.
export const initMiloSiteRedesignOverride = async () => {
  if (getMetadata('override-milo-ace1209') !== 'true') return;
  const { default: init } = await import('./features/milo-site-redesign-override/index.js');
  return init();
};
