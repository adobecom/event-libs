import { getMetadata } from './utils.js';
import { logError, logWarning } from './lana-log.js';
import { FALLBACK_LOCALES, toPagePath } from './constances.js';

// Reads the `tier-1-event-config` metadata once during decorateEvent, before any block's
// init(), so every block on the page can read it.
let initialized = false;
let tierOneEventConfig = {};

// Authors pick icon and colour explicitly; this is the only fallback.
export const DEFAULT_ICON_COLOR = '#000000';

function slugify(name) {
  return name ? name.toLowerCase().replace(/[\s_]+/g, '-').replace(/[^a-z0-9-]/g, '') : '';
}

// Idempotent; no-ops after the first success and when the metadata is absent.
export function initTierOneEventConfig() {
  if (initialized) return;
  const raw = getMetadata('tier-1-event-config');
  if (!raw) return;
  initialized = true;
  try {
    tierOneEventConfig = JSON.parse(raw);
  } catch (err) {
    logError('tier-1-event-config', 'invalid tier-1-event-config JSON', err);
    return;
  }
  // Catches an author pasting the wrong event's Config. Silent if either side is missing.
  const pageEventId = getMetadata('event-id');
  if (tierOneEventConfig.eventId && pageEventId && tierOneEventConfig.eventId !== pageEventId) {
    logWarning('tier-1-event-config', `eventId mismatch: config authored for ${tierOneEventConfig.eventId}, page is ${pageEventId}`);
  }
}

// MAX pages live under /max, /max-new and so on, with or without a locale before it.
export function isMaxPage() {
  const [first = '', second = ''] = window.location.pathname.split('/').filter(Boolean);
  return /^max(?=[-.]|$)/.test(first in FALLBACK_LOCALES ? second : first);
}

const loggedMissingSettings = new Set();

// MAX's config leaves out settings whose MAX values are in our code. Other events have no default:
// the feature that needs the setting stays off, and the log names what to add to their config.
export function maxDefault(setting, value) {
  if (isMaxPage()) return value;
  if (!loggedMissingSettings.has(setting)) {
    loggedMissingSettings.add(setting);
    logWarning('tier-1-event-config', `${setting} is missing from the event's config`);
  }
  return null;
}

export function getTrackIcon(trackName) {
  if (!trackName) return null;
  const slug = slugify(trackName);
  const trackIcons = tierOneEventConfig.trackIcons || {};
  return trackIcons[trackName] || trackIcons[slug] || null;
}

// Each override text is mapped explicitly; there is no event-wide fallback. null when the
// text has no entry — callers apply DEFAULT_ICON_COLOR themselves.
export function getOverrideTrackIcon(overrideText) {
  if (!overrideText) return null;
  return (tierOneEventConfig.overrideTrackIcons?.byText || {})[overrideText] || null;
}

// { icon, pageUrl } or null. Purely the authored map, keyed by exact product name —
// no product icons exist anywhere to fall back to.
export function getProduct(productName) {
  if (!productName) return null;
  const products = tierOneEventConfig.products || {};
  return products[productName] || null;
}

export function getAllowDoubleBooking() {
  return !!tierOneEventConfig.allowDoubleBooking;
}

// Live playback pages, which differ per event. '' when unauthored; callers use maxDefault() then.
// Authored with or without `.html`; toPagePath matches whichever form the current host serves.
export function getHomepagePath() {
  return toPagePath(tierOneEventConfig.homepagePath || '');
}

export function getBroadcastPath() {
  return toPagePath(tierOneEventConfig.broadcastPath || '');
}

export function getEventStartMs() {
  const startMs = Number(tierOneEventConfig.eventStartDateTime);
  return Number.isFinite(startMs) && startMs > 0 ? startMs : null;
}

// Where Broadcast redirects once every session for the event has aired
// (session-broadcast/components/EndedState.js).
export function getSessionGuidePath() {
  return toPagePath(tierOneEventConfig.sessionGuidePath || '');
}
