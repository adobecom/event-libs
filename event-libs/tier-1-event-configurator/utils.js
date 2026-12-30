import {
  getSessionPrimaryTrack, extractDistinctPrimaryTracks, extractDistinctAllTracks,
  getSessionAdditionalTracks, getSessionOverrideText, extractDistinctOverrideTexts,
  getSessionProducts, extractDistinctProducts, getSessionDescription,
  getSessionIsLivestreamed, getSessionIsOnline,
} from '../v1/services/sessions/sessions-api.js';
import { logError } from '../v1/utils/lana-log.js';
import { DA_ORIGIN, DA_APP_PATH, HOMEPAGE_LINK_HASH_KEY } from './constants.js';

export {
  getSessionPrimaryTrack, extractDistinctPrimaryTracks, extractDistinctAllTracks,
  getSessionAdditionalTracks, getSessionOverrideText, extractDistinctOverrideTexts,
  getSessionProducts, extractDistinctProducts, getSessionDescription,
};

export async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);
    return successful;
  } catch (error) {
    logError('tier-1-event-configurator,utils', 'Error copying to clipboard', error);
    return false;
  }
}

// Settings that only MAX pages have a built-in value for (maxDefault() in v1/utils/tier-1-event-config.js).
const EVENT_SETTING_LABELS = {
  eventStartDateTime: 'Event start',
  rfProfileId: 'RainFocus profile ID',
  rfWidgetId: 'RainFocus widget ID',
  homepagePath: 'Homepage path',
  broadcastPath: 'Broadcast page path',
  sessionGuidePath: 'Session guide path',
};

export function getMissingSettings({ backendEventTitle, config }) {
  if (/\bmax\b/i.test(backendEventTitle || '')) return [];
  return Object.keys(EVENT_SETTING_LABELS)
    .filter((setting) => !config?.[setting])
    .map((setting) => EVENT_SETTING_LABELS[setting]);
}

export function isTrackIconEntryComplete(entry) {
  if (!entry) return true;
  return !entry.color || !!entry.icon;
}

// Extracts the slug from a pasted federal icon URL under the given namespace path segment;
// passes a plain slug (or anything not matching that namespace) through untouched.
function extractIconSlugFromUrl(value, pathSegment) {
  const trimmed = (value || '').trim();
  const match = trimmed.match(new RegExp(`/${pathSegment}/([^/]+)\\.svg(?:[?#].*)?$`, 'i'));
  return match ? match[1] : trimmed;
}

export function extractTrackIconSlug(value) {
  return extractIconSlugFromUrl(value, 'track-icons');
}

export function extractProductIconSlug(value) {
  return extractIconSlugFromUrl(value, 'assets/svgs');
}

// Returns the same `map` reference when nothing changed, so callers can skip a state update.
function pruneStaleKeys(map, validKeys) {
  if (!map) return { next: map, removed: [] };
  const validSet = new Set(validKeys);
  const removed = Object.keys(map).filter((key) => !validSet.has(key));
  if (removed.length === 0) return { next: map, removed: [] };
  const next = {};
  Object.keys(map).forEach((key) => {
    if (validSet.has(key)) next[key] = map[key];
  });
  return { next, removed };
}

// Drops authored trackIcons/overrideTrackIcons/products keys no longer in the live catalog;
// never adds new keys. Returns the same `config` reference (hasChanges: false) when nothing's stale.
export function syncIconConfigWithCatalog(config, { tracks = [], overrideTexts = [], products = [] } = {}) {
  const trackResult = pruneStaleKeys(config.trackIcons, tracks);
  const overrideResult = pruneStaleKeys(config.overrideTrackIcons?.byText, overrideTexts);
  const productResult = pruneStaleKeys(config.products, products);

  const removed = {
    trackIcons: trackResult.removed,
    overrideTrackIcons: overrideResult.removed,
    products: productResult.removed,
  };
  const hasChanges = removed.trackIcons.length > 0
    || removed.overrideTrackIcons.length > 0
    || removed.products.length > 0;

  if (!hasChanges) return { config, removed, hasChanges };

  return {
    config: {
      ...config,
      trackIcons: trackResult.next,
      overrideTrackIcons: { ...config.overrideTrackIcons, byText: overrideResult.next },
      products: productResult.next,
    },
    removed,
    hasChanges,
  };
}

export function getDisplayTitle(row) {
  return row?.config?.configName || row?.config?.eventTitle || row?.backendEventTitle || row?.eventId || '';
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isCompactObject(value) {
  return isPlainObject(value) && Object.values(value).every((v) => typeof v !== 'object' || v === null);
}

function stringifyCompact(value) {
  const entries = Object.entries(value);
  if (entries.length === 0) return '{}';
  const parts = entries.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  return `{ ${parts.join(', ')} }`;
}

export function stringifyConfig(value, indent = '') {
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    const childIndent = `${indent}  `;
    const items = value.map((item) => `${childIndent}${stringifyConfig(item, childIndent)}`);
    return `[\n${items.join(',\n')}\n${indent}]`;
  }
  if (isPlainObject(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) return '{}';
    const childIndent = `${indent}  `;
    const lines = entries.map(([key, val]) => {
      const serialized = isCompactObject(val) ? stringifyCompact(val) : stringifyConfig(val, childIndent);
      return `${childIndent}${JSON.stringify(key)}: ${serialized}`;
    });
    return `{\n${lines.join(',\n')}\n${indent}}`;
  }
  return JSON.stringify(value);
}

export function buildSessionAuthorEntry(session, sessionTimes, meta) {
  const match = (sessionTimes || []).find((st) => st.sessionId === session.sessionId);
  const entry = {
    sessionId: session.sessionId,
    sessionCode: session.sessionCode,
    rfCode: match?.externalSessionTimeId?.replace(/^rf-/, ''),
    rfSessionId: session.externalSessionId?.replace(/^rf-/, ''),
    enTitle: session.enTitle,
    track: getSessionPrimaryTrack(session) || '',
    url: session.url,
  };
  const additionalTracks = getSessionAdditionalTracks(session);
  if (additionalTracks.length) entry.additionalTracks = additionalTracks;
  const description = getSessionDescription(session);
  if (description) entry.description = description;
  if (getSessionIsLivestreamed(session)) entry.isLivestreamed = true;
  if (getSessionIsOnline(session)) entry.isOnline = true;
  if (meta?.mrStreamId) entry.mrStreamId = meta.mrStreamId;
  if (meta?.imageUrl) entry.imageUrl = meta.imageUrl;
  if (meta?.watchDestination) entry.watchDestination = meta.watchDestination;
  if (meta?.watchDestination === 'homepage' && meta?.homepageAnchorId) {
    entry.homepageAnchorId = meta.homepageAnchorId;
  }
  if (match) {
    entry.sessionTime = {
      startTimeMillis: match.startTimeMillis,
      endTimeMillis: match.endTimeMillis,
      timezone: match.timezone,
    };
  }
  return entry;
}

export const EVENT_AUTHORING_TIMEZONE = 'America/Los_Angeles';

function getTimezoneOffsetMinutes(timeZone, utcDate) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(utcDate).reduce((acc, p) => ({ ...acc, [p.type]: p.value }), {});
  const asUtc = Date.UTC(
    Number(parts.year), Number(parts.month) - 1, Number(parts.day),
    Number(parts.hour), Number(parts.minute), Number(parts.second),
  );
  return (asUtc - utcDate.getTime()) / 60000;
}

export function buildHomepageConfigURL(org, repo, configType, eventId, heading, entries, cta) {
  const payload = {
    eventId, configType, heading, generatedTime: new Date().toISOString(), entries,
  };
  if (cta) payload.cta = cta;
  const base64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  const url = new URL(`${DA_ORIGIN}/app/${org}/${repo}/${DA_APP_PATH}`);
  url.hash = `${HOMEPAGE_LINK_HASH_KEY}=${base64}`;
  return url.toString();
}

export function decodeHomepageConfigParam(raw) {
  const attempts = [
    () => atob(decodeURIComponent(raw)),
    () => atob(decodeURIComponent(decodeURIComponent(raw))),
    () => atob(raw),
  ];
  for (let i = 0; i < attempts.length; i += 1) {
    try {
      const obj = JSON.parse(attempts[i]());
      if (obj && obj.eventId && obj.configType) return obj;
    } catch {
      // empty
    }
  }
  return null;
}

export async function copyLinkToClipboard(url, text) {
  try {
    if (navigator.clipboard && navigator.clipboard.write && window.ClipboardItem) {
      const linkElement = document.createElement('a');
      linkElement.href = url;
      linkElement.textContent = text;
      const blob = new Blob([linkElement.outerHTML], { type: 'text/html' });
      await navigator.clipboard.write([new window.ClipboardItem({ [blob.type]: blob })]);
      return true;
    }
    return await copyTextToClipboard(`${text} (${url})`);
  } catch (error) {
    logError('tier-1-event-configurator,utils', 'Error copying link to clipboard', error);
    return false;
  }
}

export async function copyHomepageConfigLink(org, repo, row, homepageMeta, sessions, sessionTimes) {
  const sessionsById = new Map((sessions || []).map((s) => [s.sessionId, s]));
  const metaById = row.config[homepageMeta.metaField] || {};
  const entries = (row.config[homepageMeta.field] || [])
    .filter((id) => sessionsById.has(id))
    .map((id) => buildSessionAuthorEntry(sessionsById.get(id), sessionTimes, metaById[id]));
  const heading = homepageMeta.headingField
    ? (row.config[homepageMeta.headingField] || homepageMeta.label)
    : undefined;
  let cta;
  if (homepageMeta.ctaFields) {
    cta = {};
    Object.entries(homepageMeta.ctaFields).forEach(([state, field]) => {
      const value = row.config[field];
      if (value) cta[state] = value;
    });
  }
  const url = buildHomepageConfigURL(org, repo, row.configType, row.eventId, heading, entries, cta);
  const formattedDate = new Date().toLocaleString('en-US', {
    weekday: 'long', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
  const linkText = `${homepageMeta.linkPrefix}: ${getDisplayTitle(row)} – ${formattedDate}`;
  return copyLinkToClipboard(url, linkText);
}

export function zonedDateTimeToEpochMs(localDateTimeStr, timeZone = EVENT_AUTHORING_TIMEZONE) {
  if (!localDateTimeStr) return null;
  const [datePart, timePart] = localDateTimeStr.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = (timePart || '00:00').split(':').map(Number);
  const guessUtcMs = Date.UTC(year, month - 1, day, hour, minute);
  // The offset must be the one in effect at the target instant, not at the naive UTC guess:
  // on DST-change mornings those differ, which used to save the time an hour off.
  const firstPassMs = guessUtcMs - getTimezoneOffsetMinutes(timeZone, new Date(guessUtcMs)) * 60000;
  const offsetMinutes = getTimezoneOffsetMinutes(timeZone, new Date(firstPassMs));
  return guessUtcMs - offsetMinutes * 60000;
}

export function epochMsToZonedDateTimeLocal(epochMs, timeZone = EVENT_AUTHORING_TIMEZONE) {
  if (epochMs == null || Number.isNaN(epochMs)) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(epochMs)).reduce((acc, p) => ({ ...acc, [p.type]: p.value }), {});
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

// False for wall times that never happen in timeZone (the spring-forward gap, e.g. 02:30 on a
// DST start day), which zonedDateTimeToEpochMs would otherwise silently move to another time.
export function zonedDateTimeExists(localDateTimeStr, timeZone = EVENT_AUTHORING_TIMEZONE) {
  if (!localDateTimeStr) return false;
  const ms = zonedDateTimeToEpochMs(localDateTimeStr, timeZone);
  return epochMsToZonedDateTimeLocal(ms, timeZone) === localDateTimeStr.slice(0, 16);
}

export function formatUpdatedTime(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}
