import { getHomepagePath, getBroadcastPath } from './tier-1-event-config.js';
import { maxDefault } from './max-defaults.js';
import { MAX_EVENT_PAGES } from './constances.js';
import { getServerTimeParam, setServerTimeParam } from './server-time-param.js';

// `?servertime=<ms>` (legacy `?serverTime=` still works) simulates landing at a given instant; an
// origin, not a freeze — the clock keeps advancing. Works in every environment, including
// production — matching the timing framework's own `?timing=`/`?servertime=` params, which have
// never been environment-gated.
const SERVER_TIME_ORIGIN = (() => {
  try {
    const raw = getServerTimeParam();
    const ms = raw ? parseInt(raw, 10) : NaN;
    return Number.isFinite(ms) ? ms : null;
  } catch {
    return null;
  }
})();
const PAGE_LOAD_MS = Date.now();

export function getNowMs() {
  if (SERVER_TIME_ORIGIN == null) return Date.now();
  return SERVER_TIME_ORIGIN + (Date.now() - PAGE_LOAD_MS);
}

export function shouldAvoidStreamEnd() {
  return new URLSearchParams(window.location.search).get('avoidStreamEndFlag') === 'true';
}

const HOUR_MS = 3_600_000;

// Unlock = sessionEnd + DVR delay, falling back to the event start when there is no session end.
export function dvrAvailableAtMs(session, eventStartMs) {
  if (session?.dvrDelayHours == null) return null;
  const sessionEndMs = Date.parse(session.endTimeUtc) || null;
  const anchorMs = sessionEndMs ?? eventStartMs;
  if (!anchorMs) return null;
  return anchorMs + session.dvrDelayHours * HOUR_MS;
}

// Not read by sessions-guide's own filtering — kept as a shared utility for other blocks. Fails open.
export function isDvrPending(session, nowMs, eventStartMs) {
  // mrStreamId sessions go straight from live to DVR recording; dvrDelayHours never applies to them.
  if (session?.mrStreamId) return false;
  const availableAt = dvrAvailableAtMs(session, eventStartMs);
  return availableAt !== null && nowMs < availableAt;
}

// MR poll results for mrStreamId sessions, pure time-window for the rest. Computed fresh, never stored.
export function deriveSessionState(session, liveStreamActiveIds, nowMs) {
  // Never airing, so neither the clock nor an active MR stream applies.
  if (session.hasOnDemandFormat) return 'on-demand';

  const start = Date.parse(session.startTimeUtc);
  const end = Date.parse(session.endTimeUtc);

  if (session.mrStreamId) {
    // Inactive in the poll = on-demand regardless of time.
    if (!liveStreamActiveIds.has(session.mrStreamId)) {
      return nowMs < start ? 'upcoming' : 'on-demand';
    }
    return nowMs >= start ? 'live' : 'upcoming';
  }

  if (nowMs > end) return 'on-demand';
  if (nowMs >= start) return 'live';
  return 'upcoming';
}

// Only MR sessions past their start time and active in the MR API.
export function isInLiveNow(session, liveStreamActiveIds, nowMs) {
  if (!session.mrStreamId) return false;
  const start = Date.parse(session.startTimeUtc);
  return nowMs >= start && liveStreamActiveIds.has(session.mrStreamId);
}

// Every session on-demand, or the authored eventEndMs has passed (either is independently sufficient).
export function isPostEvent(sessionList, liveStreamActiveIds, nowMs, eventEndMs) {
  const pastEventEnd = eventEndMs ? nowMs >= eventEndMs : false;
  const allEnded = sessionList.length > 0 && sessionList.every(
    (s) => deriveSessionState(s, liveStreamActiveIds, nowMs) === 'on-demand',
  );
  return allEnded || pastEventEnd;
}

// Must match getWatchDestination()'s routing: isLivestreamed sessions are homepage content, not Broadcast.
export function isBroadcastEligible(session) {
  return !session.isLivestreamed && !!session.isOnline;
}

export function buildWatchUrl(path, sessionId, nowMs = getNowMs()) {
  if (!path) return '';
  const serverTime = getServerTimeParam();
  if (!sessionId && !serverTime) return path;

  const hashIndex = path.indexOf('#');
  const hash = hashIndex < 0 ? '' : path.slice(hashIndex);
  const href = hashIndex < 0 ? path : path.slice(0, hashIndex);
  const queryIndex = href.indexOf('?');
  const base = queryIndex < 0 ? href : href.slice(0, queryIndex);
  const params = new URLSearchParams(queryIndex < 0 ? '' : href.slice(queryIndex + 1));
  if (sessionId) params.set('watch', sessionId);
  if (serverTime) setServerTimeParam(params, String(nowMs));
  return `${base}?${params}${hash}`;
}

// Forwards a test `?servertime` to an absolute URL (e.g. an MPC player iframe, which only reads the
// lowercase spelling) as the simulated current time; returns `url` unchanged without one, or when
// it can't be parsed.
export function withServerTime(url, nowMs = getNowMs()) {
  if (!url || !getServerTimeParam()) return url;
  try {
    const target = new URL(url);
    setServerTimeParam(target.searchParams, String(nowMs));
    return target.href;
  } catch {
    return url;
  }
}

// Root-relative; '' when there's nowhere to go, e.g. the event's config has no path for it.
// `?watch=<id>` tells the Broadcast page which session to commit to; omitted when session.id is
// absent (pseudo-sessions).
export function getWatchDestination(session, sessionState, nowMs = getNowMs()) {
  if (sessionState === 'on-demand') return buildWatchUrl(session.sessionPageUrl, undefined, nowMs);
  if (sessionState !== 'live') return '';
  if (session.isLivestreamed) {
    const path = getHomepagePath() || maxDefault('homepagePath', MAX_EVENT_PAGES.homepage);
    return buildWatchUrl(path, undefined, nowMs);
  }
  if (session.isOnline) {
    const path = getBroadcastPath() || maxDefault('broadcastPath', MAX_EVENT_PAGES.broadcast);
    return buildWatchUrl(path, session.id, nowMs);
  }
  return '';
}
