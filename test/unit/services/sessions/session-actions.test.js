import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';

import {
  assertAuthorized, toggleScheduleAction, toggleFavoriteAction, SessionActionError,
} from '../../../../event-libs/v1/services/sessions/session-actions.js';
import {
  auth, sessions, sessionsStatus, liveStreamActiveIds, scheduled, favorited,
  pendingActions, initSessionState, RF_WRITE_RETRY_DELAY_MS,
} from '../../../../event-libs/v1/utils/session-store.js';
import { toggleScheduleWithFeedback } from '../../../../event-libs/v1/services/sessions/action-feedback.js';
import { toasts } from '../../../../event-libs/v1/features/toast/toast.js';
import { setMetadata } from '../../../../event-libs/v1/utils/utils.js';

describe('services/sessions/session-actions', () => {
  beforeEach(() => {
    auth.value = { isLoggedIn: null, isRegistered: undefined, userFirstName: null };
    sessions.value = [];
    liveStreamActiveIds.value = new Set();
    scheduled.value = new Set();
    favorited.value = new Set();
    pendingActions.value = new Set();
  });

  describe('assertAuthorized', () => {
    it('throws auth-required when not logged in', () => {
      auth.value = { isLoggedIn: false, isRegistered: false, userFirstName: null };
      expect(() => assertAuthorized()).to.throw(SessionActionError)
        .with.property('reason', 'auth-required');
    });

    it('throws registration-required when logged in but not registered, pre/during event', () => {
      auth.value = { isLoggedIn: true, isRegistered: false, userFirstName: null };
      sessions.value = [
        { id: 's-1', startTimeUtc: '2099-01-01T00:00:00Z', endTimeUtc: '2099-01-01T01:00:00Z' },
      ];
      expect(() => assertAuthorized()).to.throw(SessionActionError)
        .with.property('reason', 'registration-required');
    });

    it('does not throw when logged in and registered', () => {
      auth.value = { isLoggedIn: true, isRegistered: true, userFirstName: null };
      expect(() => assertAuthorized()).to.not.throw();
    });

    it('does not throw when logged in but unregistered, once every session has ended (post-event)', () => {
      auth.value = { isLoggedIn: true, isRegistered: false, userFirstName: null };
      sessions.value = [
        { id: 's-1', startTimeUtc: '2020-01-01T00:00:00Z', endTimeUtc: '2020-01-01T01:00:00Z' },
      ];
      expect(() => assertAuthorized()).to.not.throw();
    });

    it('still throws auth-required post-event when logged out entirely', () => {
      auth.value = { isLoggedIn: false, isRegistered: false, userFirstName: null };
      sessions.value = [
        { id: 's-1', startTimeUtc: '2020-01-01T00:00:00Z', endTimeUtc: '2020-01-01T01:00:00Z' },
      ];
      expect(() => assertAuthorized()).to.throw(SessionActionError)
        .with.property('reason', 'auth-required');
    });
  });

  describe('RF write rejections', () => {
    let sandbox;
    let favoriteResponse;

    beforeEach(async () => {
      sandbox = sinon.createSandbox();
      favoriteResponse = { responseCode: '103', responseMessage: 'Required parameter missing: attendeeId or authenticated session' };
      setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'test-event', rfProfileId: 'test-profile' }));
      sandbox.stub(window, 'fetch').callsFake(async (url) => {
        const href = String(url);
        if (href.includes('session-catalog')) {
          return { ok: true, json: async () => ({ sessions: [], sessionTimes: [], speakers: [], locations: [] }) };
        }
        if (href.includes('addSession')) {
          return { ok: true, json: async () => ({ responseCode: '27', responseMessage: 'not registered' }) };
        }
        if (href.includes('toggleSessionInterest')) {
          return { ok: true, json: async () => favoriteResponse };
        }
        return { ok: true, json: async () => ({}) };
      });
      initSessionState();
      await new Promise((resolve) => {
        const check = () => (sessionsStatus.value === 'ready' ? resolve() : setTimeout(check));
        check();
      });
    });

    afterEach(() => {
      sandbox.restore();
      setMetadata('tier-1-event-config', '');
    });

    it('maps a responseCode-27 rejection to registration-required, not a generic network error', async () => {
      auth.value = { isLoggedIn: true, isRegistered: true, userFirstName: null };
      const session = {
        id: 's-1', rfCode: 'rf-1', startTimeUtc: '2099-01-01T00:00:00Z', endTimeUtc: '2099-01-01T01:00:00Z',
      };
      sessions.value = [session];

      let error;
      try {
        await toggleScheduleAction(session);
      } catch (err) {
        error = err;
      }
      expect(error).to.be.an.instanceOf(SessionActionError);
      expect(error.reason).to.equal('registration-required');
    });

    [false, true].forEach((isRegistered) => {
      it(`identifies missing RF auth post-event even when isRegistered is ${isRegistered}`, async () => {
        auth.value = { isLoggedIn: true, isRegistered, userFirstName: null };
        const session = {
          id: 's-1', rfSessionId: 'rf-1', startTimeUtc: '2020-01-01T00:00:00Z', endTimeUtc: '2020-01-01T01:00:00Z',
        };
        sessions.value = [session];
        let error;
        try {
          await toggleFavoriteAction(session);
        } catch (err) {
          error = err;
        }
        expect(error).to.be.an.instanceOf(SessionActionError);
        expect(error.reason).to.equal('rf-auth-required');
        expect(favorited.value.has(session.id)).to.be.false;
        expect(pendingActions.value.has(session.id)).to.be.false;
      });
    });

    it('keeps the normal error for missing RF auth before the event ends', async () => {
      auth.value = { isLoggedIn: true, isRegistered: true, userFirstName: null };
      const session = {
        id: 's-1', rfSessionId: 'rf-1', startTimeUtc: '2099-01-01T00:00:00Z', endTimeUtc: '2099-01-01T01:00:00Z',
      };
      sessions.value = [session];
      let error;
      try {
        await toggleFavoriteAction(session);
      } catch (err) {
        error = err;
      }
      expect(error.reason).to.equal('network');
    });

    it('keeps unrelated favorite rejections as normal errors post-event', async () => {
      auth.value = { isLoggedIn: true, isRegistered: false, userFirstName: null };
      favoriteResponse = { responseCode: '27', responseMessage: 'insufficient access' };
      const session = {
        id: 's-1', rfSessionId: 'rf-1', startTimeUtc: '2020-01-01T00:00:00Z', endTimeUtc: '2020-01-01T01:00:00Z',
      };
      sessions.value = [session];
      let error;
      try {
        await toggleFavoriteAction(session);
      } catch (err) {
        error = err;
      }
      expect(error.reason).to.equal('network');
    });
  });

  describe('RF write retry', () => {
    let sandbox;
    let clock;
    let responders;
    let calls;
    let logged;
    const session = {
      id: 's-1', rfCode: 'rf-1', rfSessionId: 'rf-sess-1', startTimeUtc: '2099-01-01T00:00:00Z', endTimeUtc: '2099-01-01T01:00:00Z',
    };
    const ok = (body) => ({ ok: true, status: 200, json: async () => body });
    const offline = () => { throw new TypeError('Failed to fetch'); };
    const callsTo = (endpoint) => calls.filter((href) => new URL(href).pathname.endsWith(`/${endpoint}`));

    // Runs the action while advancing past the retry delay, so a scheduled retry can fire.
    async function run(actionFn) {
      const settled = actionFn().then(() => null, (err) => err);
      await clock.tickAsync(RF_WRITE_RETRY_DELAY_MS);
      return settled;
    }

    beforeEach(async () => {
      sandbox = sinon.createSandbox();
      responders = {};
      calls = [];
      setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'test-event', rfProfileId: 'test-profile' }));
      sandbox.stub(window, 'fetch').callsFake(async (url) => {
        const href = String(url);
        if (href.includes('session-catalog')) {
          return ok({ sessions: [], sessionTimes: [], speakers: [], locations: [] });
        }
        const endpoint = new URL(href).pathname.split('/').pop();
        if (responders[endpoint]) {
          calls.push(href);
          const next = responders[endpoint].length > 1
            ? responders[endpoint].shift() : responders[endpoint][0];
          return next();
        }
        return ok({});
      });
      initSessionState();
      await new Promise((resolve) => {
        const check = () => (sessionsStatus.value === 'ready' ? resolve() : setTimeout(check));
        check();
      });
      clock = sandbox.useFakeTimers({ now: Date.now(), toFake: ['setTimeout'] });
      logged = [];
      sandbox.stub(window.lana, 'log').callsFake((msg) => logged.push(msg));
      auth.value = { isLoggedIn: true, isRegistered: true, userFirstName: null };
      sessions.value = [session];
      toasts.value = [];
    });

    afterEach(() => {
      sandbox.restore();
      setMetadata('tier-1-event-config', '');
      toasts.value = [];
    });

    it('re-sends the same add once after a network error and saves without a toast', async () => {
      responders.addSession = [offline, () => ok({ responseCode: '0' })];
      await run(() => toggleScheduleWithFeedback(session, { eventConfig: {}, isScheduled: false }));
      const adds = callsTo('addSession');
      expect(adds).to.have.lengthOf(2);
      expect(adds[1]).to.equal(adds[0]);
      expect(callsTo('removeSession')).to.have.lengthOf(0);
      expect(scheduled.value.has(session.id)).to.be.true;
      expect(pendingActions.value.has(session.id)).to.be.false;
      expect(toasts.value.map((t) => t.message)).to.deep.equal(['Added to schedule']);
    });

    it('treats an already-scheduled answer on the retry as success', async () => {
      responders.addSession = [
        () => ({ ok: false, status: 502, json: async () => ({}) }),
        () => ok({ responseCode: '15' }),
      ];
      const error = await run(() => toggleScheduleAction(session));
      expect(error).to.be.null;
      expect(callsTo('addSession')).to.have.lengthOf(2);
      expect(scheduled.value.has(session.id)).to.be.true;
    });

    it('retries a remove as a remove, never as an add', async () => {
      scheduled.value = new Set([session.id]);
      responders.removeSession = [offline, () => ok({ responseCode: '0' })];
      const error = await run(() => toggleScheduleAction(session));
      expect(error).to.be.null;
      expect(callsTo('removeSession')).to.have.lengthOf(2);
      expect(callsTo('addSession')).to.have.lengthOf(0);
      expect(scheduled.value.has(session.id)).to.be.false;
    });

    it('treats a not-scheduled answer on a remove retry as success', async () => {
      scheduled.value = new Set([session.id]);
      responders.removeSession = [offline, () => ok({ responseCode: '931' })];
      const error = await run(() => toggleScheduleAction(session));
      expect(error).to.be.null;
      expect(callsTo('removeSession')).to.have.lengthOf(2);
      expect(scheduled.value.has(session.id)).to.be.false;
    });

    it('after two failures, keeps the saved state, clears pending, toasts, and logs status once', async () => {
      responders.addSession = [() => ({ ok: false, status: 503, json: async () => ({}) })];
      await run(() => toggleScheduleWithFeedback(session, { eventConfig: {}, isScheduled: false }));
      expect(callsTo('addSession')).to.have.lengthOf(2);
      expect(scheduled.value.has(session.id)).to.be.false;
      expect(pendingActions.value.has(session.id)).to.be.false;
      expect(toasts.value.map((t) => t.message)).to.deep.equal(['Something went wrong. Please try again.']);
      const finalLogs = logged.filter((msg) => msg.includes('add to your schedule failed'));
      expect(finalLogs).to.have.lengthOf(1);
      expect(finalLogs[0]).to.include('"status":503');
    });

    [
      ['registration (responseCode 27)', () => ok({ responseCode: '27' }), 'registration-required'],
      ['an unknown RF responseCode', () => ok({ responseCode: '99' }), 'network'],
      ['a 4xx response', () => ({ ok: false, status: 401, json: async () => ({}) }), 'network'],
    ].forEach(([label, respond, reason]) => {
      it(`does not retry a schedule write rejected for ${label}`, async () => {
        responders.addSession = [respond];
        const error = await run(() => toggleScheduleAction(session));
        expect(error.reason).to.equal(reason);
        expect(callsTo('addSession')).to.have.lengthOf(1);
        expect(scheduled.value.has(session.id)).to.be.false;
        expect(pendingActions.value.has(session.id)).to.be.false;
      });
    });

    it('logs the RF responseCode on a final failure', async () => {
      responders.addSession = [() => ok({ responseCode: '99' })];
      await run(() => toggleScheduleWithFeedback(session, { eventConfig: {}, isScheduled: false }));
      const finalLogs = logged.filter((msg) => msg.includes('add to your schedule failed'));
      expect(finalLogs).to.have.lengthOf(1);
      expect(finalLogs[0]).to.include('"responseCode":"99"');
    });

    it('never retries a favorite, because toggleSessionInterest is a server-side toggle', async () => {
      responders.toggleSessionInterest = [offline, () => ok({ responseCode: '0' })];
      const error = await run(() => toggleFavoriteAction(session));
      expect(error.reason).to.equal('network');
      expect(callsTo('toggleSessionInterest')).to.have.lengthOf(1);
      expect(favorited.value.has(session.id)).to.be.false;
      expect(pendingActions.value.has(session.id)).to.be.false;
    });
  });
});
