import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';

import BlockMediator from '../../../../event-libs/v1/deps/block-mediator.min.js';
import { toggleFavoriteAction } from '../../../../event-libs/v1/services/sessions/session-actions.js';
import {
  auth, sessions, sessionsStatus, favorited, initSessionState,
} from '../../../../event-libs/v1/utils/session-store.js';
import { setMetadata } from '../../../../event-libs/v1/utils/utils.js';

const POST_EVENT = { startTimeUtc: '2020-01-01T00:00:00Z', endTimeUtc: '2020-01-01T01:00:00Z' };

// The favorite goes out before the page-load jwt lookup answers, then the lookup returns a token.
describe('services/sessions/session-actions: page-load RF token arrives while a favorite waits', () => {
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
        return { ok: true, json: async () => ({ authToken: 'jwt-token' }) };
      }
      if (href.includes('rf-create-attendee-seq-generic')) {
        return { ok: false, status: 403, json: async () => ({}) };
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

  it('retries with the page-load token instead of calling VEAL, and loads favorites once', async () => {
    auth.value = { isLoggedIn: true, isRegistered: false, userFirstName: null };
    const session = { id: 's-1', rfSessionId: 'rf-1', ...POST_EVENT };
    const other = { id: 's-2', rfSessionId: 'rf-2', ...POST_EVENT };
    sessions.value = [session, other];

    const pending = toggleFavoriteAction(session);
    await new Promise((resolve) => { setTimeout(resolve, 20); });
    // Clicked while the first favorite waits; it must not be lost when the favorites reload lands.
    const otherPending = toggleFavoriteAction(other);
    releaseJwt();
    await Promise.all([pending, otherPending]);

    expect(requests.filter((href) => href.includes('rf-create-attendee-seq-generic'))).to.have.length(0);
    // The page-load myData is skipped, so no second reload can overwrite the retried favorite.
    expect(requests.filter((href) => href.includes('myData'))).to.have.length(1);
    const retries = requests
      .filter((href) => href.includes('toggleSessionInterest') && href.includes('rfAuthToken=jwt-token'))
      .map((href) => new URL(href).searchParams.get('sessionId'));
    expect(retries.sort()).to.deep.equal(['rf-1', 'rf-2']);
    expect([...favorited.value].sort()).to.deep.equal(['s-1', 's-2']);
  });
});
