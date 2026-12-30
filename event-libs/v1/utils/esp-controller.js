import { LIBS } from './utils.js';
import { getRsvpPayload } from './data-utils.js';
import { ENV_MAP, hasSessionCatalogCdn, sessionCatalogHost } from './constances.js';
import { getEventConfig, getEventServiceEnv, waitForImsInstance } from './utils.js';
import {
  logError, logWarning, logCritical, logInfo, logDebug,
} from './lana-log.js';

export const getCaasTags = (() => {
  let cache;
  let promise;

  return () => {
    if (cache) {
      return cache;
    }

    if (!promise) {
      promise = fetch('https://www.adobe.com/chimera-api/tags')
        .then((resp) => {
          if (resp.ok) {
            return resp.json();
          }

          throw new Error('Failed to load tags');
        })
        .then((data) => {
          cache = data;
          return data;
        })
        .catch((err) => {
          logError('esp-controller,get-caas-tags', 'Failed to load products map JSON', err);
          throw err;
        });
    }

    return promise;
  };
})();

// Override for callers with no window.adobeIMS at all (e.g. the standalone
// tier-1-event-configurator DA app, which has no Milo/IMS bootstrap) — set
// once a token is available from whatever auth flow that caller has, and
// every constructRequestOptions() call picks it up automatically.
let espAuthTokenOverride = null;

export function setEspAuthToken(token) {
  espAuthTokenOverride = token;
}

export async function constructRequestOptions(method, body = null, waitForIMS = true, skipAuth = false, rsvpToken = null) {
  const { miloConfig } = getEventConfig();
  const miloLibs = miloConfig?.miloLibs || LIBS;

  let getUuid;
  try {
    const [{ default: importedGetUuid }] = await Promise.all([import(`${miloLibs}/utils/getUuid.js`), waitForIMS ? waitForImsInstance().catch(() => {}) : Promise.resolve()]);
    getUuid = importedGetUuid;
  } catch (error) {
    // Fallback for test environment or when import fails
    getUuid = (timestamp) => `test-uuid-${timestamp}-${Math.random().toString(36).substr(2, 9)}`;
  }

  const headers = new Headers();
  // skipAuth suppresses the caller's IMS identity entirely — used only by
  // validateRsvpToken's load-time check, which authenticates solely via the
  // rsvp-token header and runs before there's necessarily any IMS session to read.
  // The override takes precedence over window.adobeIMS for callers with no IMS
  // bootstrap at all (e.g. the standalone tier-1-event-configurator DA app).
  const authToken = skipAuth ? null : (espAuthTokenOverride || window.adobeIMS?.getAccessToken()?.token);

  if (authToken) headers.append('Authorization', `Bearer ${authToken}`);
  // The rsvp-token never travels in the URL path or query string, to keep it out of access logs.
  if (rsvpToken) headers.append('x-adobe-esp-rsvp-token', rsvpToken);
  headers.append('x-api-key', 'acom_event_service');
  headers.append('x-request-id', await getUuid(new Date().getTime()));
  headers.append('content-type', 'application/json');

  const options = {
    method,
    headers,
  };

  if (body) options.body = body;

  return options;
}

async function parseFailureBody(response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function getEvent(eventId) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET');

  try {
    const response = await fetch(`${serviceApiEndpoints.esl}/v1/events/${eventId}`, options);
    const data = await response.json();

    if (!response.ok) {
      if (response.status === 404) {
        logWarning('esp-controller,get-event', `Event ${eventId} not found on "${eventServiceEnv.name}" ESP env. Verify the event exists in this environment or switch using ?espenv=<env>.`);
      }
      logError('esp-controller,get-event', `Failed to get details for event ${eventId}`, response);
      return { ok: response.ok, status: response.status, error: data };
    }

    return { ok: true, data };
  } catch (error) {
    logError('esp-controller,get-event', `Failed to get details for event ${eventId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

// Singular event lookup directly on ESP (not ESL, unlike getEvent() above) —
// confirmed public. Skips Authorization (skipAuth=true): a wrong-env
// override token gets rejected outright rather than ignored.
export async function getEspEvent(eventId) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET', null, false, true);

  try {
    const response = await fetch(`${serviceApiEndpoints.esp}/v1/events/${eventId}`, options);
    const data = await response.json();

    if (!response.ok) {
      logError('esp-controller,get-esp-event', `Failed to get ESP event ${eventId}`, response);
      return { ok: false, status: response.status, error: data };
    }

    return { ok: true, data };
  } catch (error) {
    logError('esp-controller,get-esp-event', `Failed to get ESP event ${eventId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

// Single-page ESP events list call (page-size/next-page-token/from-date,
// epoch ms). Unlike getEspEvent(), this route requires a valid IMS Bearer
// token. Skips the window.adobeIMS wait (waitForIMS=false) for callers
// feeding their own token via setEspAuthToken() instead.
export async function listEvents({ pageSize, nextPageToken, fromDate } = {}) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET', null, false);

  const params = new URLSearchParams();
  if (pageSize) params.set('page-size', pageSize);
  if (nextPageToken) params.set('next-page-token', nextPageToken);
  if (fromDate) params.set('from-date', fromDate);
  const query = params.toString();

  try {
    // GET /v1/events lives on the ESP base URL, not ESL — getEvent's .esl
    // call above is a different endpoint and an easy precedent to copy by
    // mistake here.
    const response = await fetch(`${serviceApiEndpoints.esp}/v1/events${query ? `?${query}` : ''}`, options);
    const data = await response.json();

    if (!response.ok) {
      logError('esp-controller,list-events', 'Failed to list events', response);
      return { ok: false, status: response.status, error: data };
    }

    return { ok: true, data: { events: data.events || [], nextPageToken: data.nextPageToken || null } };
  } catch (error) {
    logError('esp-controller,list-events', 'Failed to list events', error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

const LIST_ALL_EVENTS_MAX_PAGES = 100;
const LIST_ALL_EVENTS_CACHE_TTL_MS = 5 * 60 * 1000;

let listAllEventsCache = null; // { fromDate, envName, expiresAt, promise }

// Walks every page of GET /v1/events into one array for client-side
// search/filter. Cached briefly; a failed fetch is never cached. No
// from-date floor for now — walks full history (bounded by MAX_PAGES);
// consider a default lookback if that proves too slow in practice.
export async function listAllEvents({ fromDate } = {}) {
  const now = Date.now();
  // Keyed on env too — callers (e.g. EventPicker) can switch getEventServiceEnv()'s
  // override mid-session, and a cache hit here must not serve one tier's
  // results for another.
  const envName = getEventServiceEnv().name;

  if (
    listAllEventsCache
    && listAllEventsCache.fromDate === fromDate
    && listAllEventsCache.envName === envName
    && listAllEventsCache.expiresAt > now
  ) {
    return listAllEventsCache.promise;
  }

  const promise = (async () => {
    const events = [];
    let nextPageToken;
    let pageCount = 0;

    while (pageCount < LIST_ALL_EVENTS_MAX_PAGES) {
      // eslint-disable-next-line no-await-in-loop
      const page = await listEvents({ nextPageToken, fromDate });
      if (!page.ok) {
        listAllEventsCache = null;
        return page;
      }

      events.push(...page.data.events);
      nextPageToken = page.data.nextPageToken;
      pageCount += 1;
      if (!nextPageToken) break;
    }

    return { ok: true, data: events };
  })();

  listAllEventsCache = { fromDate, envName, expiresAt: now + LIST_ALL_EVENTS_CACHE_TTL_MS, promise };
  return promise;
}

// The CDN needs no headers, and without them the browser skips the CORS preflight. Environments with
// no CDN use the origin, which requires the API key.
// `no-cache` checks for a newer catalog on every page load; an unchanged one isn't downloaded again.
// The response has no caching rule, so browsers could otherwise reuse an old one for a day or more.
// `useSavedCopy` accepts the browser's own copy at any age, for when the service can't be reached.
export async function getSessionCatalogRequestOptions({ useSavedCopy = false } = {}) {
  const options = hasSessionCatalogCdn(getEventServiceEnv().name)
    ? { method: 'GET' }
    : await constructRequestOptions('GET', null, false, true);
  return { ...options, cache: useSavedCopy ? 'force-cache' : 'no-cache' };
}

// Raw session-catalog fetch (public, CDN-fronted). Returns sessions and
// sessionTimes separately. Prefer sessions-api.js's fetchSessions() for mapped data.
export async function getEventSessionCatalog(eventId) {
  const eventServiceEnv = getEventServiceEnv();
  const options = await getSessionCatalogRequestOptions();

  try {
    const response = await fetch(`${sessionCatalogHost(eventServiceEnv.name)}/v1/events/${eventId}/session-catalog`, options);
    const data = await response.json();

    if (!response.ok) {
      logError('esp-controller,get-session-catalog', `Failed to get session catalog for event ${eventId}`, response);
      return { ok: false, status: response.status, error: data };
    }

    return { ok: true, data: { sessions: data.sessions || [], sessionTimes: data.sessionTimes || [] } };
  } catch (error) {
    logError('esp-controller,get-session-catalog', `Failed to get session catalog for event ${eventId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export async function getEventAttendee(eventId) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET');

  try {
    const response = await fetch(`${serviceApiEndpoints.esl}/v1/events/${eventId}/attendees/me`, options);

    if (!response.ok) {
      if (response.status === 404) {
        logDebug('esp-controller,get-event-attendee', `No attendee record yet for event ${eventId}`);
      } else {
        logError('esp-controller,get-event-attendee', `Failed to get attendee for event ${eventId}`, response);
      }
      let textResp;
      try {
        textResp = await response.text();
      } catch (e) {
        logError('esp-controller,get-event-attendee', 'Failed to parse response text', e);
      }

      return {
        ok: response.ok,
        status: response.status,
        error: textResp || response.status,
      };
    }

    return { ok: true, data: await response.json() };
  } catch (error) {
    logError('esp-controller,get-event-attendee', `Failed to get attendee for event ${eventId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export async function getAttendee(eventId) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET');

  try {
    const response = await fetch(`${serviceApiEndpoints.esl}/v1/attendees/me`, options);

    if (!response.ok) {
      if (response.status === 404) {
        logDebug('esp-controller,get-attendee', `No attendee record yet for event ${eventId}`);
      } else {
        logError('esp-controller,get-attendee', `Failed to get attendee details for event ${eventId}`, response);
      }
      let textResp;
      try {
        textResp = await response.text();
      } catch (e) {
        logError('esp-controller,get-attendee', `Failed to parse response text for event ${eventId}`, e);
      }

      return {
        ok: response.ok,
        status: response.status,
        error: textResp || response.status,
      };
    }

    return { ok: true, data: await response.json() };
  } catch (error) {
    logError('esp-controller,get-attendee', `Failed to get attendee for event ${eventId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

// Field names only — never values — so they're safe to log and send to analytics.
const SAFE_FIELD_NAME = /^[\w.[\]-]{1,64}$/;

export function getRsvpErrorDetails(error) {
  const code = typeof error?.code === 'string' ? error.code : undefined;
  const fieldErrors = Array.isArray(error?.fieldErrors)
    ? error.fieldErrors.filter((fe) => typeof fe?.field === 'string' && SAFE_FIELD_NAME.test(fe.field))
    : [];
  return { code, fieldErrors };
}

/**
 * Atomic RSVP submission: exactly ONE write request carrying the complete flat payload
 * (base profile + event + custom fields). ESP/ESL validate and write everything together,
 * so a rejected registration never mutates the attendee profile.
 *
 * Cluster Gateway requires a valid IMS credential on every request regardless of the
 * rsvp-token header, so this always forwards whatever IMS token exists (guest or a real
 * signed-in session). Which identity actually gets registered is the backend's call: the
 * rsvp-token header takes precedence over any IMS identity. A successful token registration
 * consumes the token server-side.
 *
 * @param {string} eventId
 * @param {Object} payload - Flat attendee payload. `payload.attendeeId` is used as the path
 *   identifier when present; otherwise `me`, which the backend resolves from the credentials.
 * @param {string|null} [rsvpToken]
 * @returns {Promise<{ok: boolean, status?: number|string, data?: Object, error?: any,
 *   code?: string, fieldErrors?: Array<{field: string, code: string, message: string}>}>}
 */
export async function submitRsvp(eventId, payload, rsvpToken = null) {
  if (!eventId || !payload) return false;

  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const attendeeKey = payload.attendeeId ? encodeURIComponent(payload.attendeeId) : 'me';
  const options = await constructRequestOptions('POST', JSON.stringify(payload), true, false, rsvpToken);

  try {
    const response = await fetch(`${serviceApiEndpoints.esl}/v1/events/${encodeURIComponent(eventId)}/attendees/${attendeeKey}`, options);

    if (!response.ok) {
      const error = await parseFailureBody(response);
      const { code, fieldErrors } = getRsvpErrorDetails(error);
      const fields = fieldErrors.map((fe) => fe.field).join(',');
      const summary = `POST /v1/events/{eventId}/attendees/{attendeeId} eventId=${eventId} status=${response.status} code=${code ?? 'none'}${fields ? ` fields=${fields}` : ''}`;
      // Validation failures are user input errors, not service failures.
      if (code === 'RsvpValidationError') logWarning('esp-controller,submit-rsvp', summary);
      else logCritical('esp-controller,submit-rsvp', summary);
      return {
        ok: false, status: response.status, error, code, fieldErrors,
      };
    }

    return { ok: true, status: response.status, data: await response.json() };
  } catch (error) {
    logCritical('esp-controller,submit-rsvp', `POST /v1/events/{eventId}/attendees/{attendeeId} eventId=${eventId} network failure`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export async function deleteAttendeeFromEvent(eventId, attendeeId = null) {
  if (!eventId) return false;

  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('DELETE');

  try {
    let response;
    if (attendeeId) {
      response = await fetch(`${serviceApiEndpoints.esl}/v1/events/${eventId}/attendees/${attendeeId}`, options);
    } else {
      response = await fetch(`${serviceApiEndpoints.esl}/v1/events/${eventId}/attendees/me`, options);
    }

    if (!response.ok) {
      logCritical('esp-controller,delete-attendee', `Failed to delete attendee ${attendeeId ?? 'me'} for event ${eventId}`, response);
      let textResp;
      try {
        textResp = await response.text();
      } catch (e) {
        logCritical('esp-controller,delete-attendee', `Failed to parse response text for attendee ${attendeeId ?? 'me'} on event ${eventId}`, e);
      }

      return {
        ok: response.ok,
        status: response.status,
        error: textResp || response.status,
      };
    }

    if (response.status === 204) return { ok: true, data: { status: 204, attendeeDeleted: true } };
    return { ok: true, data: await response.json() };
  } catch (error) {
    logCritical('esp-controller,delete-attendee', `Failed to delete attendee ${attendeeId ?? 'me'} for event ${eventId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export async function getCampaign(eventId, campaignId) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET');

  try {
    const response = await fetch(
      `${serviceApiEndpoints.esp}/v1/events/${eventId}/campaigns/${campaignId}`,
      options,
    );
    const data = await response.json();

    if (!response.ok) {
      logError('esp-controller,get-campaign', `Failed to get campaign ${campaignId} for event ${eventId}`, response);
      return { ok: false, status: response.status, error: data };
    }

    return { ok: true, data };
  } catch (error) {
    logError('esp-controller,get-campaign', `Failed to get campaign ${campaignId} for event ${eventId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

// Validate-on-load for a guest rsvp token — authenticated solely by the
// x-adobe-esp-rsvp-token header. This call never consumes the token; actual
// registration (and consumption) happens via the normal attendee endpoints
// (submitRsvp above), with the token threaded through as auth instead of a
// separate submission endpoint.
const RSVP_TOKEN_INVALID_STATUSES = [401, 404, 409, 410];

export async function validateRsvpToken(eventId, token) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET', null, false, true, token);

  try {
    const response = await fetch(`${serviceApiEndpoints.esp}/v1/events/${eventId}/rsvpTokenRegistrations`, options);
    const data = await response.json();

    if (!response.ok) {
      if (RSVP_TOKEN_INVALID_STATUSES.includes(response.status)) {
        logInfo('esp-controller,validate-rsvp-token', `RSVP token not usable for event ${eventId}`, response);
      } else {
        logCritical('esp-controller,validate-rsvp-token', `Failed to validate RSVP token for event ${eventId}`, response);
      }
      return { ok: false, status: response.status, error: data };
    }

    return { ok: true, data };
  } catch (error) {
    logCritical('esp-controller,validate-rsvp-token', `Failed to validate RSVP token for event ${eventId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export async function getSessions(eventId) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const allSessions = [];
  let pageToken = null;

  try {
    const options = await constructRequestOptions('GET');
    const base = `${serviceApiEndpoints.esl}/v1/sessions?eventId=${eventId}`;
    do {
      const url = pageToken ? `${base}&pageToken=${pageToken}` : base;
      const response = await fetch(url, options);
      const data = await response.json();

      if (!response.ok) {
        logError('esp-controller,get-sessions', `Failed to get sessions for event ${eventId}`, response);
        return { ok: false, status: response.status, error: data };
      }

      allSessions.push(...(data.sessions || []));
      pageToken = data.nextPageToken || null;
    } while (pageToken);

    return { ok: true, data: allSessions };
  } catch (error) {
    logError('esp-controller,get-sessions', `Failed to get sessions for event ${eventId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export async function getSessionTimes(sessionId) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET');

  try {
    const response = await fetch(`${serviceApiEndpoints.esl}/v1/session-times?sessionId=${sessionId}`, options);
    const data = await response.json();

    if (!response.ok) {
      logError('esp-controller,get-session-times', `Failed to get session times for session ${sessionId}`, response);
      return { ok: false, status: response.status, error: data };
    }

    return { ok: true, data: data.sessionTimes || [] };
  } catch (error) {
    logError('esp-controller,get-session-times', `Failed to get session times for session ${sessionId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export async function getSessionSpeakers(sessionId) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET');

  try {
    const response = await fetch(`${serviceApiEndpoints.esl}/v1/sessions/${sessionId}/speakers`, options);
    const data = await response.json();

    if (!response.ok) {
      logError('esp-controller,get-session-speakers', `Failed to get speakers for session ${sessionId}`, response);
      return { ok: false, status: response.status, error: data };
    }

    return { ok: true, data: data.speakers || [] };
  } catch (error) {
    logError('esp-controller,get-session-speakers', `Failed to get speakers for session ${sessionId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export async function getAllSeriesSpeakers(seriesId) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET');

  try {
    const response = await fetch(`${serviceApiEndpoints.esl}/v1/series/${seriesId}/speakers`, options);
    const data = await response.json();

    if (!response.ok) {
      logError('esp-controller,get-series-speakers', `Failed to get speakers for series ${seriesId}`, response);
      return { ok: false, status: response.status, error: data };
    }

    return { ok: true, data: data.speakers || [] };
  } catch (error) {
    logError('esp-controller,get-series-speakers', `Failed to get speakers for series ${seriesId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export async function getVenueLocation(venueId, locationId) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET');

  try {
    const response = await fetch(`${serviceApiEndpoints.esl}/v1/venues/${venueId}/locations/${locationId}`, options);
    const data = await response.json();

    if (!response.ok) {
      logError('esp-controller,get-venue-location', `Failed to get location ${locationId} for venue ${venueId}`, response);
      return { ok: false, status: response.status, error: data };
    }

    return { ok: true, data };
  } catch (error) {
    logError('esp-controller,get-venue-location', `Failed to get location ${locationId} for venue ${venueId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export async function getMyEventSessions(eventId) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET');

  try {
    const response = await fetch(`${serviceApiEndpoints.esl}/v1/attendees/me/events/${eventId}/sessions`, options);
    const data = await response.json();

    if (!response.ok) {
      logError('esp-controller,get-my-event-sessions', `Failed to get my sessions for event ${eventId}`, response);
      return { ok: false, status: response.status, error: data };
    }

    return { ok: true, data };
  } catch (error) {
    logError('esp-controller,get-my-event-sessions', `Failed to get my sessions for event ${eventId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export async function getSessionTimeAttendee(sessionTimeId) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET');

  try {
    const response = await fetch(`${serviceApiEndpoints.esl}/v1/session-times/${sessionTimeId}/attendees/me`, options);
    const data = await response.json();

    if (!response.ok) {
      logError('esp-controller,get-session-time-attendee', `Failed to get attendee for session time ${sessionTimeId}`, response);
      return { ok: false, status: response.status, error: data };
    }

    return { ok: true, data };
  } catch (error) {
    logError('esp-controller,get-session-time-attendee', `Failed to get attendee for session time ${sessionTimeId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

function isSessionDryrun() {
  return new URLSearchParams(window.location.search).get('sessionDryrun') !== null;
}

// NOTE: exact path for session-time registration needs backend confirmation before production use
export async function registerForSessionTime(sessionTimeId, attendeeId, registrationData) {
  if (isSessionDryrun()) return { ok: true, data: {} };

  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const raw = JSON.stringify({ attendeeId, ...registrationData });
  const options = await constructRequestOptions('POST', raw);

  try {
    const response = await fetch(`${serviceApiEndpoints.esl}/v1/session-times/${sessionTimeId}/attendees/${attendeeId}`, options);
    const data = await response.json();

    if (!response.ok) {
      logCritical('esp-controller,register-session-time', `Failed to register for session time ${sessionTimeId}`, response);
      return { ok: false, status: response.status, error: data };
    }

    return { ok: true, data };
  } catch (error) {
    logCritical('esp-controller,register-session-time', `Failed to register for session time ${sessionTimeId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export async function unregisterFromSessionTime(sessionTimeId) {
  if (isSessionDryrun()) return { ok: true };

  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('DELETE');

  try {
    const response = await fetch(
      `${serviceApiEndpoints.esl}/v1/session-times/${sessionTimeId}/attendees/me`,
      options,
    );

    if (!response.ok) {
      logCritical('esp-controller,unregister-session-time', `Failed to unregister from session time ${sessionTimeId}`, response);
      return { ok: false, status: response.status };
    }

    if (response.status === 204) return { ok: true };
    return { ok: true, data: await response.json() };
  } catch (error) {
    logCritical('esp-controller,unregister-session-time', `Failed to unregister from session time ${sessionTimeId}`, error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export function isWaitlistingEnabled(eventObj) {
  const { allowWaitlisting } = eventObj?.data || {};
  return allowWaitlisting === true || allowWaitlisting === 'true';
}

/**
 * ESP's fullness rule: ESP sets `isFull` only lazily (on a rejected registration write), and its
 * read-only /validate path never sets it, so a count at the limit is full as well.
 * @param {object} eventData - event data from getEvent
 * @returns {boolean}
 */
export function isEventAtCapacity(eventData) {
  const { isFull, attendeeCount, attendeeLimit } = eventData || {};
  if (isFull) return true;
  if (attendeeLimit == null || attendeeLimit === '') return false;
  return +(attendeeCount ?? 0) >= +attendeeLimit;
}

// compound helper functions
export async function registerForEvent(eventId, attendeeData, rsvpToken = null) {
  try {
    const eventObj = await getEvent(eventId);

    if (!eventObj.ok) return { ok: false, error: 'Failed to get event' };

    let registrationStatus = 'registered';

    if (eventObj.data.isFull
      || (isWaitlistingEnabled(eventObj) && isEventAtCapacity(eventObj.data))) {
      registrationStatus = 'waitlisted';
    }

    if (attendeeData.campaignId && registrationStatus !== 'waitlisted') {
      const campaign = await getCampaign(eventId, attendeeData.campaignId);
      if (campaign.ok && campaign.data.attendeeLimit != null) {
        const { attendeeLimit, attendeeCount, waitlistAttendeeCount } = campaign.data;
        if (attendeeLimit === attendeeCount
          || (attendeeLimit > attendeeCount && waitlistAttendeeCount > 0)) {
          registrationStatus = 'waitlisted';
        }
      }
    }

    return await submitRsvp(eventId, getRsvpPayload(attendeeData, registrationStatus), rsvpToken);
  } catch (error) {
    logCritical('esp-controller,register-for-event', `Unexpected error submitting RSVP for event ${eventId} (campaignId=${attendeeData?.campaignId ?? 'none'})`, error);
    return { ok: false, status: 'Unexpected Error', error: error.message };
  }
}

export async function indexPathToSchedule(scheduleId, pagePath) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const body = JSON.stringify({ pagePath });
  const options = await constructRequestOptions('POST', body);

  try {
    const response = await fetch(`${serviceApiEndpoints.esp}/v1/page-schedules/${scheduleId}/page-paths`, options);

    if (!response.ok) {
      logError('esp-controller,index-path-to-schedule', 'Failed to index path to schedule', response);
      return { ok: false, status: response.status, error: response.status };
    }

    return { ok: true, data: await response.json() };
  } catch (error) {
    logError('esp-controller,index-path-to-schedule', 'Failed to index path to schedule', error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}

export async function getSchedulePagePaths(scheduleId) {
  const eventServiceEnv = getEventServiceEnv();
  const { serviceApiEndpoints } = ENV_MAP[eventServiceEnv.name];
  const options = await constructRequestOptions('GET');

  try {
    const response = await fetch(`${serviceApiEndpoints.esp}/v1/page-schedules/${scheduleId}/page-paths`, options);

    if (!response.ok) {
      logError('esp-controller,get-schedule-page-paths', 'Failed to get schedule page paths', response);
      return { ok: false, status: response.status, error: response.status };
    }

    return { ok: true, data: await response.json() };
  } catch (error) {
    logError('esp-controller,get-schedule-page-paths', 'Failed to get schedule page paths', error);
    return { ok: false, status: 'Network Error', error: error.message };
  }
}
