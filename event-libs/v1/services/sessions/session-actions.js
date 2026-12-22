import {
  auth, sessions, scheduled, favorited, pendingActions, liveStreamActiveIds, toggleSchedule,
  toggleFavorite, getEventApiConfig, provisionRfAttendee, setPending, setFavorited, waitForRfAttendee,
} from '../../utils/session-store.js';
import { isPostEvent, getNowMs } from '../../utils/session-state.js';
import { RfAccessError, RfAuthRequiredError } from './rainfocus.js';

// Discriminated failure reason, kept UI-agnostic — callers decide their own toast/modal.
export class SessionActionError extends Error {
  constructor(reason, meta = {}) {
    super(reason);
    this.reason = reason; // 'auth-required' | 'registration-required' | 'rf-auth-required' | 'conflict' | 'network'
    this.meta = meta;
  }
}

export function hasTimeConflict(a, b) {
  const aStart = Date.parse(a.startTimeUtc);
  const aEnd = Date.parse(a.endTimeUtc);
  const bStart = Date.parse(b.startTimeUtc);
  const bEnd = Date.parse(b.endTimeUtc);
  return aStart < bEnd && aEnd > bStart;
}

function findScheduleConflict(incoming, allSessions, scheduledIds) {
  return allSessions.find(
    (s) => s.id !== incoming.id && scheduledIds.has(s.id) && hasTimeConflict(s, incoming),
  ) || null;
}

// Shared by assertAuthorized and action-feedback.js's toast copy so the two can't disagree.
export function isEventOver() {
  return isPostEvent(sessions.value, liveStreamActiveIds.value, getNowMs(), getEventApiConfig()?.eventEndMs);
}

// Exported so action-feedback.js's checkViewAccess() can reuse the same check.
// Post-event, signed-in is enough — registration no longer gates these actions.
export function assertAuthorized() {
  const { isLoggedIn, isRegistered } = auth.value;
  if (isLoggedIn !== true) throw new SessionActionError('auth-required');
  if (isEventOver()) return;
  if (isRegistered !== true) throw new SessionActionError('registration-required');
}

export async function toggleScheduleAction(session, { showConflictModal = false } = {}) {
  assertAuthorized();
  if (pendingActions.value.has(session.id)) return;

  const isScheduled = scheduled.value.has(session.id);
  if (!isScheduled && showConflictModal) {
    const conflict = findScheduleConflict(session, sessions.value, scheduled.value);
    if (conflict) throw new SessionActionError('conflict', { conflict, incoming: session });
  }

  try {
    await toggleSchedule(session);
  } catch (err) {
    // RF can still reject as unregistered even if our own check passed.
    if (err instanceof RfAccessError) throw new SessionActionError('registration-required');
    throw new SessionActionError('network', { cause: err });
  }
}

// Creates the user's RF record (or recovers its token), then retries the favorite once.
async function favoriteWithNewRfAttendee(session, wantFavorited) {
  // Held across provisioning so a second click can't send a second toggle.
  setPending(session.id, true);
  let rfFavoritedIds;
  try {
    rfFavoritedIds = await provisionRfAttendee();
  } catch (err) {
    setPending(session.id, false);
    // 403: VEAL hasn't enabled creation for this event (or it's still live).
    if (err.status === 403) throw new SessionActionError('rf-auth-required');
    throw new SessionActionError('network', { cause: err });
  }
  // Checked against RainFocus, not the local Set: the session may be missing from the local catalog.
  // Syncing the Set first also lets toggleFavorite flip from the real state.
  const rfHasFavorite = rfFavoritedIds.has(session.rfSessionId);
  setFavorited(session.id, rfHasFavorite);
  if (rfHasFavorite === wantFavorited) {
    setPending(session.id, false);
    return;
  }
  try {
    await toggleFavorite(session);
  } catch (err) {
    throw new SessionActionError('network', { cause: err });
  }
}

export async function toggleFavoriteAction(session) {
  assertAuthorized();
  if (pendingActions.value.has(session.id)) return;

  // While another favorite is creating the RF record, wait for its favorites reload: that reload
  // replaces the local Set, so a toggle sent before it lands would be lost from the UI.
  const provisioning = waitForRfAttendee();
  if (provisioning) {
    setPending(session.id, true);
    await provisioning;
    setPending(session.id, false);
  }

  const wantFavorited = !favorited.value.has(session.id);
  try {
    await toggleFavorite(session);
  } catch (err) {
    if (!(err instanceof RfAuthRequiredError && isEventOver())) {
      throw new SessionActionError('network', { cause: err });
    }
    if (!getEventApiConfig()?.autoCreateRfAttendee) throw new SessionActionError('rf-auth-required');
    await favoriteWithNewRfAttendee(session, wantFavorited);
  }
}

// toggleSchedule toggles by current state, so drop+add reuses it without bespoke swap logic.
export async function resolveScheduleConflict(conflict, incoming) {
  await toggleSchedule(conflict);
  await toggleSchedule(incoming);
}
