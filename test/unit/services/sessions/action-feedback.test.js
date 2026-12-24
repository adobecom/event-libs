import { expect } from '@esm-bundle/chai';

import {
  runSessionAction, toggleScheduleWithFeedback, checkViewAccess, isAuthResolved, showAuthToast,
  getPersonalViewAccess,
} from '../../../../event-libs/v1/services/sessions/action-feedback.js';
import { SessionActionError } from '../../../../event-libs/v1/services/sessions/session-actions.js';
import { toasts } from '../../../../event-libs/v1/features/toast/toast.js';
import { conflict } from '../../../../event-libs/v1/features/conflict-modal/conflict-modal.js';
import {
  auth, rfAuthStatus, sessions, sessionsStatus, liveStreamActiveIds, scheduled, pendingActions,
} from '../../../../event-libs/v1/utils/session-store.js';

describe('services/sessions/action-feedback', () => {
  const eventConfig = { title: 'Adobe MAX 2026', registerUrl: '/register' };
  const PAST_SESSION = { id: 's-1', startTimeUtc: '2020-01-01T00:00:00Z', endTimeUtc: '2020-01-01T01:00:00Z' };
  let loggedMessages;
  let originalLog;

  beforeEach(() => {
    rfAuthStatus.value = 'ready';
    toasts.value = [];
    conflict.value = null;
    loggedMessages = [];
    originalLog = window.lana.log;
    window.lana.log = (msg) => loggedMessages.push(msg);
  });

  afterEach(() => {
    rfAuthStatus.value = 'loading';
    window.lana.log = originalLog;
  });

  it('shows the success toast when the action resolves', async () => {
    await runSessionAction(() => Promise.resolve(), {
      eventConfig, actionLabel: 'add to schedule', successMessage: 'Added to schedule', successVariant: 'positive',
    });
    expect(toasts.value[0].message).to.equal('Added to schedule');
    expect(toasts.value[0].variant).to.equal('positive');
  });

  it('shows nothing when the action resolves without a successMessage', async () => {
    await runSessionAction(() => Promise.resolve(), { eventConfig, actionLabel: 'add to schedule' });
    expect(toasts.value).to.have.lengthOf(0);
  });

  it('shows the same register-or-sign-in toast for auth-required and registration-required', async () => {
    const authFn = () => Promise.reject(new SessionActionError('auth-required'));
    await runSessionAction(authFn, { eventConfig, actionLabel: 'add to schedule' });
    expect(toasts.value[0].message).to.equal('Register or sign in to add to schedule.');
    expect(toasts.value[0].ctaLabel).to.equal('Register/Sign in');
    expect(toasts.value[0].ctaHref).to.equal('/register');
    expect(toasts.value[0].duration).to.be.null;

    toasts.value = [];
    const regFn = () => Promise.reject(new SessionActionError('registration-required'));
    await runSessionAction(regFn, { eventConfig, actionLabel: 'add to schedule' });
    expect(toasts.value[0].message).to.equal('Register or sign in to add to schedule.');
    expect(toasts.value[0].ctaLabel).to.equal('Register/Sign in');
    expect(toasts.value[0].ctaHref).to.equal('/register');
  });

  it('caps repeated blocked triggers of the same gated action at one toast', async () => {
    const authFn = () => Promise.reject(new SessionActionError('auth-required'));
    await runSessionAction(authFn, { eventConfig, actionLabel: 'favorite' });
    await runSessionAction(authFn, { eventConfig, actionLabel: 'favorite' });
    expect(toasts.value).to.have.lengthOf(1);
  });

  it('still shows a separate toast for a different gated action while one is already showing', async () => {
    const authFn = () => Promise.reject(new SessionActionError('auth-required'));
    await runSessionAction(authFn, { eventConfig, actionLabel: 'favorite' });
    await runSessionAction(authFn, { eventConfig, actionLabel: 'add to schedule' });
    expect(toasts.value).to.have.lengthOf(2);
  });

  it('invokes onBlocked when the action is gated on auth-required or registration-required, not on other failures', async () => {
    let blockedCount = 0;
    const onBlocked = () => { blockedCount += 1; };

    await runSessionAction(() => Promise.reject(new SessionActionError('auth-required')), {
      eventConfig, actionLabel: 'add to schedule', onBlocked,
    });
    expect(blockedCount).to.equal(1);

    await runSessionAction(() => Promise.reject(new SessionActionError('registration-required')), {
      eventConfig, actionLabel: 'add to schedule', onBlocked,
    });
    expect(blockedCount).to.equal(2);

    await runSessionAction(() => Promise.reject(new SessionActionError('network')), {
      eventConfig, actionLabel: 'add to schedule', onBlocked,
    });
    expect(blockedCount).to.equal(2);

    await runSessionAction(() => Promise.resolve(), { eventConfig, actionLabel: 'add to schedule', onBlocked });
    expect(blockedCount).to.equal(2);
  });

  it('falls back to /register when eventConfig has no registerUrl', async () => {
    const authFn = () => Promise.reject(new SessionActionError('auth-required'));
    await runSessionAction(authFn, { eventConfig: { title: 'Adobe MAX 2026' }, actionLabel: 'add to schedule' });
    expect(toasts.value[0].ctaHref).to.equal('/register');
  });

  it('shows an error when saving the choice in the conflict modal fails', async () => {
    const existingSession = { id: 'keep-existing', rfCode: 'A1', title: 'Existing' };
    const incoming = { id: 'keep-incoming', rfCode: 'B1', title: 'Incoming' };
    await runSessionAction(
      () => Promise.reject(new SessionActionError('conflict', { conflict: existingSession, incoming })),
      { eventConfig: {}, actionLabel: 'add to your schedule' },
    );
    toasts.value = [];

    const originalFetch = window.fetch;
    window.fetch = async () => ({ ok: true, json: async () => ({ responseCode: '99' }) });
    try {
      await conflict.value.onConfirm(incoming);
    } finally {
      window.fetch = originalFetch;
    }

    expect(toasts.value.map(({ message }) => message)).to.deep.equal(['Something went wrong. Please try again.']);
  });

  it('shows the shared conflict modal on a scheduling conflict', async () => {
    const existingSession = { id: 'existing' };
    const incoming = { id: 'incoming' };
    const actionFn = () => Promise.reject(
      new SessionActionError('conflict', { conflict: existingSession, incoming }),
    );
    await runSessionAction(actionFn, { eventConfig, actionLabel: 'add to schedule' });
    expect(conflict.value.existing).to.equal(existingSession);
    expect(conflict.value.incoming).to.equal(incoming);
    expect(conflict.value.onConfirm).to.be.a('function');
    expect(toasts.value).to.have.lengthOf(0);
  });

  it('shows a generic error toast and logs on any other failure', async () => {
    const actionFn = () => Promise.reject(new SessionActionError('network', { cause: new Error('boom') }));
    await runSessionAction(actionFn, { eventConfig, actionLabel: 'add to schedule' });
    expect(toasts.value[0].message).to.equal('Something went wrong. Please try again.');
    expect(toasts.value[0].variant).to.equal('negative');
    expect(loggedMessages[0]).to.include('add to schedule failed');
  });

  it('shows an informative toast without a registration CTA for missing RF auth', async () => {
    let blocked = false;
    await runSessionAction(() => Promise.reject(new SessionActionError('rf-auth-required')), {
      eventConfig,
      actionLabel: 'favorite',
      onBlocked: () => { blocked = true; },
    });
    expect(toasts.value).to.have.lengthOf(1);
    expect(toasts.value[0].message).to.equal('Favoriting is only available to registered attendees.');
    expect(toasts.value[0].variant).to.equal('informative');
    expect(toasts.value[0].ctaLabel).to.be.null;
    expect(blocked).to.be.true;
    expect(loggedMessages).to.have.lengthOf(0);
  });

  // No tier-1-event-config metadata authored anywhere in this file, so
  // getAllowDoubleBooking() defaults to false — mirrors a page that hasn't set the
  // flag, where a genuine time conflict must still block scheduling.
  it('toggleScheduleWithFeedback surfaces the conflict modal for a real time conflict when allowDoubleBooking is unset', async () => {
    auth.value = { isLoggedIn: true, isRegistered: true, userFirstName: null };
    pendingActions.value = new Set();
    const existingSession = {
      id: 'existing', startTimeUtc: '2026-10-28T16:00:00Z', endTimeUtc: '2026-10-28T17:00:00Z',
    };
    const incoming = {
      id: 'incoming', startTimeUtc: '2026-10-28T16:30:00Z', endTimeUtc: '2026-10-28T17:30:00Z',
    };
    sessions.value = [existingSession, incoming];
    scheduled.value = new Set(['existing']);

    await toggleScheduleWithFeedback(incoming, { eventConfig, isScheduled: false });

    expect(conflict.value.existing).to.equal(existingSession);
    expect(conflict.value.incoming).to.equal(incoming);
  });

  describe('checkViewAccess', () => {
    afterEach(() => {
      sessions.value = [];
      sessionsStatus.value = 'idle';
      liveStreamActiveIds.value = new Set();
    });

    it('allows an ungated view regardless of auth, with no toast', () => {
      auth.value = { isLoggedIn: false, isRegistered: false, userFirstName: null };
      const fallback = checkViewAccess('live-upcoming', { eventConfig });
      expect(fallback).to.be.null;
      expect(toasts.value).to.have.lengthOf(0);
    });

    it('allows a gated view when logged in and registered, with no toast', () => {
      auth.value = { isLoggedIn: true, isRegistered: true, userFirstName: null };
      const fallback = checkViewAccess('my-sessions', { eventConfig });
      expect(fallback).to.be.null;
      expect(toasts.value).to.have.lengthOf(0);
    });

    it('blocks with a register/sign-in toast when logged out', () => {
      auth.value = { isLoggedIn: false, isRegistered: false, userFirstName: null };
      const fallback = checkViewAccess('my-sessions', { eventConfig });
      expect(fallback).to.equal('live-upcoming');
      expect(toasts.value[0].message).to.equal('Register or sign in to view my sessions.');
      expect(toasts.value[0].ctaLabel).to.equal('Register/Sign in');
      expect(toasts.value[0].ctaHref).to.equal('/register');
    });

    it('blocks with the same register/sign-in toast when logged in but not registered', () => {
      auth.value = { isLoggedIn: true, isRegistered: false, userFirstName: null };
      const fallback = checkViewAccess('my-favorites', { eventConfig });
      expect(fallback).to.equal('live-upcoming');
      expect(toasts.value[0].message).to.equal('Register or sign in to view my favorites.');
      expect(toasts.value[0].ctaLabel).to.equal('Register/Sign in');
      expect(toasts.value[0].ctaHref).to.equal('/register');
    });

    it('caps repeated blocked view-gate triggers of the same view at one toast', () => {
      auth.value = { isLoggedIn: false, isRegistered: false, userFirstName: null };
      checkViewAccess('my-sessions', { eventConfig });
      checkViewAccess('my-sessions', { eventConfig });
      expect(toasts.value).to.have.lengthOf(1);
    });

    it('shows a separate toast when a different gated view is blocked while one is already showing', () => {
      auth.value = { isLoggedIn: false, isRegistered: false, userFirstName: null };
      checkViewAccess('my-sessions', { eventConfig });
      checkViewAccess('my-favorites', { eventConfig });
      expect(toasts.value).to.have.lengthOf(2);
    });

    it('falls back to live-upcoming when sessions have not loaded yet', () => {
      auth.value = { isLoggedIn: false, isRegistered: false, userFirstName: null };
      sessionsStatus.value = 'loading';
      sessions.value = [];
      expect(checkViewAccess('my-sessions', { eventConfig })).to.equal('live-upcoming');
    });

    it('falls back to on-demand once every session has ended (post-event)', () => {
      auth.value = { isLoggedIn: false, isRegistered: false, userFirstName: null };
      sessionsStatus.value = 'ready';
      sessions.value = [
        { id: 's-1', startTimeUtc: '2020-01-01T00:00:00Z', endTimeUtc: '2020-01-01T01:00:00Z' },
      ];
      liveStreamActiveIds.value = new Set();
      expect(checkViewAccess('my-sessions', { eventConfig })).to.equal('on-demand');
    });

    it('falls back to live-upcoming while any session is still live or upcoming', () => {
      auth.value = { isLoggedIn: false, isRegistered: false, userFirstName: null };
      sessionsStatus.value = 'ready';
      sessions.value = [
        { id: 's-1', startTimeUtc: '2099-01-01T00:00:00Z', endTimeUtc: '2099-01-01T01:00:00Z' },
      ];
      liveStreamActiveIds.value = new Set();
      expect(checkViewAccess('my-sessions', { eventConfig })).to.equal('live-upcoming');
    });

    ['my-sessions', 'my-favorites'].forEach((view) => {
      it(`redirects tokenless post-event ${view} even when the registration flag is true`, () => {
        auth.value = { isLoggedIn: true, isRegistered: true, userFirstName: null };
        rfAuthStatus.value = 'missing';
        sessionsStatus.value = 'ready';
        sessions.value = [PAST_SESSION];
        expect(checkViewAccess(view, { eventConfig })).to.equal('on-demand');
        expect(toasts.value).to.have.lengthOf(0);
      });

      it(`allows token-bearing unregistered visitors into post-event ${view}`, () => {
        auth.value = { isLoggedIn: true, isRegistered: false, userFirstName: null };
        sessionsStatus.value = 'ready';
        sessions.value = [PAST_SESSION];
        expect(checkViewAccess(view, { eventConfig })).to.be.null;
        expect(toasts.value).to.have.lengthOf(0);
      });

      it(`shows post-event sign-in copy for ${view} once the event has ended`, () => {
        auth.value = { isLoggedIn: false, isRegistered: false, userFirstName: null };
        sessionsStatus.value = 'ready';
        sessions.value = [PAST_SESSION];
        checkViewAccess(view, { eventConfig });
        expect(toasts.value[0].message).to.equal(`Sign in to view ${view.replace('-', ' ')}.`);
        expect(toasts.value[0].ctaLabel).to.equal('Sign in');
        expect(toasts.value[0].ctaHref).to.equal('/register');
      });
    });

    ['loading', 'error'].forEach((status) => {
      it(`does not classify RF auth ${status} as a tokenless account`, () => {
        auth.value = { isLoggedIn: true, isRegistered: false, userFirstName: null };
        rfAuthStatus.value = status;
        sessionsStatus.value = 'ready';
        sessions.value = [PAST_SESSION];
        expect(getPersonalViewAccess()).to.equal(status);
        expect(checkViewAccess('my-favorites', { eventConfig })).to.be.null;
        expect(toasts.value).to.have.lengthOf(0);
      });
    });
  });

  describe('showAuthToast post-event copy', () => {
    afterEach(() => {
      sessions.value = [];
      liveStreamActiveIds.value = new Set();
    });

    it('uses "Sign in to favorite." with a Sign in CTA after the event', async () => {
      sessions.value = [PAST_SESSION];
      const authFn = () => Promise.reject(new SessionActionError('auth-required'));
      await runSessionAction(authFn, { eventConfig, actionLabel: 'favorite' });
      expect(toasts.value[0].message).to.equal('Sign in to favorite.');
      expect(toasts.value[0].ctaLabel).to.equal('Sign in');
      expect(toasts.value[0].ctaHref).to.equal('/register');
      expect(toasts.value[0].ctaDaaLl).to.equal('Toast-Sign-In');
    });

    it('uses postEventActionLabel after the event and actionLabel during it', () => {
      sessions.value = [PAST_SESSION];
      showAuthToast({ eventConfig, actionLabel: 'download Slides.pdf', postEventActionLabel: 'download resources' });
      expect(toasts.value[0].message).to.equal('Sign in to download resources.');

      toasts.value = [];
      sessions.value = [{ id: 's-2', startTimeUtc: '2099-01-01T00:00:00Z', endTimeUtc: '2099-01-01T01:00:00Z' }];
      showAuthToast({ eventConfig, actionLabel: 'download Slides.pdf', postEventActionLabel: 'download resources' });
      expect(toasts.value[0].message).to.equal('Register or sign in to download Slides.pdf.');
      expect(toasts.value[0].ctaLabel).to.equal('Register/Sign in');
      expect(toasts.value[0].ctaDaaLl).to.equal('Toast-Register-Sign-In');
    });
  });

  describe('showAuthToast opened call (MWPW-211083)', () => {
    let tracked;
    let originalSatellite;

    beforeEach(() => {
      tracked = [];
      // eslint-disable-next-line no-underscore-dangle
      originalSatellite = window._satellite;
      // eslint-disable-next-line no-underscore-dangle
      window._satellite = { track: (type, payload) => tracked.push(payload.data.web.webInteraction.name) };
    });

    afterEach(() => {
      // eslint-disable-next-line no-underscore-dangle
      window._satellite = originalSatellite;
      sessions.value = [];
      liveStreamActiveIds.value = new Set();
    });

    it('records the Register/Sign in toast opening once per shown toast', () => {
      sessions.value = [{ id: 's-2', startTimeUtc: '2099-01-01T00:00:00Z', endTimeUtc: '2099-01-01T01:00:00Z' }];
      showAuthToast({ eventConfig, actionLabel: 'favorite' });
      // Still showing, so the repeat is capped and no second toast (or call) happens.
      showAuthToast({ eventConfig, actionLabel: 'favorite' });
      expect(tracked).to.deep.equal(['Toast-Register-Sign-In-Open | favorite']);
    });

    it('uses the Sign in name and the post-event action after the event', () => {
      sessions.value = [PAST_SESSION];
      showAuthToast({ eventConfig, actionLabel: 'download Slides.pdf', postEventActionLabel: 'download resources' });
      expect(tracked).to.deep.equal(['Toast-Sign-In-Open | download resources']);
    });
  });

  describe('isAuthResolved', () => {
    it('is false while isLoggedIn has not resolved yet (IMS still pending)', () => {
      expect(isAuthResolved({ isLoggedIn: null, isRegistered: undefined })).to.be.false;
    });

    it('is true once logged-out is confirmed — isRegistered will never arrive', () => {
      expect(isAuthResolved({ isLoggedIn: false, isRegistered: undefined })).to.be.true;
    });

    // The exact refresh-on-My-sessions/My-favorites scenario this guards against: logged
    // in confirmed, but isRegistered is still mid-flight (RF token exchange / myData
    // fetch not settled yet) — must not read as resolved, or the caller bounces an
    // about-to-be-confirmed-registered visitor away before the real answer arrives.
    it('is false when logged in but isRegistered is still unsettled', () => {
      expect(isAuthResolved({ isLoggedIn: true, isRegistered: undefined })).to.be.false;
    });

    it('is true once logged in and isRegistered has settled true', () => {
      expect(isAuthResolved({ isLoggedIn: true, isRegistered: true })).to.be.true;
    });

    it('is true once logged in and isRegistered has settled false', () => {
      expect(isAuthResolved({ isLoggedIn: true, isRegistered: false })).to.be.true;
    });

    // null is what session-store.js settles isRegistered to when the RF token exchange or
    // myData fetch fails outright (see maybeLoadMyData()/loadMyData()) — a final answer,
    // just not true/false, so this must resolve rather than spin forever like `undefined`.
    it('is true once logged in and isRegistered has settled null (checked, couldn\'t determine)', () => {
      expect(isAuthResolved({ isLoggedIn: true, isRegistered: null })).to.be.true;
    });
  });
});
