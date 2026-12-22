import { getSessionDayKey, isSessionLive, isSessionUpcoming } from './time.js';
import { deriveSessionState, isInLiveNow, isDvrPending } from '../../../../utils/session-state.js';
import { getTrackIcon, getOverrideTrackIcon, DEFAULT_ICON_COLOR } from '../../../../utils/tier-1-event-config.js';
import { sessionDescriptionText } from './rich-text.js';

export function sessionsForDay(sessions, activeDay, userTz) {
  return sessions.filter((s) => getSessionDayKey(s, userTz) === activeDay);
}

export function groupByStartTime(sessions) {
  const map = new Map();
  for (const s of sessions) {
    const key = s.startTimeUtc;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(s);
  }
  return [...map.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, v]) => v);
}

// No session context, so never a count. Additional tracks draw from the same trackIcons map.
export function resolveNamedTrackBadge(trackName) {
  if (!trackName) return null;
  const trackIcon = getTrackIcon(trackName);
  return {
    label: trackName,
    icon: trackIcon?.icon || null,
    color: trackIcon?.color || DEFAULT_ICON_COLOR,
    count: 0,
  };
}

// ESP set the field up as multi-select, but it was only ever meant to hold one value.
const additionalTracksOf = (session) => (session.additionalTracks || []).slice(0, 1);

// Not the same question as the badge: with no primary track and no override there's no badge, but the additional track still places the session.
export function resolveSwimlanes(session) {
  const badge = resolveTrackBadge(session);
  if (badge) return badge.swimlanes;
  return additionalTracksOf(session);
}

// An override always wins the lane and badge over the primary track.
export function resolveTrackBadge(session) {
  const hasPrimary = !!session.primaryTrack;
  const hasOverride = !!session.trackOverride;
  const additional = additionalTracksOf(session);

  if (!hasPrimary && !hasOverride) return null;

  if (hasOverride) {
    const overrideIcon = getOverrideTrackIcon(session.trackOverride);
    return {
      label: session.trackOverride,
      icon: overrideIcon?.icon || null,
      color: overrideIcon?.color || DEFAULT_ICON_COLOR,
      count: additional.length,
      isOverride: true,
      swimlanes: [session.trackOverride, ...additional],
      stackedTracks: additional.length > 0 ? [session.trackOverride, ...additional] : null,
    };
  }

  const trackIcon = getTrackIcon(session.primaryTrack);
  return {
    label: session.primaryTrack,
    icon: trackIcon?.icon || null,
    color: trackIcon?.color || DEFAULT_ICON_COLOR,
    count: additional.length,
    isOverride: false,
    swimlanes: [session.primaryTrack, ...additional],
    stackedTracks: additional.length > 0 ? [session.primaryTrack, ...additional] : null,
  };
}

const compare = (a, b) => {
  if (a === b) return 0;
  return a < b ? -1 : 1;
};

// A session with no time yet sorts after every timed one.
const startMs = (session) => {
  const ms = Date.parse(session.startTimeUtc);
  return Number.isNaN(ms) ? Infinity : ms;
};

// In-person on-demand and "AVAILABLE SOON" cards go last (MWPW-215102); isDvrPending is the
// same check behind SessionCard's label. Each group runs earliest start first. A keynote and
// its ASL version share a start time, so the session code (GS1 before GS1-0) breaks the tie.
export function sortTrackSessions(sessions, { nowMs, eventStartMs } = {}) {
  return sessions
    .map((session) => ({
      session,
      last: Boolean(session.hasOnDemandFormat) || isDvrPending(session, nowMs, eventStartMs),
      start: startMs(session),
    }))
    .sort((a, b) => compare(a.last, b.last)
      || compare(a.start, b.start)
      || (a.session.sessionCode || '').localeCompare(b.session.sessionCode || '', 'en', { numeric: true })
      || compare(String(a.session.id), String(b.session.id)))
    .map(({ session }) => session);
}

// Unlisted lanes in swimlaneOrder stay enabled under their raw name, appended last.
// `timing` ({ nowMs, eventStartMs }) feeds sortTrackSessions' "available soon" check.
export function groupByTrack(sessions, swimlaneOrder, timing) {
  const map = new Map();
  for (const s of sessions) {
    resolveSwimlanes(s).forEach((track) => {
      if (!map.has(track)) map.set(track, []);
      map.get(track).push(s);
    });
  }

  const configByTrack = new Map((swimlaneOrder || []).map((entry) => [entry.track, entry]));
  const entries = [...map.entries()]
    .filter(([track]) => configByTrack.get(track)?.enabled !== false)
    .map(([track, trackSessions]) => [
      track,
      sortTrackSessions(trackSessions, timing),
      configByTrack.get(track)?.displayName || track,
    ]);

  if (!swimlaneOrder || swimlaneOrder.length === 0) return entries;
  const orderIndex = new Map(swimlaneOrder.map((entry, i) => [entry.track, i]));
  return entries.sort(
    ([a], [b]) => (orderIndex.get(a) ?? swimlaneOrder.length) - (orderIndex.get(b) ?? swimlaneOrder.length),
  );
}

// On Demand only: a scheduled slot is never surfaced as live, upcoming or previously aired.
export function excludeOnDemandFormat(sessions) {
  return sessions.filter((s) => !s.hasOnDemandFormat);
}

// Live Now section: MR sessions use poll status; non-MR sessions use time window.
export function liveSessions(sessions, liveStreamActiveIds, activeDay, userTz, nowMs) {
  return sessions.filter((s) => {
    if (s.hasOnDemandFormat) return false;
    if (getSessionDayKey(s, userTz) !== activeDay) return false;
    if (s.mrStreamId) return isInLiveNow(s, liveStreamActiveIds, nowMs);
    return isSessionLive(s, nowMs);
  });
}

// Upcoming sessions: MR sessions use poll status; non-MR use time window.
export function upcomingSessions(sessions, liveStreamActiveIds, activeDay, userTz, nowMs) {
  return sessions.filter((s) => {
    if (s.hasOnDemandFormat) return false;
    if (getSessionDayKey(s, userTz) !== activeDay) return false;
    if (s.mrStreamId) return deriveSessionState(s, liveStreamActiveIds, nowMs) === 'upcoming';
    return isSessionUpcoming(s, nowMs);
  });
}

// dvrDelayHours isn't read here — a session goes On Demand as soon as its state resolves there.
export function onDemandSessions(sessions, liveStreamActiveIds, nowMs) {
  return sessions.filter((s) => {
    if (s.hasOnDemandFormat) return true;
    if (s.mrStreamId) return deriveSessionState(s, liveStreamActiveIds, nowMs) === 'on-demand';
    return !isSessionLive(s, nowMs) && !isSessionUpcoming(s, nowMs);
  });
}

// Only the unauthored filler is capped; an authored list shows every match (MWPW-211558).
const FALLBACK_RECOMMENDED_COUNT = 3;

// Shown in the live carousel when nothing is live; falls back to a deterministic pick of up to 3.
export function getRecommendedSessions(sessions, recommendedIds, activeDay, userTz) {
  const daySessions = excludeOnDemandFormat(sessionsForDay(sessions, activeDay, userTz));

  if (recommendedIds && recommendedIds.length > 0) {
    const daySessionsById = new Map(daySessions.map((s) => [s.id, s]));
    return recommendedIds.map((id) => daySessionsById.get(id)).filter(Boolean);
  }

  return deterministicShuffle(daySessions, activeDay).slice(0, FALLBACK_RECOMMENDED_COUNT);
}

// Same authored ids/order as getRecommendedSessions, but membership only: no day-scoping or shuffle.
export function getOnDemandRecommendedSessions(sessions, recommendedIds) {
  if (!recommendedIds || recommendedIds.length === 0) return [];
  const sessionsById = new Map(sessions.map((s) => [s.id, s]));
  return recommendedIds.map((id) => sessionsById.get(id)).filter(Boolean);
}

// Active scheduled windows (MWPW-214345) in the live carousel: authored order on any day,
// but the on-demand Format is still barred there.
export function getScheduledRecommendedSessions(sessions, scheduledIds) {
  return getOnDemandRecommendedSessions(excludeOnDemandFormat(sessions), scheduledIds);
}

// Live & Upcoming: active windows only drive the tab that stands for "now"; other tabs, and
// windows that match nothing in the catalog, keep the default per-day list.
export function getLiveRecommendedSessions(sessions, {
  recommendedIds, scheduledIds, isCurrentDay, activeDay, userTz,
}) {
  if (scheduledIds && isCurrentDay) {
    const scheduled = getScheduledRecommendedSessions(sessions, scheduledIds);
    if (scheduled.length) return scheduled;
  }
  return getRecommendedSessions(sessions, recommendedIds, activeDay, userTz);
}

// On demand: active windows first, limited to sessions already on demand; else the default list.
export function getOnDemandViewRecommendedSessions(onDemand, { recommendedIds, scheduledIds }) {
  const scheduled = scheduledIds ? getOnDemandRecommendedSessions(onDemand, scheduledIds) : [];
  return scheduled.length ? scheduled : getOnDemandRecommendedSessions(onDemand, recommendedIds);
}

function deterministicShuffle(arr, seed) {
  const result = [...arr];
  let s = [...seed].reduce((acc, c) => acc + c.charCodeAt(0), 0);
  for (let i = result.length - 1; i > 0; i--) {
    s = Math.abs(Math.sin(s + i) * 10000);
    const j = Math.floor(s) % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Category ids are ESP attributeIds; the flat-field fallback covers a plain session field.
// This is the filter *identity* — a machine slug — used for activeFilters/URL matching.
export function getFilterValue(session, categoryId) {
  const v = session.customAttributeValues?.[categoryId];
  return v !== undefined ? v : session[categoryId];
}

// Display counterpart of getFilterValue: the human label for the same category's values.
// Falls back to getFilterValue itself, so a flat-field category (no separate label source)
// shows its own value as the label.
export function getFilterLabel(session, categoryId) {
  const v = session.customAttributeLabels?.[categoryId];
  return v !== undefined ? v : getFilterValue(session, categoryId);
}

// [{ value, label }] for one session's values in a category — value is what activeFilters/the
// URL key on, label is what the filter panel shows. Index-paired with getFilterValue/
// getFilterLabel, since both come from the same underlying attr.values order.
export function getFilterOptions(session, categoryId) {
  const values = getFilterValue(session, categoryId);
  const labels = getFilterLabel(session, categoryId);
  const valueList = Array.isArray(values) ? values : [values].filter((v) => v !== undefined && v !== null && v !== '');
  const labelList = Array.isArray(labels) ? labels : [labels];
  return valueList.map((value, i) => ({ value, label: labelList[i] ?? value }));
}

// activeFilters: { [categoryId]: Set<string> }. Returns a new array; does not mutate input.
export function filterSessions(sessions, activeFilters, searchQuery) {
  let result = sessions;

  if (activeFilters) {
    Object.entries(activeFilters).forEach(([category, values]) => {
      if (!values || values.size === 0) return;
      result = result.filter((s) => {
        const v = getFilterValue(s, category);
        if (Array.isArray(v)) return v.some((item) => values.has(item));
        return values.has(v);
      });
    });
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    result = result.filter((s) => matchesSearch(s, q));
  }

  return result;
}

// True when there's search text or at least one filter checked — signals "No results found" vs. a default empty state.
export function hasActiveSearchOrFilters(activeFilters, searchQuery) {
  if (searchQuery) return true;
  if (!activeFilters) return false;
  return Object.values(activeFilters).some((values) => values?.size > 0);
}

function matchesSearch(session, q) {
  return (
    session.title?.toLowerCase().includes(q)
    || sessionDescriptionText(session).toLowerCase().includes(q)
    || session.speakers?.some((sp) => sp.name?.toLowerCase().includes(q))
    || session.primaryTrack?.toLowerCase().includes(q)
    || session.type?.toLowerCase().includes(q)
    || session.sessionCode?.toLowerCase().includes(q)
  );
}
