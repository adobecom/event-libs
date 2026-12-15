import { useState, useEffect } from '../../../../deps/htm-preact.js';
import { getNowMs } from '../../../../utils/session-state.js';
import {
  getActiveScheduledIds, getNextScheduleBoundary, scheduleNextBoundary,
} from './recommendation-schedule.js';

// Session ids from the windows active now, or null. Also re-renders the caller when a window
// starts or ends: the session-state ticker only fires on session start/end, not on these.
export function useActiveScheduledIds(schedule) {
  const [tick, setTick] = useState(0);
  const nowMs = getNowMs();
  const next = getNextScheduleBoundary(schedule, nowMs);

  // tick re-arms the timer after a clamped wake-up that didn't reach the boundary yet.
  useEffect(
    () => scheduleNextBoundary(next, getNowMs, () => setTick((n) => n + 1)) || undefined,
    [next, tick],
  );

  return getActiveScheduledIds(schedule, nowMs);
}
