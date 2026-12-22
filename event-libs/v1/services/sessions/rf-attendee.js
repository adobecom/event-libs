import { getEventConfig, getMetadata } from '../../utils/utils.js';
import { logError, logWarning } from '../../utils/lana-log.js';

// VEAL creates the RainFocus record server-side, so neither attendee/create nor its credentials
// are exposed to the browser. Same hosts as da-events' rf-auth-seq-generic call.
const PROD_EVENTS_API_ORIGIN = 'https://www.adobe.com';
const STAGE_EVENTS_API_ORIGIN = 'https://www.stage.adobe.com';
const CREATE_ATTENDEE_PATH = '/events/api/rf-create-attendee-seq-generic';
// VEAL makes up to three RF calls (jwt, attendee/create, jwt); a stall must not leave buttons disabled.
export const CREATE_ATTENDEE_TIMEOUT_MS = 15000;

// `status` is the VEAL HTTP status, or undefined when the request never got a response.
export class RfAttendeeError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'RfAttendeeError';
    this.status = status;
  }
}

function eventsApiOrigin() {
  return getEventConfig()?.miloConfig?.env?.name === 'prod' ? PROD_EVENTS_API_ORIGIN : STAGE_EVENTS_API_ORIGIN;
}

// Post event only: VEAL refuses (403) while the event is live or creation isn't enabled.
// Resolves to the new or existing RF auth token for the IMS token's owner.
export async function createRfAttendee(userId) {
  const eventCode = getMetadata('event-code');
  const imsToken = window.adobeIMS?.getAccessToken()?.token;
  if (!eventCode || !userId || !imsToken) {
    logError('rf-attendee', 'cannot create RF attendee: missing event-code metadata, IMS user id or IMS token');
    throw new RfAttendeeError('Missing RF attendee request input');
  }

  const url = `${eventsApiOrigin()}${CREATE_ATTENDEE_PATH}/${encodeURIComponent(eventCode)}?user_id=${encodeURIComponent(userId)}`;
  // Not AbortSignal.timeout(): it's Safari 16+ and throws on older browsers.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CREATE_ATTENDEE_TIMEOUT_MS);
  try {
    let resp;
    try {
      resp = await fetch(url, {
        method: 'POST', headers: { Authorization: `Bearer ${imsToken}` }, signal: controller.signal,
      });
    } catch (err) {
      logError('rf-attendee', 'network error or timeout creating RF attendee', err);
      throw new RfAttendeeError('RF attendee request failed');
    }
    // Status only: the URL carries the IMS user id.
    if (!resp.ok) {
      logWarning('rf-attendee', `RF attendee request failed with status ${resp.status}`);
      throw new RfAttendeeError(`RF attendee request failed with status ${resp.status}`, resp.status);
    }

    const data = await resp.json().catch(() => null);
    if (!data?.authToken) {
      logError('rf-attendee', 'RF attendee response has no auth token');
      throw new RfAttendeeError('RF attendee response has no auth token', resp.status);
    }
    return data.authToken;
  } finally {
    clearTimeout(timer);
  }
}
