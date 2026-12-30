import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import {
  fetchAuthToken, fetchMyData, fetchScheduled, fetchFavorited,
  addSession, removeSession, dropAndSwapSession, toggleSessionInterest, fetchAttendeeAccess,
  DEFAULT_RF_API_URL, DEFAULT_RF_PROFILE_ID, RF_PROFILE_IDS, RfAccessError, RfAuthRequiredError,
} from '../../../../event-libs/v1/services/sessions/rainfocus.js';

describe('services/sessions/rainfocus', () => {
  let originalFetch;
  let lastRequest;

  it('defaults to the current MAX26 profile id', () => {
    expect(RF_PROFILE_IDS.max25).to.equal('MAX25ggj84gt2s0u73vzzzSESSIONHUB');
    expect(RF_PROFILE_IDS.max26).to.equal('MAX26sss1mIiY19qLgszzzSESSIONHUB');
    expect(DEFAULT_RF_PROFILE_ID).to.equal(RF_PROFILE_IDS.max26);
  });

  const stubFetch = (body, { ok = true, status = 200 } = {}) => {
    window.fetch = async (url) => {
      lastRequest = url;
      return {
        ok,
        status,
        json: async () => body,
      };
    };
  };

  beforeEach(() => {
    originalFetch = window.fetch;
    lastRequest = null;
  });

  afterEach(() => {
    window.fetch = originalFetch;
  });

  it('sends nothing for an event without a RainFocus profile ID', async () => {
    stubFetch({});
    const error = await fetchAuthToken('client-1', null, 'https://example.com/rf/').catch((e) => e);
    expect(error.message).to.include('no RainFocus profile ID');
    expect(lastRequest).to.equal(null);
  });

  describe('fetchAuthToken', () => {
    it('builds the jwt request with clientId (the only endpoint that sends it)', async () => {
      stubFetch({ token: 'abc' });
      await fetchAuthToken('client-1', 'profile-1', 'https://example.com/rf/');
      const url = new URL(lastRequest);
      expect(url.pathname).to.equal('/rf/jwt');
      expect(url.searchParams.get('rfApiProfileId')).to.equal('profile-1');
      expect(url.searchParams.get('clientId')).to.equal('client-1');
    });
  });

  describe('fetchScheduled / fetchFavorited', () => {
    it('fetchScheduled hits mySchedule and returns the array', async () => {
      stubFetch({ mySchedule: ['session-1'] });
      const result = await fetchScheduled('auth-token', 'profile-1', 'https://example.com/rf/');
      expect(result).to.deep.equal(['session-1']);
      expect(lastRequest).to.include('/rf/mySchedule');
    });

    it('fetchFavorited hits myInterests and returns the array', async () => {
      stubFetch({ myInterests: ['session-2'] });
      const result = await fetchFavorited('auth-token', 'profile-1', 'https://example.com/rf/');
      expect(result).to.deep.equal(['session-2']);
      expect(lastRequest).to.include('/rf/myInterests');
    });
  });

  describe('fetchAttendeeAccess', () => {
    it('hits attendeeAccess with sessionTimeId', async () => {
      stubFetch({ access: true });
      const result = await fetchAttendeeAccess('st-1', 'auth-token', 'profile-1', 'https://example.com/rf/');
      expect(result).to.deep.equal({ access: true });
      const url = new URL(lastRequest);
      expect(url.pathname).to.equal('/rf/attendeeAccess');
      expect(url.searchParams.get('sessionTimeId')).to.equal('st-1');
    });
  });

  describe('dropAndSwapSession', () => {
    it('hits dropSwapSession with sessionTimeId and dropSessionItems', async () => {
      stubFetch({ responseCode: '0' });
      await dropAndSwapSession('st-new', 'st-old-1;st-old-2', 'auth-token', 'profile-1', 'https://example.com/rf/');
      const url = new URL(lastRequest);
      expect(url.pathname).to.equal('/rf/dropSwapSession');
      expect(url.searchParams.get('sessionTimeId')).to.equal('st-new');
      expect(url.searchParams.get('dropSessionItems')).to.equal('st-old-1;st-old-2');
    });
  });

  describe('fetchMyData', () => {
    it('builds the myData request with rfWidgetId and returns scheduled/favorited/loggedInUser', async () => {
      stubFetch({
        mySchedule: ['session-1', 'session-3'], sessionInterests: ['session-2'], loggedInUser: { firstName: 'Test' },
      });
      const result = await fetchMyData('auth-token', 'profile-1', 'https://example.com/rf/', { rfWidgetId: 'widget-1' });
      expect(result).to.deep.equal({
        scheduled: ['session-1', 'session-3'], favorited: ['session-2'], favoritesKnown: true, loggedInUser: { firstName: 'Test' },
      });
      const url = new URL(lastRequest);
      expect(url.origin + url.pathname).to.equal('https://example.com/rf/myData');
      expect(url.searchParams.get('rfApiProfileId')).to.equal('profile-1');
      expect(url.searchParams.get('rfAuthToken')).to.equal('auth-token');
      expect(url.searchParams.get('rfWidgetId')).to.equal('widget-1');
      expect(url.searchParams.has('clientId')).to.be.false;
    });

    it('falls back to DEFAULT_RF_API_URL when no rfApiUrl is provided', async () => {
      stubFetch({});
      await fetchMyData(null, 'profile-1', undefined);
      expect(lastRequest.startsWith(DEFAULT_RF_API_URL)).to.be.true;
    });

    it('appends endpoint to rfApiUrl even when it is missing a trailing slash', async () => {
      stubFetch({});
      await fetchMyData(null, 'profile-1', 'https://example.com/rf');
      const url = new URL(lastRequest);
      expect(url.origin + url.pathname).to.equal('https://example.com/rf/myData');
    });

    it('defaults scheduled/favorited/loggedInUser when missing from the response', async () => {
      stubFetch({});
      const result = await fetchMyData(null, 'profile-1', 'https://example.com/rf/');
      expect(result).to.deep.equal({
        scheduled: [], favorited: [], favoritesKnown: false, loggedInUser: null,
      });
    });

    it('aborts a stalled request after timeoutMs', async () => {
      window.fetch = (url, { signal } = {}) => new Promise((resolve, reject) => {
        signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      });
      let error;
      try {
        await fetchMyData('auth-token', 'profile-1', 'https://example.com/rf/', { timeoutMs: 10 });
      } catch (err) {
        error = err;
      }
      expect(error?.name).to.equal('AbortError');
    });
  });

  describe('write actions', () => {
    it('addSession posts to addSession with sessionTimeId and resolves on responseCode 0', async () => {
      stubFetch({ responseCode: '0' });
      const result = await addSession('st-1', 'auth-token', 'profile-1', 'https://example.com/rf/');
      expect(result).to.deep.equal({ responseCode: '0' });
      const url = new URL(lastRequest);
      expect(url.pathname).to.include('addSession');
      expect(url.searchParams.get('sessionTimeId')).to.equal('st-1');
      expect(url.searchParams.has('clientId')).to.be.false;
    });

    it('addSession always sends virtual=true — MAX is a hybrid event, matches northstar', async () => {
      // Otherwise RF defaults to in-person-only and rejects with responseCode 27.
      stubFetch({ responseCode: '0' });
      await addSession('st-1', 'auth-token', 'profile-1', 'https://example.com/rf/');
      const url = new URL(lastRequest);
      expect(url.searchParams.get('virtual')).to.equal('true');
    });

    it('removeSession hits removeSession with sessionTimeId', async () => {
      stubFetch({ responseCode: '0' });
      await removeSession('st-2', null, 'profile-1', 'https://example.com/rf/');
      expect(lastRequest).to.include('removeSession');
      expect(lastRequest).to.include('sessionTimeId=st-2');
    });

    it('only removeSession accepts 931 (not scheduled) as success', async () => {
      stubFetch({ responseCode: '931' });
      const args = ['st-2', null, 'profile-1', 'https://example.com/rf/'];
      expect(await removeSession(...args)).to.deep.equal({ responseCode: '931' });
      const error = await addSession(...args).catch((err) => err);
      expect(error.responseCode).to.equal('931');
    });

    it('toggleSessionInterest hits toggleSessionInterest with both sessionTimeId and sessionId', async () => {
      stubFetch({ responseCode: '0' });
      await toggleSessionInterest('st-3', 'sess-3', null, 'profile-1', 'https://example.com/rf/', { rfWidgetId: 'widget-1' });
      const url = new URL(lastRequest);
      expect(url.pathname).to.include('toggleSessionInterest');
      expect(url.searchParams.get('sessionTimeId')).to.equal('st-3');
      expect(url.searchParams.get('sessionId')).to.equal('sess-3');
      expect(url.searchParams.get('rfWidgetId')).to.equal('widget-1');
    });

    it('includes the favorites widget when toggling by sessionId without a sessionTimeId', async () => {
      stubFetch({ responseCode: '0' });
      await toggleSessionInterest('', 'sess-3', 'auth-token', 'profile-1', 'https://example.com/rf/', { rfWidgetId: 'widget-1' });
      const url = new URL(lastRequest);
      expect(url.searchParams.get('rfWidgetId')).to.equal('widget-1');
      expect(url.searchParams.get('sessionId')).to.equal('sess-3');
      expect(url.searchParams.get('rfAuthToken')).to.equal('auth-token');
      expect(url.searchParams.get('rfApiProfileId')).to.equal('profile-1');
      expect(url.searchParams.has('sessionTimeId')).to.be.false;
    });

    [null, undefined, ''].forEach((token) => {
      it(`identifies the missing-auth rejection when the favorite token is ${String(token)}`, async () => {
        stubFetch({ responseCode: '103', responseMessage: 'Required parameter missing: attendeeId or authenticated session' });
        let error;
        try {
          await toggleSessionInterest('', 'sess-3', token, 'profile-1', 'https://example.com/rf/');
        } catch (err) {
          error = err;
        }
        expect(error).to.be.an.instanceOf(RfAuthRequiredError);
      });
    });

    it('does not classify a parameter rejection as missing auth when a favorite token is present', async () => {
      stubFetch({ responseCode: '103', responseMessage: 'Required parameter missing: sessionId' });
      let error;
      try {
        await toggleSessionInterest('', '', 'auth-token', 'profile-1', 'https://example.com/rf/');
      } catch (err) {
        error = err;
      }
      expect(error).to.be.an('error').and.not.an.instanceOf(RfAuthRequiredError);
      expect(error.message).to.include('responseCode: 103');
    });

    it('rejects on a schedule-conflict responseCode', async () => {
      stubFetch({ responseCode: '13' });
      let error;
      try {
        await addSession('st-1', null, 'profile-1', 'https://example.com/rf/');
      } catch (err) {
        error = err;
      }
      expect(error).to.be.an('error');
    });

    it('rejects with RfAccessError on insufficient-access responseCode', async () => {
      stubFetch({ responseCode: '27', responseMessage: 'You must be registered...' });
      let error;
      try {
        await addSession('st-1', null, 'profile-1', 'https://example.com/rf/');
      } catch (err) {
        error = err;
      }
      expect(error).to.be.an.instanceOf(RfAccessError);
      expect(error.message).to.equal('You must be registered...');
    });

    it('RfAccessError falls back to a default message when RF sends none', async () => {
      stubFetch({ responseCode: '27' });
      let error;
      try {
        await addSession('st-1', null, 'profile-1', 'https://example.com/rf/');
      } catch (err) {
        error = err;
      }
      expect(error.message).to.equal('Insufficient access to schedule this session');
    });

    it('rejects when the HTTP request itself fails', async () => {
      stubFetch({}, { ok: false, status: 500 });
      let error;
      try {
        await addSession('st-1', null, 'profile-1', 'https://example.com/rf/');
      } catch (err) {
        error = err;
      }
      expect(error).to.be.an('error');
    });
  });

  describe('rawFetch failures are reported to lana', () => {
    let lanaLogStub;

    beforeEach(() => {
      lanaLogStub = sinon.stub(window.lana, 'log');
    });

    afterEach(() => {
      lanaLogStub.restore();
    });

    it('logs a non-ok response before throwing', async () => {
      stubFetch({}, { ok: false, status: 503 });
      let error;
      try {
        await fetchMyData('auth-token', 'profile-1', 'https://example.com/rf/');
      } catch (err) {
        error = err;
      }
      expect(error).to.be.an('error');
      expect(lanaLogStub.calledOnce).to.equal(true);
      expect(lanaLogStub.firstCall.args[0]).to.include('[rainfocus]');
      expect(lanaLogStub.firstCall.args[0]).to.include('myData');
      expect(lanaLogStub.firstCall.args[0]).to.include('503');
    });

    it('logs a network error before rethrowing', async () => {
      window.fetch = async () => { throw new Error('offline'); };
      let error;
      try {
        await fetchMyData('auth-token', 'profile-1', 'https://example.com/rf/');
      } catch (err) {
        error = err;
      }
      expect(error).to.be.an('error');
      expect(lanaLogStub.calledOnce).to.equal(true);
      expect(lanaLogStub.firstCall.args[0]).to.include('[rainfocus] network error calling myData');
      expect(lanaLogStub.firstCall.args[0]).to.include('offline');
    });
  });
});
