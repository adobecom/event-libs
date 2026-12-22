import { useState, useEffect } from '../../../../deps/htm-preact.js';
import { getNowMs } from '../../../../utils/session-state.js';
import {
  getActiveScheduledIds, getNextRecommendationWake, scheduleNextBoundary,
} from './recommendation-schedule.js';

// Session ids from the windows active now, or null. Also re-renders the caller when a window
// starts or ends, and at local midnight in userTz (when given) while windows remain, because the
// "today" tab they apply to moves on. The session-state ticker only fires on session start/end.
export function useActiveScheduledIds(schedule, userTz) {
  const [tick, setTick] = useState(0);
  const nowMs = getNowMs();
  const next = getNextRecommendationWake(schedule, nowMs, userTz);

  // tick re-arms the timer after a clamped wake-up that didn't reach the boundary yet.
  useEffect(
    () => scheduleNextBoundary(next, getNowMs, () => setTick((n) => n + 1)) || undefined,
    [next, tick],
  );

  return getActiveScheduledIds(schedule, nowMs);
}
