import { logError, logWarning } from '../../utils/lana-log.js';

// RainFocus schedule/favorites API. Endpoint, profile id and widget id come from
// tier-1-event-config. The endpoint serves every event, so it has a default; the ids below belong
// to MAX and only MAX pages may fall back to them (maxDefault).

// Same-origin Adobe.com proxy over RainFocus's API, avoiding CORS and the IP allowlist.
export const DEFAULT_RF_API_URL = 'https://www.adobe.com/max-api/';

// Separate RainFocus host; tokens aren't portable between the two. Covers local dev too.
export const STAGE_RF_API_URL = 'https://www.stage.adobe.com/max-api/';

// Not secrets: RainFocus restricts by IP allowlist.
export const RF_PROFILE_IDS = {
  max25: 'MAX25ggj84gt2s0u73vzzzSESSIONHUB',
  max26: 'MAX26sss1mIiY19qLgszzzSESSIONHUB',
};

// Current/upcoming event — update when the next MAX supersedes it.
export const DEFAULT_RF_PROFILE_ID = RF_PROFILE_IDS.max26;

export const RF_WIDGET_ID = 'iot1q1elrXqtAcu5vRDqoZLpoMeHWDfe';

// "Attendee is not scheduled or waitlisted for this session".
const RF_NOT_SCHEDULED = '931';

const ENDPOINTS = {
  AUTH: 'jwt',
  MY_DATA: 'myData',
  GET_SCHEDULE: 'mySchedule',
  GET_FAVORITES: 'myInterests',
  TOGGLE_FAVORITES: 'toggleSessionInterest',
  ADD_TO_SCHEDULE: 'addSession',
  REMOVE_FROM_SCHEDULE: 'removeSession',
  ADD_AND_REMOVE_FROM_SCHEDULE: 'dropSwapSession',
  ATTENDEE: 'attendeeAccess',
};

function buildUrl(rfApiUrl, endpoint, params) {
  const base = rfApiUrl || DEFAULT_RF_API_URL;
  // Trailing slash so the endpoint appends rather than replaces the last segment.
  const url = new URL(endpoint, base.endsWith('/') ? base : `${base}/`);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
  });
  return url.toString();
}

// timeoutMs aborts a stalled request, including its body download.
async function rawFetch(rfApiUrl, endpoint, params, { timeoutMs } = {}) {
  if (!params.rfApiProfileId) throw new Error(`${endpoint} not requested: the event has no RainFocus profile ID`);
  const url = buildUrl(rfApiUrl, endpoint, params);
  // Not AbortSignal.timeout(): it's Safari 16+ and throws on older browsers.
  const controller = timeoutMs ? new AbortController() : null;
  const timer = controller && setTimeout(() => controller.abort(), timeoutMs);
  try {
    let resp;
    try {
      resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
    } catch (err) {
      logError('rainfocus', `network error calling ${endpoint}`, err);
      if (err && typeof err === 'object') err.isNetworkError = true;
      throw err;
    }
    // Status only: the request URL carries the RF auth token.
    if (!resp.ok) {
      logWarning('rainfocus', `${endpoint} request failed with status ${resp.status}`);
      throw Object.assign(new Error(`RainFocus API request failed with status ${resp.status}`), { status: resp.status });
    }
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

// Distinguishes RF's not-registered rejection from other write failures.
export class RfAccessError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RfAccessError';
  }
}

export class RfAuthRequiredError extends Error {
  constructor(message = 'RainFocus authentication required') {
    super(message);
    this.name = 'RfAuthRequiredError';
  }
}

// Only write calls carry a responseCode (0/15 = success); reads never do.
function handleWriteResponse(data) {
  const responseCode = data?.responseCode;
  switch (responseCode) {
    case '0': // success
    case '15': // this exact item is already in schedule — not a failure
      return data;
    case '13': // schedule conflict
      throw Object.assign(new Error('RainFocus schedule conflict'), { responseCode });
    case '27': // insufficient access to schedule this session — not registered
      throw Object.assign(
        new RfAccessError(data?.responseMessage || 'Insufficient access to schedule this session'),
        { responseCode },
      );
    default:
      throw Object.assign(new Error(`RainFocus API error, responseCode: ${responseCode}`), { responseCode });
  }
}

// Only failures that never got an RF answer: network errors and 5xx. Any responseCode means RF
// decided, and auth/registration/conflict rejections would just repeat.
export function isRetryableRfError(err) {
  if (!err || err instanceof RfAccessError || err instanceof RfAuthRequiredError) return false;
  if (err.responseCode !== undefined) return false;
  if (err.status !== undefined) return err.status >= 500;
  return err.isNetworkError === true;
}

export async function fetchAuthToken(clientId, rfApiProfileId, rfApiUrl) {
  return rawFetch(rfApiUrl, ENDPOINTS.AUTH, { rfApiProfileId, clientId });
}

// Schedule + favorites in one request. A populated loggedInUser is the registration signal.
// favoritesKnown is false when RF omitted sessionInterests, so an empty list isn't proof of none.
export async function fetchMyData(rfAuthToken, rfApiProfileId, rfApiUrl, { timeoutMs, rfWidgetId } = {}) {
  const data = await rawFetch(rfApiUrl, ENDPOINTS.MY_DATA, {
    rfApiProfileId, rfAuthToken, rfWidgetId,
  }, { timeoutMs });
  return {
    scheduled: data?.mySchedule ?? [],
    favorited: data?.sessionInterests ?? [],
    favoritesKnown: Array.isArray(data?.sessionInterests),
    loggedInUser: data?.loggedInUser ?? null,
  };
}

// Standalone equivalents of fetchMyData's two pieces.
export async function fetchScheduled(rfAuthToken, rfApiProfileId, rfApiUrl) {
  const data = await rawFetch(rfApiUrl, ENDPOINTS.GET_SCHEDULE, { rfApiProfileId, rfAuthToken });
  return data?.mySchedule ?? [];
}

export async function fetchFavorited(rfAuthToken, rfApiProfileId, rfApiUrl) {
  const data = await rawFetch(rfApiUrl, ENDPOINTS.GET_FAVORITES, { rfApiProfileId, rfAuthToken });
  return data?.myInterests ?? [];
}

export async function addSession(sessionTimeId, rfAuthToken, rfApiProfileId, rfApiUrl) {
  const data = await rawFetch(rfApiUrl, ENDPOINTS.ADD_TO_SCHEDULE, {
    // Required, or RF defaults to in-person-only and rejects with responseCode 27.
    rfApiProfileId, rfAuthToken, sessionTimeId, virtual: true,
  });
  return handleWriteResponse(data);
}

export async function removeSession(sessionTimeId, rfAuthToken, rfApiProfileId, rfApiUrl) {
  const data = await rawFetch(rfApiUrl, ENDPOINTS.REMOVE_FROM_SCHEDULE, {
    rfApiProfileId, rfAuthToken, sessionTimeId,
  });
  // Already off the schedule, e.g. a retry after the first response was lost: the remove is done.
  if (data?.responseCode === RF_NOT_SCHEDULED) return data;
  return handleWriteResponse(data);
}

// Atomic drop-and-add. dropSessionItems is semicolon-separated RF sessionTimeIds.
export async function dropAndSwapSession(sessionTimeId, dropSessionItems, rfAuthToken, rfApiProfileId, rfApiUrl) {
  const data = await rawFetch(rfApiUrl, ENDPOINTS.ADD_AND_REMOVE_FROM_SCHEDULE, {
    rfApiProfileId, rfAuthToken, sessionTimeId, dropSessionItems,
  });
  return handleWriteResponse(data);
}

export async function toggleSessionInterest(sessionTimeId, sessionId, rfAuthToken, rfApiProfileId, rfApiUrl, { rfWidgetId } = {}) {
  const data = await rawFetch(rfApiUrl, ENDPOINTS.TOGGLE_FAVORITES, {
    rfApiProfileId, rfAuthToken, sessionTimeId, sessionId, rfWidgetId,
  });
  if (!rfAuthToken && data?.responseCode === '103') {
    throw Object.assign(new RfAuthRequiredError(data.responseMessage), { responseCode: data.responseCode });
  }
  return handleWriteResponse(data);
}

export async function fetchAttendeeAccess(sessionTimeId, rfAuthToken, rfApiProfileId, rfApiUrl) {
  return rawFetch(rfApiUrl, ENDPOINTS.ATTENDEE, { rfApiProfileId, rfAuthToken, sessionTimeId });
}
