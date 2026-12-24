import { signal, batch } from '../deps/htm-preact.js';
import BlockMediator from '../deps/block-mediator.min.js';
import { getMetadata, getEventServiceEnv, getEventConfig } from './utils.js';
import { fetchSessions } from '../services/sessions/sessions-api.js';
import { startPolling } from '../services/sessions/poller.js';
import { startSessionStateTicker } from '../services/sessions/session-state-ticker.js';
import {
  fetchAuthToken, fetchMyData, addSession, removeSession, toggleSessionInterest, isRetryableRfError,
  DEFAULT_RF_API_URL, STAGE_RF_API_URL, DEFAULT_RF_PROFILE_ID,
} from '../services/sessions/rainfocus.js';
import { createRfAttendee } from '../services/sessions/rf-attendee.js';
import { mountToast } from '../features/toast/toast.js';
import {
  reconcileSwanNotifications, notifySessionScheduled, notifySessionUnscheduled,
} from '../features/swan-notifications/swan-notifications.js';
import { getSwanMode } from '../features/swan-notifications/swan-config.js';
import { mountNotificationWidget } from '../features/swan-notifications/notification-widget.js';
import { logError, logInfo, logWarning } from './lana-log.js';

// The files that the imports above depend on, listed for the same reason as in libs.js: the session
// catalog can't be requested until all of them have loaded.
import './server-time-param.js';
import './session-speakers.js';
import './session-state.js';
import '../c2/blocks/sessions-guide/utils/url.js';
import '../features/icons/federal-icons.js';
import '../features/swan-notifications/gnav-wait.js';
import '../features/swan-notifications/notification-display.js';
import '../features/swan-notifications/notification-panel.js';
import '../features/swan-notifications/notification-store.js';
import '../features/swan-notifications/swan-notifications-feds.js';
import '../features/swan-notifications/swan-notifications-unc.js';
import '../features/swan-notifications/swan-payload.js';
import '../features/swan-notifications/unc-client.js';
import '../services/sessions/mobile-rider.js';

// Preact reads `.value` directly; non-Preact code uses `.subscribe()`/`.peek()`.
export const sessions = signal([]);
export const sessionsStatus = signal('idle'); // idle | loading | ready | error
export const liveStreamActiveIds = signal(new Set());
export const favorited = signal(new Set());
export const scheduled = signal(new Set());
export const auth = signal({ isLoggedIn: null, isRegistered: undefined, userFirstName: null });
export const rfAuthStatus = signal('loading'); // UI only: loading | ready | missing | error
export const pendingActions = signal(new Set());
// Re-render dependency only.
export const sessionStateVersion = signal(0);
// New object each call, even for the same id, so the signal always notifies.
export const sessionGuideRequest = signal(null);
// Reverse of sessionGuideRequest — a page asking to switch its own player.
export const watchSameSessionRequest = signal(null);

// Debug hook only; hostname check covers preview/draft hosts getEventServiceEnv() misreads as prod.
const { hostname } = window.location;
const isPreviewOrDevHost = hostname.includes('.hlx.') || hostname.includes('.aem.') || hostname.includes('local');
if (isPreviewOrDevHost || getEventServiceEnv()?.name !== 'prod') {
  window.__sessionStore = {
    sessions, sessionsStatus, liveStreamActiveIds, favorited, scheduled, auth, pendingActions,
    sessionStateVersion, sessionGuideRequest, watchSameSessionRequest, getEventApiConfig,
  };
}

let initialized = false;
let eventApiConfig = null;
let invalidConfigLogged = false;
let myDataAttempted = false;
let realAuthConfirmed = false;
let rfAuthToken = null;
let rfAuthTokenStarted = false;
let rfAuthTokenSettled = false;
// RF jwt responseCode when the exchange returned no token; null if it never answered.
let rfAuthResponseCode = null;
// Only a successful myData response is authoritative for notification cleanup.
let scheduleKnown = false;
// True once the real isRegistered has landed, so loadMyData()'s fallback can't overwrite it.
let realRegistrationKnown = false;
// Whether resolveRegistrationAndAuth() or the legacy jwt exchange owns auth this load.
let useEventsApiForAuth = false;
// Shared by concurrent favorites so one click creates at most one RF attendee.
let rfAttendeeRequest = null;
// Set only while provisioning runs, so other favorites can wait for its favorites reload.
let rfAttendeeInFlight = null;
// The page-load myData request, so provisioning's own reload always lands after it.
let pageLoadMyData = null;
// Held back until myData loads with it, so a retry can't toggle against unknown favorites.
let pendingRfAuthToken = null;
// Resolves once the page-load RF token lookup has a final answer, token or not.
let resolveRfAuthSettled;
const rfAuthSettled = new Promise((resolve) => { resolveRfAuthSettled = resolve; });
// Bounds the wait for that lookup; da-events' registration call has no timeout of its own.
export const RF_AUTH_SETTLE_WAIT_MS = 10000;
// Aborts a stalled myData: provisioning waits on the page-load request, and a late one could
// otherwise land after a retried favorite and overwrite it.
export const MY_DATA_TIMEOUT_MS = 10000;

function settleRfAuth() {
  rfAuthTokenSettled = true;
  resolveRfAuthSettled();
}

// The media-relay backend only has dev/stage/prod, so the finer-grained envs collapse.
export function deriveMrEnv() {
  const env = getEventServiceEnv()?.name || 'dev';
  if (env.startsWith('stage')) return 'stage';
  if (env === 'prod') return 'prod';
  return 'dev';
}

// Milo's page env, not event-service-env — see STAGE_RF_API_URL in rainfocus.js.
function defaultRfApiUrlForEnv() {
  const isProd = getEventConfig()?.miloConfig?.env?.name === 'prod';
  return isProd ? DEFAULT_RF_API_URL : STAGE_RF_API_URL;
}

// RF jwt code for "no identity linked yet": the user has no token, which isn't a failure.
const NO_IDENTITY_CODE = '104';

// Fallback only — see resolveRegistrationAndAuth() for the primary path.
async function exchangeRfAuthToken(clientId) {
  if (rfAuthTokenStarted) return;
  rfAuthTokenStarted = true;
  // A token provisioning installed meanwhile stays 'ready'; this late lookup can't improve on it.
  if (!rfAuthToken) rfAuthStatus.value = 'loading';
  try {
    const data = await fetchAuthToken(clientId, eventApiConfig.rfProfileId, eventApiConfig.apiUrl);
    const token = data?.rfAuthToken ?? data?.token ?? data?.jwt ?? data?.authToken ?? null;
    // A late answer (e.g. 104 sent before the record existed) must not clear a newer token.
    if (token) rfAuthToken = token;
    if (rfAuthToken) {
      rfAuthStatus.value = 'ready';
    } else {
      // RF 104 means no identity is linked yet, not a failed credential lookup.
      rfAuthResponseCode = data?.responseCode == null ? null : String(data.responseCode);
      const lookupFailed = data?.responseCode && !['0', NO_IDENTITY_CODE].includes(rfAuthResponseCode);
      rfAuthStatus.value = lookupFailed ? 'error' : 'missing';
      if (rfAuthResponseCode === NO_IDENTITY_CODE) {
        logInfo('session-store,rf-auth-token', 'jwt exchange returned no token for this user', { responseCode: rfAuthResponseCode });
      } else {
        // Includes 0 (success): without a token, RF may have renamed the field. Top-level key names only — never values, which can hold tokens or personal data.
        const keys = data && typeof data === 'object' ? Object.keys(data) : [];
        logWarning('session-store,rf-auth-token', 'jwt exchange returned no recognizable token field', { responseCode: rfAuthResponseCode, keys });
      }
    }
  } catch (err) {
    rfAuthStatus.value = rfAuthToken ? 'ready' : 'error';
    logError('session-store,rf-auth-token', 'jwt exchange failed', err);
  }
  settleRfAuth();
  maybeLoadMyData();
}

// isRegistered comes from resolveRegistrationAndAuth() or loadMyData(), not here.
function syncAuth() {
  const profile = BlockMediator.get('imsProfile');
  if (profile === undefined) return;
  realAuthConfirmed = true;
  auth.value = {
    ...auth.value,
    isLoggedIn: !!(profile && !profile.noProfile && profile.account_type !== 'guest'),
    userFirstName: profile?.first_name ?? null,
  };
  // Gated on real login: an anonymous visitor's bell would render empty. Idempotent, so
  // re-firing on later profile updates is harmless. unc mode uses gnav's own bell instead.
  if (auth.value.isLoggedIn && getSwanMode() === 'feds') mountNotificationWidget();

  if (useEventsApiForAuth) {
    // Auth is resolveRegistrationAndAuth()'s job; just let myData run if it's ready.
    maybeLoadMyData();
    return;
  }
  if (auth.value.isLoggedIn && profile.userId) {
    exchangeRfAuthToken(profile.userId);
  } else {
    // Not logged in (or no userId) is itself a final answer, not "still don't know."
    settleRfAuth();
    if (!rfAuthToken && !rfAuthTokenStarted) rfAuthStatus.value = 'missing';
    maybeLoadMyData();
  }
}

// Primary auth path: real isRegistered + RF token from da-events' registration-cache.js,
// replacing the jwt exchange above. Falls back to it if no token comes back either way.
async function resolveRegistrationAndAuth() {
  try {
    const { isRegistered, authToken } = await window.events.getRegistrationDetails();
    realRegistrationKnown = true;
    auth.value = { ...auth.value, isRegistered };
    if (authToken) {
      rfAuthToken = authToken;
      settleRfAuth();
      rfAuthStatus.value = 'ready';
      maybeLoadMyData();
      return;
    }
  } catch (err) {
    logError('session-store,registration-cache', 'window.events.getRegistrationDetails failed', err);
  }
  useEventsApiForAuth = false;
  syncAuth();
}

// RF's own objects, not bare ids: schedule keys on sessionTimeID, favorites on sessionID.
function mapToSessionIds(entries, idField, matchField) {
  const idByRf = new Map(sessions.value.map((s) => [s[matchField], s.id]));
  return (entries || []).map((entry) => idByRf.get(entry[idField])).filter(Boolean);
}

// isRegistered here is a weaker fallback than resolveRegistrationAndAuth()'s — see realRegistrationKnown.
// Resolves to the RF session IDs favorited on RainFocus itself (some may be missing from the local
// catalog), or null on failure. requireFavorites rejects a response that omitted sessionInterests.
async function loadMyData(token = rfAuthToken, { timeoutMs, requireFavorites = false } = {}) {
  try {
    const data = await fetchMyData(token, eventApiConfig.rfProfileId, eventApiConfig.apiUrl, { timeoutMs });
    if (requireFavorites && !data.favoritesKnown) {
      logWarning('session-store,my-data', 'myData response has no sessionInterests; favorite state unknown');
      return null;
    }
    batch(() => {
      scheduled.value = new Set(mapToSessionIds(data.scheduled, 'sessionTimeID', 'rfCode'));
      favorited.value = new Set(mapToSessionIds(data.favorited, 'sessionID', 'rfSessionId'));
      if (!realRegistrationKnown) {
        auth.value = { ...auth.value, isRegistered: !!(data.loggedInUser && Object.keys(data.loggedInUser).length > 0) };
      }
    });
    scheduleKnown = true;
    // Reconcile now rather than waiting for the next ticker interval.
    reconcileSwanNotifications(
      () => sessions.value, () => scheduled.value, () => scheduleKnown, { refreshSchedule: true },
    );
    return new Set(data.favorited.map((entry) => entry.sessionID));
  } catch (err) {
    logError('session-store,my-data', 'myData fetch failed', err);
    // A failed fetch is still a final answer — isRegistered must not stay undefined.
    if (!realRegistrationKnown) auth.value = { ...auth.value, isRegistered: null };
    return null;
  }
}

// Per-attendee, so skipped for a logged-out visitor. Runs once, whichever input resolves last.
function maybeLoadMyData() {
  if (myDataAttempted) return;
  if (sessionsStatus.value !== 'ready') return;
  if (!realAuthConfirmed || !auth.value.isLoggedIn) return;
  if (!rfAuthTokenSettled) return;
  myDataAttempted = true;
  if (!rfAuthToken) {
    // null, not undefined, so isAuthResolved() doesn't spin forever.
    const log = rfAuthResponseCode === NO_IDENTITY_CODE ? logInfo : logWarning;
    log('session-store,my-data', 'no RF auth token — skipping myData, falling back for registration status', { responseCode: rfAuthResponseCode });
    if (!realRegistrationKnown) auth.value = { ...auth.value, isRegistered: null };
    return;
  }
  pageLoadMyData = loadMyData(rfAuthToken, { timeoutMs: MY_DATA_TIMEOUT_MS });
}

// Status stays 'loading' until a retry succeeds or they run out (worst case ~37s with the 10s timeout).
export const SESSIONS_RETRY_DELAYS_MS = [2000, 5000];
// Offline: retry on 'online' (same attempt) or after this delay (next attempt), whichever is first.
export const SESSIONS_OFFLINE_RETRY_MS = 30000;

async function loadSessions(attempt = 0) {
  if (attempt === 0) sessionsStatus.value = 'loading';
  try {
    const fetched = await fetchSessions(eventApiConfig.eventId);
    // Batched so components reading both `sessions` and `sessionsStatus` re-render once.
    batch(() => {
      sessions.value = fetched;
      sessionsStatus.value = 'ready';
    });
    const mrSessions = sessions.value.filter((s) => s.mrStreamId);
    startPolling(mrSessions, eventApiConfig.mrEnv, (active) => { liveStreamActiveIds.value = active; });
    startSessionStateTicker(
      () => sessions.value,
      () => liveStreamActiveIds.value,
      () => { sessionStateVersion.value += 1; },
      {
        // onTick, not onChange — onChange misses SWAN's reminder-lead-time boundary.
        onTick: () => reconcileSwanNotifications(() => sessions.value, () => scheduled.value, () => scheduleKnown),
      },
    );
    maybeLoadMyData();
  } catch (err) {
    const context = `sessions fetch failed for event ${eventApiConfig.eventId} on ${getEventServiceEnv()?.name} (attempt ${attempt + 1})`;
    if (navigator.onLine === false && attempt < SESSIONS_RETRY_DELAYS_MS.length) {
      // Offline requests fail instantly; the short delays would use up every attempt in ~7s.
      logWarning('session-store,sessions', `${context}, offline; retrying when back online`, err);
      let fallbackTimer;
      let onOnline;
      const retry = (nextAttempt) => {
        window.removeEventListener('online', onOnline);
        clearTimeout(fallbackTimer);
        loadSessions(nextAttempt);
      };
      onOnline = () => retry(attempt);
      window.addEventListener('online', onOnline, { once: true });
      fallbackTimer = setTimeout(() => retry(attempt + 1), SESSIONS_OFFLINE_RETRY_MS);
      return;
    }
    if (attempt < SESSIONS_RETRY_DELAYS_MS.length) {
      logWarning('session-store,sessions', `${context}, retrying`, err);
      setTimeout(() => loadSessions(attempt + 1), SESSIONS_RETRY_DELAYS_MS[attempt]);
      return;
    }
    logError('session-store,sessions', context, err);
    sessionsStatus.value = 'error';
  }
}

// Lets any block open Session Guide straight to a detail view. No-ops if not mounted on the page.
export function openSessionGuideDetail(sessionId) {
  sessionGuideRequest.value = { sessionId };
}

// No-ops on pages with nothing subscribed (e.g. the homepage, which just closes the widget instead).
export function requestWatchSameSession(sessionId) {
  watchSameSessionRequest.value = { sessionId };
}

// Parses the Tier 1 Event Configurator's payload (MWPW-200311); null if absent/invalid.
function parseTierOneEventConfig() {
  const raw = getMetadata('tier-1-event-config');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (err) {
    // Once per page: the live-status poller asks for the config again on every poll.
    if (!invalidConfigLogged) logError('session-store,tier-1-event-config', 'invalid tier-1-event-config JSON', err);
    invalidConfigLogged = true;
    return null;
  }
}

function readEventApiConfig() {
  const tierOneConfig = parseTierOneEventConfig();
  if (!tierOneConfig) return null;
  return {
    apiUrl: tierOneConfig.rfApiUrl || defaultRfApiUrlForEnv(),
    // The config's own eventId is the source of truth; page metadata is only a fallback.
    eventId: tierOneConfig.eventId || getMetadata('event-id'),
    rfProfileId: tierOneConfig.rfProfileId || DEFAULT_RF_PROFILE_ID,
    registerUrl: tierOneConfig.registerUrl || '/register',
    eventStartMs: tierOneConfig.eventStartDateTime || null,
    eventEndMs: tierOneConfig.eventEndDateTime || null,
    autoCreateRfAttendee: tierOneConfig.autoCreateRfAttendee === true,
    mrEnv: deriveMrEnv(),
  };
}

// Reads the page's config on first use, so callers don't depend on initSessionState() having run.
// Must not write to signals: the Session Guide calls it inside a computed, where that throws.
export function getEventApiConfig() {
  if (!eventApiConfig) eventApiConfig = readEventApiConfig();
  return eventApiConfig;
}

// Idempotent; no-ops after the first success and when the metadata is absent.
export function initSessionState() {
  if (initialized) return;
  if (!getEventApiConfig()) {
    // eslint-disable-next-line no-console
    console.warn('[session-store] initialization skipped: tier-1-event-config metadata is missing or invalid');
    logWarning('session-store,init', 'initialization skipped: tier-1-event-config metadata is missing or invalid');
    return;
  }
  initialized = true;

  if (!eventApiConfig.eventId) {
    // eslint-disable-next-line no-console
    console.warn('[session-store] no event ID found; the session catalog request will not have a valid event key');
  }

  mountToast();
  useEventsApiForAuth = !!window.events?.getRegistrationDetails;
  syncAuth();
  BlockMediator.subscribe('imsProfile', syncAuth);
  loadSessions();
  if (useEventsApiForAuth) resolveRegistrationAndAuth();
}

function addToSet(sig, id) {
  sig.value = new Set(sig.value).add(id);
}

function removeFromSet(sig, id) {
  const next = new Set(sig.value);
  next.delete(id);
  sig.value = next;
}

export function setPending(id, isPending) {
  if (isPending) addToSet(pendingActions, id);
  else removeFromSet(pendingActions, id);
}

export function setFavorited(id, isFavorited) {
  if (isFavorited) addToSet(favorited, id);
  else removeFromSet(favorited, id);
}

// Post event: gives a signed-in user without an RF record a new or existing RF token, then reloads
// myData. Resolves to the RF session IDs RainFocus has favorited: favorites toggle, so callers must
// check the real state before retrying. Any failure clears the shared request so a later click can retry.
export function provisionRfAttendee() {
  if (!rfAttendeeRequest) {
    // Blocks a new page-load myData: two loads in flight would each replace `favorited` when they
    // land, and a late page-load one could undo the retried favorite.
    const myDataWasAttempted = myDataAttempted;
    myDataAttempted = true;
    rfAttendeeRequest = (async () => {
      // A click before the page-load lookup finished; that lookup may still return a token.
      let waitTimer;
      await Promise.race([
        rfAuthSettled,
        new Promise((resolve) => { waitTimer = setTimeout(resolve, RF_AUTH_SETTLE_WAIT_MS); }),
      ]);
      clearTimeout(waitTimer);
      const token = rfAuthToken
        || (pendingRfAuthToken ??= await createRfAttendee(BlockMediator.get('imsProfile')?.userId));
      await pageLoadMyData;
      const rfFavoritedIds = await loadMyData(token, { timeoutMs: MY_DATA_TIMEOUT_MS, requireFavorites: true });
      if (!rfFavoritedIds) throw new Error('myData reload after RF attendee creation failed');
      rfAuthToken = token;
      settleRfAuth();
      rfAuthStatus.value = 'ready';
      return rfFavoritedIds;
    })();
    rfAttendeeInFlight = rfAttendeeRequest;
    rfAttendeeRequest.then(() => { rfAttendeeInFlight = null; }, () => {
      rfAttendeeInFlight = null;
      rfAttendeeRequest = null;
      // Let the page-load myData run after all if provisioning blocked it.
      if (!myDataWasAttempted) {
        myDataAttempted = false;
        maybeLoadMyData();
      }
    });
  }
  return rfAttendeeRequest;
}

// Settles once any in-flight provisioning has reloaded favorites; undefined when none is running.
export function waitForRfAttendee() {
  return rfAttendeeInFlight?.then(() => {}, () => {});
}

export const RF_WRITE_RETRY_DELAY_MS = 1000;

// Only for calls that set an explicit state (addSession/removeSession), so a resend can't undo the
// first request: RF answers a repeated add with 15 and a repeated remove with 931, both success.
// toggleSessionInterest is a server-side toggle and must never go through this.
async function withRfWriteRetry(request) {
  try {
    return await request();
  } catch (err) {
    if (!isRetryableRfError(err)) throw err;
    await new Promise((resolve) => { setTimeout(resolve, RF_WRITE_RETRY_DELAY_MS); });
    return request();
  }
}

export async function toggleSchedule(session) {
  const isScheduled = scheduled.value.has(session.id);
  // Fixed before the first attempt so a retry re-sends the same intended state.
  const write = isScheduled ? removeSession : addSession;
  setPending(session.id, true);
  try {
    await withRfWriteRetry(
      () => write(session.rfCode, rfAuthToken, eventApiConfig.rfProfileId, eventApiConfig.apiUrl),
    );
  } catch (err) {
    setPending(session.id, false);
    throw err;
  }
  // Batched so components reading both `scheduled` and `pendingActions` re-render once.
  batch(() => {
    if (isScheduled) removeFromSet(scheduled, session.id);
    else addToSet(scheduled, session.id);
    setPending(session.id, false);
  });
  // Fire-and-forget — a SWAN failure must never roll back the RF mutation.
  if (isScheduled) notifySessionUnscheduled(session);
  else notifySessionScheduled(session);
}

export async function toggleFavorite(session) {
  const isFavorited = favorited.value.has(session.id);
  setPending(session.id, true);
  try {
    // Favoriting keys on rfSessionId, not rfCode — sessionTimeId is left empty.
    await toggleSessionInterest('', session.rfSessionId, rfAuthToken, eventApiConfig.rfProfileId, eventApiConfig.apiUrl);
  } catch (err) {
    setPending(session.id, false);
    throw err;
  }
  batch(() => {
    if (isFavorited) removeFromSet(favorited, session.id);
    else addToSet(favorited, session.id);
    setPending(session.id, false);
  });
}
