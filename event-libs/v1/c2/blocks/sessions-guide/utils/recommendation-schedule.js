import { logWarning } from '../../../../utils/lana-log.js';

// setTimeout overflows past ~24.8 days; re-check at least this often instead.
export const MAX_BOUNDARY_DELAY_MS = 6 * 60 * 60 * 1000;

const toEpochMs = (value) => {
  if (value === null || value === undefined || value === '') return NaN;
  return Number(value);
};

// Authored windows ({ id, label, startDateTime, endDateTime, recommendedSessions }) with epoch-ms
// bounds. Windows that can't be evaluated are dropped (and logged) instead of failing the guide.
export function normalizeRecommendationSchedule(authored, logPrefix = 'sessions-guide') {
  if (authored === undefined || authored === null) return [];
  if (!Array.isArray(authored)) {
    logWarning(logPrefix, 'recommendationSchedule is not an array; ignoring it');
    return [];
  }
  return authored.reduce((acc, window, index) => {
    const startMs = toEpochMs(window?.startDateTime);
    const endMs = toEpochMs(window?.endDateTime);
    const ids = Array.isArray(window?.recommendedSessions)
      ? window.recommendedSessions.filter((id) => typeof id === 'string' && id)
      : [];
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      logWarning(logPrefix, `recommendationSchedule[${index}] has an invalid start/end; ignoring it`);
      return acc;
    }
    if (ids.length) {
      acc.push({
        id: window.id, label: window.label, startMs, endMs, sessionIds: ids,
      });
    }
    return acc;
  }, []);
}

// A window is active from its start (inclusive) to its end (exclusive). Overlapping windows
// combine in authored order, keeping each session's first position. null = no active window.
export function getActiveScheduledIds(schedule, nowMs) {
  const active = (schedule || []).filter((w) => w.startMs <= nowMs && nowMs < w.endMs);
  if (!active.length) return null;
  return [...new Set(active.flatMap((w) => w.sessionIds))];
}

// The next instant any window starts or ends, or null once every window has ended.
export function getNextScheduleBoundary(schedule, nowMs) {
  return (schedule || []).reduce((next, w) => [w.startMs, w.endMs]
    .filter((ms) => ms > nowMs)
    .reduce((min, ms) => (min === null || ms < min ? ms : min), next), null);
}

function zonedParts(ms, timeZone) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(new Date(ms)).reduce((acc, p) => ({ ...acc, [p.type]: Number(p.value) }), {});
}

function offsetMs(ms, timeZone) {
  const p = zonedParts(ms, timeZone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

// The next local midnight in timeZone after nowMs: where the guide's "today" day tab moves on.
export function getNextLocalMidnight(nowMs, timeZone) {
  const p = zonedParts(nowMs, timeZone);
  const wallMs = Date.UTC(p.year, p.month - 1, p.day + 1);
  // Two passes: the offset in effect at midnight can differ from now's on DST-change days.
  const firstPass = wallMs - offsetMs(wallMs, timeZone);
  const midnight = wallMs - offsetMs(firstPass, timeZone);
  return midnight > nowMs ? midnight : nowMs + 60 * 60 * 1000;
}

// When the scheduled carousel may need to change: a window start/end, or (while any window is
// active or still ahead) the next local midnight, since windows only drive the "today" day tab.
export function getNextRecommendationWake(schedule, nowMs, timeZone) {
  const boundary = getNextScheduleBoundary(schedule, nowMs);
  if (boundary === null || !timeZone) return boundary;
  return Math.min(boundary, getNextLocalMidnight(nowMs, timeZone));
}

// Calls onBoundary just after `next` (or after MAX_BOUNDARY_DELAY_MS, whichever is sooner, so the
// caller can re-check). `next` must be the boundary the caller rendered with: recomputing it here
// would skip one that passed between render and effect. Returns a cancel function, or null.
export function scheduleNextBoundary(next, getNow, onBoundary) {
  if (next === null || next === undefined) return null;
  // Small margin so the callback lands after the boundary, not just before it.
  const delay = Math.min(Math.max(next - getNow(), 0) + 50, MAX_BOUNDARY_DELAY_MS);
  const id = setTimeout(onBoundary, delay);
  return () => clearTimeout(id);
}
