import {
  resolveScheduleConflict, toggleScheduleAction, toggleFavoriteAction, assertAuthorized, isEventOver,
  SessionActionError,
} from './session-actions.js';
import { showToast } from '../../features/toast/toast.js';
import { showConflictModal } from '../../features/conflict-modal/conflict-modal.js';
import { getAllowDoubleBooking } from '../../utils/tier-1-event-config.js';
import {
  auth, rfAuthStatus, sessions, sessionsStatus,
} from '../../utils/session-store.js';
import { logError } from '../../utils/lana-log.js';
import { trackAnalyticsEvent } from '../../utils/analytics.js';

// Shared toast copy for gated actions, used by both runSessionAction's failures and checkViewAccess.
// Post-event only sign-in is required (see assertAuthorized), so the copy drops "Register".
export function showAuthToast({ eventConfig, actionLabel, postEventActionLabel = actionLabel }) {
  const post = isEventOver();
  const ctaDaaLl = post ? 'Toast-Sign-In' : 'Toast-Register-Sign-In';
  const toastActionLabel = post ? postEventActionLabel : actionLabel;
  const toastId = showToast({
    message: post ? `Sign in to ${postEventActionLabel}.` : `Register or sign in to ${actionLabel}.`,
    variant: 'informative',
    ctaLabel: post ? 'Sign in' : 'Register/Sign in',
    ctaHref: eventConfig.registerUrl || '/register',
    ctaDaaLl,
    // Caps at one toast per gated action; actionLabel is already the natural per-action key.
    key: actionLabel,
  });
  // Analytics wants to know the toast opened, not just the CTA/close clicks (MWPW-211083).
  if (toastId) trackAnalyticsEvent(`${ctaDaaLl}-Open | ${toastActionLabel}`, 'action-feedback');
}

function reportActionFailure(actionLabel, err) {
  const cause = err?.meta?.cause ?? err;
  logError('sessions-guide', `${actionLabel} failed`, {
    reason: err?.reason,
    status: cause?.status,
    responseCode: cause?.responseCode,
    error: cause?.message ?? String(cause),
  });
  showToast({ message: 'Something went wrong. Please try again.', variant: 'negative' });
}

// Translates a SessionActionError into a toast or conflict modal — usable by both Preact and vanilla blocks.
export async function runSessionAction(actionFn, {
  eventConfig, actionLabel, successMessage, successVariant = 'positive', onBlocked,
}) {
  try {
    await actionFn();
    if (successMessage) showToast({ message: successMessage, variant: successVariant });
  } catch (err) {
    if (err.reason === 'auth-required' || err.reason === 'registration-required') {
      showAuthToast({ eventConfig, actionLabel });
      // Blurs the triggering button so a hover-styled card doesn't look stuck via :focus-within.
      onBlocked?.();
    } else if (err.reason === 'rf-auth-required') {
      showToast({ message: 'Favoriting is only available to registered attendees.', variant: 'informative' });
      onBlocked?.();
    } else if (err.reason === 'conflict') {
      const { conflict, incoming } = err.meta;
      showConflictModal({
        existing: conflict,
        incoming,
        onConfirm: async (keep) => {
          if (keep.id !== incoming.id) return;
          try {
            await resolveScheduleConflict(conflict, incoming);
            showToast({ message: 'Schedule updated', variant: 'positive' });
          } catch (resolveErr) {
            reportActionFailure(actionLabel, resolveErr);
          }
        },
      }).catch((modalErr) => {
        logError('sessions-guide', `${actionLabel} conflict modal failed`, modalErr);
      });
    } else {
      reportActionFailure(actionLabel, err);
    }
  }
}

// Thin, pre-labeled wrappers so every schedule/favorite call site shares the same success copy.
export function toggleScheduleWithFeedback(session, {
  eventConfig, isScheduled, onBlocked,
}) {
  // Inverted: allowing double booking means suppressing the conflict modal.
  return runSessionAction(
    () => toggleScheduleAction(session, { showConflictModal: !getAllowDoubleBooking() }),
    {
      eventConfig,
      actionLabel: 'add to your schedule',
      successMessage: isScheduled ? 'Removed from schedule' : 'Added to schedule',
      successVariant: isScheduled ? 'neutral' : 'positive',
      onBlocked,
    },
  );
}

export function toggleFavoriteWithFeedback(session, {
  eventConfig, isFavorited, onBlocked,
}) {
  return runSessionAction(
    () => toggleFavoriteAction(session),
    {
      eventConfig,
      actionLabel: 'favorite',
      successMessage: isFavorited ? 'Removed from favorites' : 'Added to favorites',
      successVariant: isFavorited ? 'neutral' : 'positive',
      onBlocked,
    },
  );
}

// Lowercase mid-sentence: only used inside toast copy, never as a standalone label.
const GATED_VIEW_LABELS = { 'my-sessions': 'my sessions', 'my-favorites': 'my favorites' };

// Where an unauthorized visitor lands: Live & upcoming during the event, On demand once isPostEvent().
function fallbackViewForUnauthorized() {
  if (sessionsStatus.value !== 'ready' || !sessions.value.length) return 'live-upcoming';
  return isEventOver() ? 'on-demand' : 'live-upcoming';
}

// isRegistered stays `undefined` until session-store.js settles it (possibly to `null` on failure) —
// resolving here too early would bounce an about-to-be-confirmed visitor away.
export function isAuthResolved({ isLoggedIn, isRegistered }) {
  return isLoggedIn === false || (isLoggedIn === true && isRegistered !== undefined);
}

export function getPersonalViewAccess() {
  if (!isAuthResolved(auth.value)) return 'loading';
  try {
    assertAuthorized();
  } catch (err) {
    if (!(err instanceof SessionActionError)) throw err;
    return 'blocked';
  }
  if (!isEventOver()) return 'allowed';
  return rfAuthStatus.value === 'ready' ? 'allowed' : rfAuthStatus.value;
}

// Auth gates show their existing toast; confirmed missing RF credentials only redirect.
export function checkViewAccess(view, { eventConfig }) {
  const label = GATED_VIEW_LABELS[view];
  if (!label) return null;
  const access = getPersonalViewAccess();
  if (access === 'blocked') {
    showAuthToast({ eventConfig, actionLabel: `view ${label}` });
    return fallbackViewForUnauthorized();
  }
  if (access === 'missing') return fallbackViewForUnauthorized();
  return null;
}
