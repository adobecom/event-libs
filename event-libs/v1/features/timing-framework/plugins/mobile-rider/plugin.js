import MobileRiderController from './mobile-rider-controller.js';
import { getCurrentTabId } from '../../../../utils/utils.js';
import { getNowMs } from '../../../../utils/session-state.js';
import { registerStreamIds, subscribe, unregisterStreamIds } from '../../../../services/sessions/poller.js';

const store = new Map();
const channel = new BroadcastChannel('mobile-rider-store');
// Streams the player reported as ended: a late or cached "live" status must not bring them back.
const endedIds = new Set();
// Media id -> start of its earliest slot in any schedule on the page.
const firstStarts = new Map();
// How long to keep checking a stream that is off in the last timed slot, which has no end.
const LAST_SLOT_MS = 4 * 60 * 60 * 1000;

function publishStatus(sessionId, isActive) {
  const tabId = getCurrentTabId();
  store.set(sessionId, isActive);
  channel.postMessage({ sessionId, isActive, tabId });
}

export const mobileRiderStore = {
  get(sessionId) {
    return store.get(sessionId);
  },

  set(sessionId, isActive) {
    publishStatus(sessionId, isActive);
    if (!isActive) endedIds.add(sessionId);
  },

  getAll() {
    return Object.fromEntries(store);
  },
};

// Accepts the object and the legacy array shape.
function getEntryMediaIds(entry) {
  const mobileRider = entry?.mobileRider;
  const conditions = Array.isArray(mobileRider) ? mobileRider : [mobileRider];
  return conditions.map((condition) => condition?.sessionId).filter(Boolean);
}

// Unique MobileRider media ids in a schedule.
export function getScheduleMediaIds(schedule) {
  return [...new Set((schedule || []).flatMap(getEntryMediaIds))];
}

// Media id -> when its last timed slot ends (the next timed item's start).
function getSlotEnds(schedule) {
  const slotEnds = new Map();
  let nextStart = null;
  [...schedule].reverse().forEach((entry) => {
    const startMs = Number(entry?.toggleTime);
    if (!startMs) return;
    getEntryMediaIds(entry).forEach((id) => {
      if (!slotEnds.has(id)) slotEnds.set(id, nextStart ?? startMs + LAST_SLOT_MS);
      firstStarts.set(id, Math.min(startMs, firstStarts.get(id) ?? Infinity));
    });
    nextStart = startMs;
  });
  return slotEnds;
}

/**
 * Keeps checking streams that were off (or whose check failed) at page load, so a page opened
 * before they are turned on doesn't skip them. Once a stream's slot has started, it only ends
 * through the player's streamend event.
 */
function watchForTurnedOnStreams(schedule) {
  const slotEnds = getSlotEnds(schedule);
  const watched = new Set([...slotEnds.keys()]
    .filter((id) => store.get(id) === false && !endedIds.has(id) && slotEnds.get(id) > getNowMs()));
  if (!watched.size) return;

  const ids = [...watched];
  const unsubscribe = subscribe(({ active, inactive }) => {
    const nowMs = getNowMs();
    // Sent on every check, not only on a change: the worker may not have been listening yet.
    active.filter((id) => watched.has(id) && !endedIds.has(id))
      .forEach((id) => publishStatus(id, true));
    // On and off again before its slot (a rehearsal, or turned on by mistake).
    inactive.filter((id) => watched.has(id) && store.get(id) && firstStarts.get(id) > nowMs)
      .forEach((id) => publishStatus(id, false));

    const done = [...watched].filter((id) => endedIds.has(id) || slotEnds.get(id) <= nowMs);
    done.forEach((id) => watched.delete(id));
    unregisterStreamIds(done);
    if (!watched.size) unsubscribe();
  }, ids);
  registerStreamIds(ids);
}

export default async function init(schedule) {
  const ids = getScheduleMediaIds(schedule);
  if (!ids.length) return mobileRiderStore;

  // One media-status request for every stream in the schedule, not one per entry (MWPW-211386).
  const statusMap = await new MobileRiderController().getMediaStatusMap(ids);
  ids.forEach((id) => publishStatus(id, statusMap.get(id) === true && !endedIds.has(id)));
  watchForTurnedOnStreams(schedule);

  return mobileRiderStore;
}
