import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';

import BlockMediator from '../../../../event-libs/v1/deps/block-mediator.min.js';
import { toggleFavoriteAction } from '../../../../event-libs/v1/services/sessions/session-actions.js';
import {
  auth, sessions, sessionsStatus, favorited, rfAuthStatus, initSessionState, RF_AUTH_SETTLE_WAIT_MS,
} from '../../../../event-libs/v1/utils/session-store.js';
import { setMetadata } from '../../../../event-libs/v1/utils/utils.js';

const POST_EVENT = { startTimeUtc: '2020-01-01T00:00:00Z', endTimeUtc: '2020-01-01T01:00:00Z' };

// The page-load jwt lookup outlasts the click's wait, so VEAL answers first and the 104 lands late.
describe('services/sessions/session-actions: a late page-load 104 after RF attendee creation', () => {
  let sandbox;
  let releaseJwt;
  let requests;

  before(async () => {
    sandbox = sinon.createSandbox();
    requests = [];
    const jwtGate = new Promise((resolve) => { releaseJwt = resolve; });
    sandbox.stub(window, 'fetch').callsFake(async (url) => {
      const href = String(url);
      requests.push(href);
      if (href.includes('session-catalog')) {
        return { ok: true, json: async () => ({ sessions: [], sessionTimes: [], speakers: [], locations: [] }) };
      }
      if (href.includes('/jwt?')) {
        await jwtGate;
        return { ok: true, json: async () => ({ responseCode: '104', responseMessage: 'clientId not found' }) };
      }
      if (href.includes('rf-create-attendee-seq-generic')) {
        return { ok: true, status: 200, json: async () => ({ authToken: 'veal-token' }) };
      }
      if (href.includes('myData')) {
        return { ok: true, json: async () => ({ mySchedule: [], sessionInterests: [], loggedInUser: {} }) };
      }
      const hasToken = new URL(href).searchParams.has('rfAuthToken');
      return { ok: true, json: async () => (hasToken ? { responseCode: '0' } : { responseCode: '103' }) };
    });
    setMetadata('event-code', 'max26');
    setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'test-event', rfProfileId: 'test-profile', autoCreateRfAttendee: true }));
    BlockMediator.set('imsProfile', { userId: 'user-1', first_name: 'Test', account_type: 'type1' });
    initSessionState();
    await new Promise((resolve) => {
      const check = () => (sessionsStatus.value === 'ready' ? resolve() : setTimeout(check));
      check();
    });
  });

  after(() => {
    sandbox.restore();
    setMetadata('tier-1-event-config', '');
    setMetadata('event-code', '');
    BlockMediator.set('imsProfile', undefined);
  });

  it('keeps the new token, so a later favorite uses it without another VEAL call', async () => {
    auth.value = { isLoggedIn: true, isRegistered: false, userFirstName: null };
    const first = { id: 's-1', rfSessionId: 'rf-1', ...POST_EVENT };
    const second = { id: 's-2', rfSessionId: 'rf-2', ...POST_EVENT };
    sessions.value = [first, second];
    const vealCalls = () => requests.filter((href) => href.includes('rf-create-attendee-seq-generic'));

    const clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const pending = toggleFavoriteAction(first);
      await clock.tickAsync(RF_AUTH_SETTLE_WAIT_MS + 1);
      await pending;
    } finally {
      clock.restore();
    }
    expect(vealCalls()).to.have.length(1);
    expect(favorited.value.has('s-1')).to.be.true;

    releaseJwt();
    await new Promise((resolve) => { setTimeout(resolve); });
    expect(rfAuthStatus.value).to.equal('ready');

    requests.length = 0;
    await toggleFavoriteAction(second);
    expect(vealCalls()).to.have.length(0);
    expect(requests.filter((href) => href.includes('toggleSessionInterest'))).to.have.length(1);
    expect(requests[0]).to.include('rfAuthToken=veal-token');
    expect(favorited.value.has('s-2')).to.be.true;
  });
});
