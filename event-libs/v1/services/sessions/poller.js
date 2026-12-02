import { fetchLiveStatus } from './mobile-rider.js';
import { getEventApiConfig, deriveMrEnv } from '../../utils/session-store.js';
import { getNowMs } from '../../utils/session-state.js';
import { logDebug, logError, logInfo } from '../../utils/lana-log.js';

const DEFAULT_POLL_INTERVAL_MS = 30_000;
export const MAX_BACKOFF_MS = 5 * 60_000;
// Caps a misconfigured Retry-After so it can't stop live-status updates for hours.
export const MAX_RETRY_AFTER_MS = 15 * 60_000;
// Backoff delays are shortened by up to 20% so tabs that failed together don't retry together.
const BACKOFF_JITTER = 0.2;
// setTimeout fires immediately for delays above 2^31 - 1 ms (~24.8 days).
const MAX_TIMER_MS = 2 ** 31 - 1;

const groups = new Map();
const listeners = new Set();
// Last successful poll result + which ids it covered, so a listener that subscribes AFTER the
// immediate poll already returned can be replayed the answer instead of waiting a full interval.
let lastResult = null;
let lastQueriedIds = [];
// Shared by every group: they all call the same Mobile Rider endpoint from the same browser.
// retryAfterUntil keeps an explicit Retry-After wait even if another request succeeds meanwhile.
const failures = {
  streak: 0, status: null, backoffUntil: 0, retryAfterUntil: 0,
};
let outsideWindowLogged = false;
// Streams already published as inactive at the event end.
const endedIds = new Set();

function group(intervalMs) {
  let g = groups.get(intervalMs);
  if (!g) {
    g = {
      intervalMs,
      refCounts: new Map(),
      running: false,
      timerId: null,
      inFlight: false,
      refetchNeeded: false,
      immediatePending: false,
    };
    groups.set(intervalMs, g);
  }
  return g;
}

// 403, 429, 5xx, and network errors (a blocked response without CORS headers also surfaces
// as a network error); any other failure keeps the normal interval.
function shouldBackOff(error) {
  const { status } = error || {};
  if (typeof status !== 'number') return error instanceof TypeError;
  return status === 403 || status === 429 || status >= 500;
}

function backoffDelay(intervalMs, streak, retryAfterMs) {
  const cap = Math.max(MAX_BACKOFF_MS, intervalMs);
  const delay = Math.min(intervalMs * 2 ** streak, cap);
  const jittered = Math.round(delay * (1 - BACKOFF_JITTER * Math.random()));
  return Math.max(jittered, Math.min(retryAfterMs || 0, MAX_RETRY_AFTER_MS));
}

function backoffRemaining() {
  return Math.max(failures.backoffUntil, failures.retryAfterUntil) - Date.now();
}

function recordSuccess(g) {
  if (failures.streak) {
    logInfo('poller', 'polling recovered', {
      status: failures.status, streak: failures.streak, intervalMs: g.intervalMs,
    });
  }
  failures.streak = 0;
  failures.status = null;
  failures.backoffUntil = 0;
  if (failures.retryAfterUntil <= Date.now()) failures.retryAfterUntil = 0;
}

function recordFailure(g, error) {
  failures.streak += 1;
  failures.status = typeof error?.status === 'number' ? error.status : 'network';
  const backOff = shouldBackOff(error);
  const delay = backOff
    ? backoffDelay(g.intervalMs, failures.streak, error?.retryAfterMs)
    : g.intervalMs;
  failures.backoffUntil = backOff ? Date.now() + delay : 0;
  if (backOff && error?.retryAfterMs) {
    failures.retryAfterUntil = Math.max(
      failures.retryAfterUntil,
      Date.now() + Math.min(error.retryAfterMs, MAX_RETRY_AFTER_MS),
    );
  }
  if (failures.streak === 1) {
    logError('poller', 'polling failed', {
      status: failures.status, streak: failures.streak, intervalMs: delay, error: error?.message,
    });
  }
  return delay;
}

// Tier 1 eventStartDateTime/eventEndDateTime: epoch ms (number or string) or an ISO date.
function parseBound(value) {
  if (value == null || value === '') return null;
  const ms = Number.isFinite(Number(value)) ? Number(value) : Date.parse(value);
  return Number.isFinite(ms) && ms > 0 ? ms : null;
}

function eventBounds() {
  const config = getEventApiConfig();
  return { startMs: parseBound(config?.eventStartMs), endMs: parseBound(config?.eventEndMs) };
}

// 0 inside the event window (or when no bound is configured), the wait until the start
// before it, and Infinity once it has ended. getNowMs() honors ?servertime=.
function msUntilEventWindow() {
  const { startMs, endMs } = eventBounds();
  const nowMs = getNowMs();
  if (endMs !== null && nowMs >= endMs) return Infinity;
  if (startMs !== null && nowMs < startMs) return startMs - nowMs;
  return 0;
}

function msUntilEventEnd() {
  const { endMs } = eventBounds();
  return endMs === null ? Infinity : Math.max(endMs - getNowMs(), 0);
}

// True before the event starts or after it ends, when no poll results will arrive.
export function isOutsideEventWindow() {
  return msUntilEventWindow() > 0;
}

function stopAllGroups() {
  groups.forEach((g) => {
    clearTimeout(g.timerId);
    g.timerId = null;
    g.running = false;
    g.refetchNeeded = false;
  });
  document.removeEventListener('visibilitychange', onVisibilityChange);
}

// A throwing listener is logged and skipped so the others still get the update.
function notifyListeners(targets, result, ids) {
  targets.forEach((entry) => {
    try {
      entry.notify(result, ids);
    } catch (error) {
      logError('poller', 'poll listener failed', error);
    }
  });
}

// At the event end no more poll results arrive, so the last one would keep a stream that was
// live at the cutoff "live" on an open page (and replay it to later subscribers). Publish every
// tracked stream as inactive instead, including ids registered after the end. Deferred so a
// registrant that reacts by unregistering doesn't re-enter registerStreamIds; delivered to the
// listeners present now, since later subscribers get it as the replay.
function publishEventEnded() {
  const tracked = new Set(lastQueriedIds);
  groups.forEach((g) => g.refCounts.forEach((_, id) => tracked.add(id)));
  const newlyEnded = [...tracked].filter((id) => !endedIds.has(id));
  if (!newlyEnded.length) return;
  newlyEnded.forEach((id) => endedIds.add(id));
  const ids = [...endedIds];
  const result = { active: [], inactive: ids };
  lastResult = result;
  lastQueriedIds = ids;
  const targets = [...listeners];
  queueMicrotask(() => notifyListeners(targets.filter((entry) => listeners.has(entry)), result, ids));
}

// Once the event has ended: stop every group and publish the inactive status.
function eventHasEnded() {
  if (msUntilEventWindow() !== Infinity) return false;
  stopAllGroups();
  publishEventEnded();
  return true;
}

// Gate for every poll: before the event starts, wait for the start; after it ends, stop
// every group so no Mobile Rider requests go out.
function insideEventWindow(g) {
  const wait = msUntilEventWindow();
  if (!wait) return true;
  if (wait === Infinity) eventHasEnded();
  else if (g.running) schedule(g, Math.min(wait, MAX_TIMER_MS));
  if (!outsideWindowLogged) {
    outsideWindowLogged = true;
    logDebug('poller', 'polling skipped outside the event window', {
      reason: wait === Infinity ? 'event ended' : 'event not started',
    });
  }
  return false;
}

// Never sleeps past the event end (even during a backoff), so open pages drop live status then.
function schedule(g, delayMs) {
  clearTimeout(g.timerId);
  g.timerId = setTimeout(() => {
    g.timerId = null;
    runScheduledTick(g);
  }, Math.min(delayMs, msUntilEventEnd(), MAX_TIMER_MS));
}

function armEventEndTimer(g) {
  if (g.running && msUntilEventEnd() !== Infinity) schedule(g, Infinity);
}

async function tick(g) {
  if (g.inFlight) {
    g.refetchNeeded = true;
    return;
  }
  const ids = [...g.refCounts.keys()];
  if (!ids.length || !insideEventWindow(g)) return;
  g.inFlight = true;
  // Keeps the cutoff on time while the request is pending; completion reschedules as usual.
  armEventEndTimer(g);
  let delay = g.intervalMs;
  let result = null;
  try {
    const status = await fetchLiveStatus(ids, getEventApiConfig()?.mrEnv ?? deriveMrEnv(), {
      // Unknown-id retries stop at the event end or while another request's backoff is active.
      shouldContinue: () => msUntilEventWindow() !== Infinity && backoffRemaining() <= 0,
    });
    if (status) {
      result = { active: [...status.active], inactive: [...status.inactive] };
      recordSuccess(g);
    }
  } catch (error) {
    delay = recordFailure(g, error);
  }
  // A request that finishes after the event ended doesn't count: the end already published
  // every stream as inactive, and nothing should poll again.
  if (!insideEventWindow(g)) {
    g.inFlight = false;
    g.refetchNeeded = false;
    return;
  }
  if (result) {
    lastResult = result;
    lastQueriedIds = ids;
    notifyListeners(listeners, result, ids);
  }
  // Cleared after notifying, so ids a listener registers join the pending refetch.
  g.inFlight = false;
  const refetch = g.refetchNeeded && backoffRemaining() <= 0;
  g.refetchNeeded = false;
  if (refetch) tick(g);
  else if (g.running) schedule(g, delay);
}

// Hidden tabs skip scheduled polls; onVisibilityChange polls again when the tab is shown.
// A timer that fires during a request is dropped (after the end check): the request schedules
// the next poll itself. Either way the event-end timer stays armed.
function runScheduledTick(g) {
  if (!g.running || !insideEventWindow(g)) return;
  if (g.inFlight || document.hidden) {
    armEventEndTimer(g);
    return;
  }
  const wait = backoffRemaining();
  if (wait > 0) schedule(g, wait);
  else tick(g);
}

function requestImmediateTick(g) {
  // While backing off, the next scheduled poll picks up any new ids.
  if (backoffRemaining() > 0) return;
  if (g.inFlight) {
    g.refetchNeeded = true;
    return;
  }
  if (g.immediatePending) return;
  g.immediatePending = true;
  queueMicrotask(() => {
    g.immediatePending = false;
    tick(g);
  });
}

function onVisibilityChange() {
  if (document.hidden) return;
  groups.forEach((g) => {
    if (!g.running) return;
    const wait = backoffRemaining();
    if (wait <= 0) requestImmediateTick(g);
    // Replaces a hidden tab's event-end timer; a pending request reschedules on its own.
    else if (!g.inFlight) schedule(g, wait);
  });
}

function ensurePolling(g) {
  if (g.running) return;
  document.addEventListener('visibilitychange', onVisibilityChange);
  g.running = true;
  if (!insideEventWindow(g)) return;
  schedule(g, g.intervalMs);
  requestImmediateTick(g);
}

function stopPollingIfIdle(g, intervalMs) {
  if (g.refCounts.size) return;
  clearTimeout(g.timerId);
  g.timerId = null;
  g.running = false;
  groups.delete(intervalMs);
  if (!groups.size) document.removeEventListener('visibilitychange', onVisibilityChange);
}

export function registerStreamIds(ids, { intervalMs = DEFAULT_POLL_INTERVAL_MS } = {}) {
  if (!ids?.length) return;
  const g = group(intervalMs);
  const hasNewIds = ids.some((id) => !g.refCounts.has(id));
  ids.forEach((id) => g.refCounts.set(id, (g.refCounts.get(id) || 0) + 1));
  if (eventHasEnded()) return;
  if (g.running && hasNewIds) {
    requestImmediateTick(g);
  } else {
    ensurePolling(g);
  }
}

export function unregisterStreamIds(ids, { intervalMs = DEFAULT_POLL_INTERVAL_MS } = {}) {
  if (!ids?.length) return;
  const g = groups.get(intervalMs);
  if (!g) return;
  ids.forEach((id) => {
    const count = g.refCounts.get(id) || 0;
    if (count <= 1) g.refCounts.delete(id);
    else g.refCounts.set(id, count - 1);
  });
  stopPollingIfIdle(g, intervalMs);
}

export function subscribe(listener, watchIds) {
  const watchSet = watchIds ? new Set(watchIds) : null;
  const entry = {
    notify(result, queriedIds) {
      if (!watchSet) {
        listener(result);
        return;
      }
      if (!queriedIds.some((id) => watchSet.has(id))) return;
      listener({
        active: result.active.filter((id) => watchSet.has(id)),
        inactive: result.inactive.filter((id) => watchSet.has(id)),
      });
    },
  };
  // Replaces a stale live result before it's replayed when the end passed between polls.
  eventHasEnded();
  listeners.add(entry);
  if (lastResult && (!watchSet || lastQueriedIds.some((id) => watchSet.has(id)))) {
    queueMicrotask(() => {
      if (listeners.has(entry)) entry.notify(lastResult, lastQueriedIds);
    });
  }
  return () => listeners.delete(entry);
}

// Thin adapter over the registry above, preserving the call shape session-store.js already
// uses. Lets session-store.js batch into the same underlying fetchLiveStatus() call as
// upcoming-sessions.js/session-routing.js when they share the default interval, while still
// allowing a custom intervalMs (as this module's own tests do) for a fast, independent poll
// group.
let activeIds = [];
let activeIntervalMs = null;
let unsubscribe = null;

export function startPolling(mrSessions, env, onUpdate, intervalMs = DEFAULT_POLL_INTERVAL_MS) {
  stopPolling();

  const ids = mrSessions.map((s) => s.mrStreamId).filter(Boolean);
  if (!ids.length) return null;

  activeIds = ids;
  activeIntervalMs = intervalMs;

  unsubscribe = subscribe(({ active, inactive }) => {
    onUpdate(new Set(active), new Set(inactive), Date.now());
    if (ids.every((id) => inactive.includes(id))) stopPolling();
  }, ids);

  registerStreamIds(ids, { intervalMs });
  return intervalMs;
}

export function stopPolling() {
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
  if (activeIds.length) unregisterStreamIds(activeIds, { intervalMs: activeIntervalMs });
  activeIds = [];
  activeIntervalMs = null;
}
