import { getSessionCatalogRequestOptions, readSavedCatalog, saveCatalog } from './session-catalog-request.js';
import {
  getEventServiceEnv, getEventConfig, normalizeMultilineText, htmlToPlainText,
} from '../../utils/utils.js';
import { ADOBE_PROD_HOST, sessionCatalogHost } from '../../utils/constances.js';
import { logWarning } from '../../utils/lana-log.js';
import { sortSessionSpeakers } from '../../utils/session-speakers.js';

// Catalog URLs always carry prod's host; on non-prod pages point them at the current origin instead.
export function sessionPageUrlForEnv(
  url,
  isProd = getEventConfig()?.miloConfig?.env?.name === 'prod',
  currentOrigin = window.location.origin,
) {
  if (!url || isProd) return url || '';
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== ADOBE_PROD_HOST) return url;
    return `${currentOrigin}${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return url;
  }
}

// TEMPORARY: every MAX26 row is still a draft, so enforcing this would hide the catalog.
export const ENFORCE_PUBLISHED_FILTER = false;

function coerceArray(value) {
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

// RainFocus expects the bare id; ESP namespaces its own with `rf-`.
function stripRfPrefix(id) {
  return id ? id.replace(/^rf-/, '') : '';
}

function normalizeSession(s) {
  // May be raw HTML or plain text with "\n" breaks; renderers sanitize the former and use
  // `white-space: pre-line` for the latter. `descriptionText` is the tag-free form for previews,
  // search, and calendar files.
  const description = normalizeMultilineText(s.description);
  let videoPosterUrl = null;
  if (typeof s.videoPosterUrl === 'string') {
    videoPosterUrl = s.videoPosterUrl.trim() || null;
  } else if (s.videoPosterUrl !== null && s.videoPosterUrl !== undefined) {
    logWarning('sessions-api', `non-string videoPosterUrl for session ${s.id}`);
  }
  return {
    id: s.id || '',
    // What an author searches RainFocus by; not to be confused with rfCode/rfSessionId.
    sessionCode: s.sessionCode || '',
    rfCode: s.rfCode || '',
    // Session-level id; favoriting keys on this, scheduling on rfCode.
    rfSessionId: s.rfSessionId || '',
    title: s.title || '',
    description,
    descriptionText: htmlToPlainText(description),
    startTimeUtc: s.startTimeUtc || '',
    endTimeUtc: s.endTimeUtc || '',
    duration: s.duration || 0,
    primaryTrack: s.primaryTrack || '',
    // The `Track` topic-tag attribute, distinct from `primaryTrack` and `additionalTracks`.
    tracks: coerceArray(s.tracks),
    type: s.type || '',
    technicalLevel: s.technicalLevel || '',
    contentCategory: coerceArray(s.contentCategory),
    audience: coerceArray(s.audience),
    industry: coerceArray(s.industry),
    aiFocus: coerceArray(s.aiFocus),
    closedCaptions: s.closedCaptions || '',
    ipodOrGdprCopy: s.ipodOrGdprCopy || '',
    additionalTracks: coerceArray(s.additionalTracks),
    trackOverride: s.trackOverride || '',
    speakers: s.speakers || [],
    products: s.products || [],
    productAttributeId: s.productAttributeId || '',
    resources: s.resources || [],
    inPerson: Boolean(s.inPerson),
    isLivestreamed: Boolean(s.isLivestreamed),
    isOnline: Boolean(s.isOnline),
    hasOnDemandFormat: Boolean(s.hasOnDemandFormat),
    dvrDelayHours: s.dvrDelayHours ?? null,
    playlistAssignment: coerceArray(s.playlistAssignment),
    playlistOnSessionPage: coerceArray(s.playlistOnSessionPage),
    // One field per video source, named for its player — alternatives, not a fallback chain.
    // mrStreamId is the live stream id (polled for on-air status); mrDvrVideoId is the recording.
    mrStreamId: s.mrStreamId ?? null,
    mpcId: s.mpcId || '',
    youTubeId: s.youTubeId || '',
    mrDvrVideoId: s.mrDvrVideoId || '',
    mrSkinId: s.mrSkinId || '',
    videoDuration: s.videoDuration || '',
    sessionPageUrl: sessionPageUrlForEnv(s.sessionPageUrl),
    isKeynote: Boolean(s.isKeynote),
    videoPosterUrl,
    thumbnailUrl: s.thumbnailUrl ?? null,
    customAttributeValues: s.customAttributeValues || {},
    customAttributeLabels: s.customAttributeLabels || {},
    ...(s.legalDisclaimer ? { legalDisclaimer: s.legalDisclaimer } : {}),
  };
}

export function normalizeSessions(rawSessions) {
  return rawSessions.map((s) => normalizeSession(s));
}

// MAX26 name first, MAX25 fallback. Exported so the configurator shares one copy.
export const PRIMARY_TRACK_ATTRIBUTE_NAMES = ['Primary Event Site Track', 'Primary Track for Agenda (Digital Agenda)'];

// Folded because the catalog is inconsistent (`In-Person` / `In person` / slug forms).
const NON_ALPHANUMERIC = /[^a-z0-9]/g;
const foldFormatValue = (value) => String(value ?? '').toLowerCase().replace(NON_ALPHANUMERIC, '');

const FORMAT_ONLINE = foldFormatValue('Online');
const FORMAT_IN_PERSON = foldFormatValue('In person');
const FORMAT_ON_DEMAND_POST_EVENT = foldFormatValue('On demand, post event');

function hasFormatValue(formatValues, foldedMarker) {
  return (formatValues || []).some((value) => foldFormatValue(value) === foldedMarker);
}

// Unconditional: this value alone bars Live, Upcoming, Previously aired and Recommended.
export function hasOnDemandFormat(formatValues) {
  return hasFormatValue(formatValues, FORMAT_ON_DEMAND_POST_EVENT);
}

// Free text, so blank/whitespace/non-numeric all mean no delay (null), not 0.
export function parseDvrDelayHours(rawValue) {
  const trimmed = String(rawValue ?? '').trim();
  if (!trimmed) return null;
  const hours = Number(trimmed);
  return Number.isFinite(hours) && hours >= 0 ? hours : null;
}

// RainFocus attribute names arrive with inconsistent casing across sessions (e.g. both
// "Primary Event Site Track" and "Primary event site track"), so match by name case-insensitively.
function findCustomAttribute(session, names) {
  const candidates = (Array.isArray(names) ? names : [names]).map((n) => (n || '').toLowerCase());
  return (session?.customAttributes || []).find((a) => candidates.includes((a?.name || '').toLowerCase()));
}

// Shared by both configurators so neither imports the other's UI code.
export function getSessionPrimaryTrack(session) {
  const attr = findCustomAttribute(session, PRIMARY_TRACK_ATTRIBUTE_NAMES);
  return attr?.values?.[0]?.label ?? attr?.values?.[0]?.value ?? null;
}

export function extractDistinctPrimaryTracks(sessions) {
  const tracks = new Set();
  (sessions || []).forEach((session) => {
    const value = getSessionPrimaryTrack(session);
    if (value) tracks.add(value);
  });
  return [...tracks].sort();
}

export function getSessionIsLivestreamed(session) {
  return extractCustomAttributeValues(session, 'Livestreamed Content').includes('Live');
}

export function getSessionIsOnline(session) {
  return hasFormatValue(extractCustomAttributeValues(session, 'Format'), FORMAT_ONLINE);
}

// Raw session-catalog shape stores the authored copy under the en-US localization, not a
// top-level field.
export function getSessionDescription(session) {
  return session?.localizations?.['en-US']?.description || '';
}

const ADDITIONAL_TRACK_ATTRIBUTE_NAME = 'Additional Event Site Tracks';

// All values, not just the first — the runtime treats these as real tracks.
export function getSessionAdditionalTracks(session) {
  const attr = findCustomAttribute(session, ADDITIONAL_TRACK_ATTRIBUTE_NAME);
  return (attr?.values || []).map((v) => v?.label ?? v?.value).filter(Boolean);
}

// Primary + additional: either kind can end up on a badge.
export function extractDistinctAllTracks(sessions) {
  const tracks = new Set();
  (sessions || []).forEach((session) => {
    const primary = getSessionPrimaryTrack(session);
    if (primary) tracks.add(primary);
    getSessionAdditionalTracks(session).forEach((value) => tracks.add(value));
  });
  return [...tracks].sort();
}

const OVERRIDE_ATTRIBUTE_NAME = 'Override Primary Event Site Track';

// Free text, so every distinct value an author typed becomes its own swimlane.
export function getSessionOverrideText(session) {
  const attr = findCustomAttribute(session, OVERRIDE_ATTRIBUTE_NAME);
  return attr?.values?.[0]?.label ?? attr?.values?.[0]?.value ?? null;
}

export function extractDistinctOverrideTexts(sessions) {
  const texts = new Set();
  (sessions || []).forEach((session) => {
    const value = getSessionOverrideText(session);
    if (value) texts.add(value);
  });
  return [...texts].sort();
}

const PRODUCT_ATTRIBUTE_NAME = 'Product';

// Multi-select, unlike track/override — returns every value.
export function getSessionProducts(session) {
  const attr = findCustomAttribute(session, PRODUCT_ATTRIBUTE_NAME);
  return (attr?.values || []).map((v) => v?.label ?? v?.value).filter(Boolean);
}

// Identifies the product filter category; `Illustrator` is an Audience value too.
export function getProductAttributeId(session) {
  const attr = findCustomAttribute(session, PRODUCT_ATTRIBUTE_NAME);
  return attr?.attributeId || '';
}

export function extractDistinctProducts(sessions) {
  const products = new Set();
  (sessions || []).forEach((session) => {
    getSessionProducts(session).forEach((value) => products.add(value));
  });
  return [...products].sort();
}

// Mirrors ESP's own /session-facets filtering, without the extra round-trip.
export function deriveFacetableAttributes(sessions) {
  const attributeMap = new Map(); // attributeId -> { attributeId, label, values: Map<valueId, {...}> }
  (sessions || []).forEach((session) => {
    (session.customAttributes || []).forEach((attr) => {
      if (attr.enabled === false) return;
      if (!['single-select', 'multi-select'].includes(attr.inputType)) return;
      if (!attributeMap.has(attr.attributeId)) {
        attributeMap.set(attr.attributeId, { attributeId: attr.attributeId, label: attr.label, values: new Map() });
      }
      const group = attributeMap.get(attr.attributeId);
      (attr.values || []).forEach((v) => {
        if (!v.valueId) return; // free-text values aren't indexable
        if (!group.values.has(v.valueId)) {
          group.values.set(v.valueId, {
            valueId: v.valueId, label: v.label, ordinal: v.ordinal, count: 0,
          });
        }
        group.values.get(v.valueId).count += 1;
      });
    });
  });
  return [...attributeMap.values()].map((group) => ({
    attributeId: group.attributeId,
    label: group.label,
    values: [...group.values.values()].sort((a, b) => a.ordinal - b.ordinal),
  }));
}

// `name` may be an array of candidates, tried in order, for attributes ESP renamed across events.
function extractCustomAttributeValues(session, name) {
  const attr = findCustomAttribute(session, name);
  return (attr?.values || []).map((v) => v?.label ?? v?.value).filter(Boolean);
}

// Exported so callers can run this on a raw (non-normalized) session object directly.
export function extractCustomAttributeValue(session, name) {
  return extractCustomAttributeValues(session, name)[0] || '';
}

// Returns the machine-readable slug (`v.value`) instead of the human-readable label.
export function extractCustomAttributeSlugs(session, name) {
  const attr = findCustomAttribute(session, name);
  return (attr?.values || []).map((v) => v?.value).filter(Boolean);
}

// attributeId-keyed, so newly authored filter categories resolve with no per-field mapping.
// `values` is RF's own slug (the filter identity); `labels` is the human display string.
function buildCustomAttributeMaps(session) {
  const values = {};
  const labels = {};
  (session.customAttributes || []).forEach((attr) => {
    if (attr.enabled === false) return;
    if (!['single-select', 'multi-select'].includes(attr.inputType)) return;
    values[attr.attributeId] = (attr.values || []).map((v) => v?.value ?? v?.label).filter(Boolean);
    labels[attr.attributeId] = (attr.values || []).map((v) => v?.label ?? v?.value).filter(Boolean);
  });
  return { values, labels };
}

// Missing field is treated as visible (fail open).
export function isSessionPublished(session) {
  return session.published !== false;
}

// Only Online (+/- In person) or In person + On demand are valid; other combos are mis-authored
// and the session is dropped from the catalog. Returns the drop reason, or null if valid.
export function invalidFormatReason({ inPerson, isOnline, hasOnDemandFormat }) {
  if (isOnline && hasOnDemandFormat) return 'online and on-demand, post event together';
  if (hasOnDemandFormat && !inPerson) return 'on-demand, post event without in-person';
  if (!isOnline && !hasOnDemandFormat) return inPerson ? 'in-person only' : 'no digital way to watch';
  return null;
}

// Takes a raw ESL session — reads customAttributes.
export function isMissingFormat(session) {
  return extractCustomAttributeValues(session, 'Format').length === 0;
}

const DROP_LOG_LIMIT = 10;

// sessionCode is what an author can search RainFocus by; the id alone is not enough.
function describeRawSession(session) {
  const code = session.sessionCode || '(no code)';
  const title = session.localizations?.['en-US']?.title || session.enTitle || '(untitled)';
  return `${code} "${title}" [${session.sessionId}]`;
}

// Dropped sessions appear in no view, so this is traceable: lana always gets the count, below prod each row is consoled with its reason too.
export function reportDroppedSessions(
  dropped,
  isProd = getEventConfig()?.miloConfig?.env?.name === 'prod',
) {
  if (dropped.length === 0) return;
  const listed = dropped.slice(0, DROP_LOG_LIMIT)
    .map(([session, reason]) => `${describeRawSession(session)} — ${reason}`)
    .join('; ');
  const rest = dropped.length - DROP_LOG_LIMIT;
  logWarning('sessions-api', `dropped ${dropped.length} session(s): ${listed}${rest > 0 ? `; +${rest} more` : ''}`);

  if (isProd) return;
  // eslint-disable-next-line no-console
  console.warn(`[sessions-api] ${dropped.length} session(s) hidden from every view:`, dropped.map(
    ([session, reason]) => ({
      reason,
      sessionCode: session.sessionCode || '',
      title: session.localizations?.['en-US']?.title || session.enTitle || '',
      sessionId: session.sessionId,
    }),
  ));
}

// Joins the catalog's flat relational arrays into the shape normalizeSessions() expects.
export function mapEslPayloadToRawSessions(payload) {
  const speakersById = new Map((payload.speakers || []).map((sp) => [sp.speakerId, sp]));
  const timesBySessionId = new Map();
  (payload.sessionTimes || []).forEach((t) => {
    if (!timesBySessionId.has(t.sessionId)) timesBySessionId.set(t.sessionId, []);
    timesBySessionId.get(t.sessionId).push(t);
  });

  // Every drop reason is computed here, together, so there's one place to see every way a
  // session can be hidden from the catalog.
  const candidates = [];
  const dropped = [];
  (payload.sessions || []).forEach((session) => {
    if (ENFORCE_PUBLISHED_FILTER && !isSessionPublished(session)) return;
    if (isMissingFormat(session)) {
      dropped.push([session, 'no Format value']);
      return;
    }
    const formatValues = extractCustomAttributeValues(session, 'Format');
    const formatFlags = {
      inPerson: hasFormatValue(formatValues, FORMAT_IN_PERSON),
      isOnline: hasFormatValue(formatValues, FORMAT_ONLINE),
      hasOnDemandFormat: hasOnDemandFormat(formatValues),
    };
    const reason = invalidFormatReason(formatFlags);
    if (reason) {
      dropped.push([session, reason]);
      return;
    }
    candidates.push({ session, formatFlags });
  });

  const mapped = candidates.map(({ session, formatFlags }) => {
    // Real rows can have no sessionTime yet; time.js is guarded for the '' that follows.
    const times = (timesBySessionId.get(session.sessionId) || [])
      .slice()
      .sort((a, b) => (a.startTimeMillis ?? 0) - (b.startTimeMillis ?? 0));
    const [firstTime] = times;

    // Sorted as refs: only they carry speakerType and ordinal, not the speaker details.
    const speakers = sortSessionSpeakers(session.speakers || [], describeRawSession(session))
      .map((ref) => speakersById.get(ref.speakerId))
      .filter(Boolean)
      .map((sp) => ({
        name: `${sp.firstName || ''} ${sp.lastName || ''}`.trim(),
        title: sp.localizations?.['en-US']?.title || '',
        photo: sp.photo?.imageUrl ?? null,
      }));

    const isLivestreamed = getSessionIsLivestreamed(session);
    const type = extractCustomAttributeValue(session, ['Type', 'Session Type']);
    const thumbnail = (session.images || []).find((img) => img.imageKind === 'session-card-image');
    const { values: customAttributeValues, labels: customAttributeLabels } = buildCustomAttributeMaps(session);

    return {
      id: session.sessionId,
      sessionCode: session.sessionCode || '',
      // Per-time-slot id, used for scheduling. Favoriting uses rfSessionId.
      rfCode: stripRfPrefix(firstTime?.externalSessionTimeId),
      rfSessionId: stripRfPrefix(session.externalSessionId),
      title: session.localizations?.['en-US']?.title || session.enTitle || '',
      description: session.localizations?.['en-US']?.description || '',
      startTimeUtc: firstTime ? new Date(firstTime.startTimeMillis).toISOString() : '',
      endTimeUtc: firstTime ? new Date(firstTime.endTimeMillis).toISOString() : '',
      duration: session.sessionLengthInMinutes || 0,
      primaryTrack: extractCustomAttributeValue(session, PRIMARY_TRACK_ATTRIBUTE_NAMES),
      trackOverride: extractCustomAttributeValue(session, 'Override Primary Event Site Track'),
      additionalTracks: extractCustomAttributeValues(session, 'Additional Event Site Tracks'),
      tracks: extractCustomAttributeValues(session, 'Track'),
      contentCategory: extractCustomAttributeValues(session, ['Category', 'Programming Category']),
      type,
      technicalLevel: extractCustomAttributeValue(session, 'Technical Level'),
      audience: extractCustomAttributeValues(session, 'Audience'),
      industry: extractCustomAttributeValues(session, 'Industry'),
      // Both casings tried since names match exactly; the real attribute is 'AI Focus'.
      aiFocus: extractCustomAttributeValues(session, ['AI Focus', 'AI focus']),
      closedCaptions: extractCustomAttributeValue(session, 'Closed Caption Information'),
      ipodOrGdprCopy: extractCustomAttributeValue(session, ['IPOD or GDPR Copy', 'IPOD/GDPR Copy']),
      speakers,
      products: extractCustomAttributeValues(session, 'Product'),
      productAttributeId: getProductAttributeId(session),
      dvrDelayHours: parseDvrDelayHours(extractCustomAttributeValue(session, 'DVR Timing (in hours)')),
      mpcId: extractCustomAttributeValue(session, 'MPC ID'),
      youTubeId: extractCustomAttributeValue(session, 'YouTube ID'),
      mrStreamId: extractCustomAttributeValue(session, 'Mobilerider Video ID (Livestream)'),
      mrDvrVideoId: extractCustomAttributeValue(session, 'Mobilerider Video ID (DVR)'),
      mrSkinId: extractCustomAttributeValue(session, ['SkinID', 'Skin ID']),
      videoDuration: extractCustomAttributeValue(session, 'Video Duration'),
      playlistAssignment: extractCustomAttributeSlugs(session, 'Playlist assignment/name'),
      playlistOnSessionPage: extractCustomAttributeSlugs(session, 'Playlist on session page'),
      ...formatFlags,
      isLivestreamed,
      sessionPageUrl: session.url || '',
      isKeynote: type === 'Keynote',
      videoPosterUrl: session.videoPosterUrl ?? null,
      thumbnailUrl: thumbnail?.imageUrl ?? null,
      legalDisclaimer: extractCustomAttributeValue(session, ['Legal Disclaimer', 'LegalDisclaimer']) || undefined,
      customAttributeValues,
      customAttributeLabels,
    };
  });

  reportDroppedSessions(dropped);
  return mapped;
}

// Response must start within 10s (a stall); the ~250 KB body then gets 20s (slow 3G takes ~13s).
export const SESSION_CATALOG_TIMEOUT_MS = 10000;
export const SESSION_CATALOG_DOWNLOAD_TIMEOUT_MS = 20000;

// Failures log warnings; session-store retries and logs the final error.
async function fetchEslSessions(eventId, { useSavedCopy = false } = {}) {
  const url = `${sessionCatalogHost(getEventServiceEnv().name)}/v1/events/${eventId}/session-catalog`;
  const saved = useSavedCopy ? await readSavedCatalog(url) : null;
  if (saved) {
    logWarning('sessions-api', `session catalog unavailable, using the saved copy for event ${eventId}`);
    return mapEslPayloadToRawSessions(saved);
  }

  const options = await getSessionCatalogRequestOptions();
  // Not AbortSignal.timeout(): it's Safari 16+ and throws on older browsers.
  const controller = new AbortController();
  let timeoutMessage = null;
  const startTimer = (ms, what) => setTimeout(() => {
    timeoutMessage = `session catalog ${what} timed out after ${ms / 1000}s for event ${eventId}`;
    controller.abort();
  }, ms);
  const timedOut = () => {
    logWarning('sessions-api', timeoutMessage);
    const error = new Error(timeoutMessage);
    error.name = 'TimeoutError';
    return error;
  };
  let timer = startTimer(SESSION_CATALOG_TIMEOUT_MS, 'request (no response)');
  try {
    let res;
    try {
      res = await fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
      if (timeoutMessage) throw timedOut();
      logWarning('sessions-api', `network error fetching session catalog for event ${eventId}`, err);
      throw err;
    }
    clearTimeout(timer);
    timer = startTimer(SESSION_CATALOG_DOWNLOAD_TIMEOUT_MS, 'download');
    if (!res.ok) {
      logWarning('sessions-api', `session catalog fetch failed for event ${eventId}`, res);
      throw new Error(`ESL sessions fetch failed for event ${eventId}: ${res.status}`);
    }
    saveCatalog(url, res);
    let payload;
    try {
      payload = await res.json();
    } catch (err) {
      if (timeoutMessage) throw timedOut();
      throw err;
    }
    return mapEslPayloadToRawSessions(payload);
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchSessions(eventId, options) {
  const rawSessions = await fetchEslSessions(eventId, options);
  return normalizeSessions(rawSessions);
}
