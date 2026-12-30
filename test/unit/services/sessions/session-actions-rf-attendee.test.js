import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';

import BlockMediator from '../../../../event-libs/v1/deps/block-mediator.min.js';
import {
  toggleFavoriteAction, SessionActionError,
} from '../../../../event-libs/v1/services/sessions/session-actions.js';
import {
  auth, sessions, sessionsStatus, favorited, pendingActions, rfAuthStatus, initSessionState,
} from '../../../../event-libs/v1/utils/session-store.js';
import { setMetadata } from '../../../../event-libs/v1/utils/utils.js';

const VEAL_URL = 'https://www.stage.adobe.com/events/api/rf-create-attendee-seq-generic/max26?user_id=user-1';
const POST_EVENT = { startTimeUtc: '2020-01-01T00:00:00Z', endTimeUtc: '2020-01-01T01:00:00Z' };

async function favoriteError(session) {
  try {
    await toggleFavoriteAction(session);
  } catch (err) {
    return err;
  }
  return null;
}

// Each case starts with no RF token: failed cases leave none, and only the last case installs one.
describe('services/sessions/session-actions: post-event RF attendee creation', () => {
  let sandbox;
  let vealResponse;
  let myDataResponse;
  let requests;

  before(async () => {
    sandbox = sinon.createSandbox();
    requests = [];
    sandbox.stub(window, 'fetch').callsFake(async (url, options) => {
      const href = String(url);
      requests.push({ href, options });
      if (href.includes('session-catalog')) {
        return { ok: true, json: async () => ({ sessions: [], sessionTimes: [], speakers: [], locations: [] }) };
      }
      if (href.includes('rf-create-attendee-seq-generic')) return vealResponse();
      if (href.includes('myData')) return myDataResponse();
      if (href.includes('toggleSessionInterest')) {
        const hasToken = new URL(href).searchParams.has('rfAuthToken');
        return { ok: true, json: async () => (hasToken ? { responseCode: '0' } : { responseCode: '103', responseMessage: 'authentication required' }) };
      }
      // jwt finds no RF record, like a user who never registered.
      return { ok: true, json: async () => ({}) };
    });
    setMetadata('event-code', 'max26');
    setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'test-event', rfProfileId: 'test-profile', autoCreateRfAttendee: true }));
    BlockMediator.set('imsProfile', { userId: 'user-1', first_name: 'Test', account_type: 'type1' });
    initSessionState();
    await new Promise((resolve) => {
      const check = () => (sessionsStatus.value === 'ready' && rfAuthStatus.value === 'missing' ? resolve() : setTimeout(check));
      check();
    });
  });

  beforeEach(() => {
    requests.length = 0;
    favorited.value = new Set();
    pendingActions.value = new Set();
    auth.value = { isLoggedIn: true, isRegistered: false, userFirstName: null };
  });

  after(() => {
    sandbox.restore();
    setMetadata('tier-1-event-config', '');
    setMetadata('event-code', '');
    BlockMediator.set('imsProfile', undefined);
  });

  const vealCalls = () => requests.filter(({ href }) => href.includes('rf-create-attendee-seq-generic'));

  it('never creates an attendee during the live event', async () => {
    auth.value = { isLoggedIn: true, isRegistered: true, userFirstName: null };
    const session = {
      id: 's-live', rfSessionId: 'rf-live', startTimeUtc: '2099-01-01T00:00:00Z', endTimeUtc: '2099-01-01T01:00:00Z',
    };
    sessions.value = [session];

    const error = await favoriteError(session);

    expect(error.reason).to.equal('network');
    expect(vealCalls()).to.have.length(0);
  });

  it('shows the registered-attendees message when VEAL does not allow creation', async () => {
    vealResponse = () => ({ ok: false, status: 403, json: async () => ({}) });
    const session = { id: 's-1', rfSessionId: 'rf-1', ...POST_EVENT };
    sessions.value = [session];

    const error = await favoriteError(session);

    expect(error).to.be.an.instanceOf(SessionActionError);
    expect(error.reason).to.equal('rf-auth-required');
    expect(favorited.value.has('s-1')).to.be.false;
    expect(pendingActions.value.has('s-1')).to.be.false;
  });

  it('shows an error when creation fails, and lets a later click try again', async () => {
    vealResponse = () => ({ ok: false, status: 502, json: async () => ({}) });
    const session = { id: 's-1', rfSessionId: 'rf-1', ...POST_EVENT };
    sessions.value = [session];

    expect((await favoriteError(session)).reason).to.equal('network');
    expect((await favoriteError(session)).reason).to.equal('network');

    expect(vealCalls()).to.have.length(2);
    expect(favorited.value.has('s-1')).to.be.false;
    expect(pendingActions.value.has('s-1')).to.be.false;
  });

  const tokenToggles = () => requests
    .filter(({ href }) => href.includes('toggleSessionInterest') && href.includes('rfAuthToken=veal-token'))
    .map(({ href }) => new URL(href).searchParams.get('sessionId'));

  it('creates the attendee once, retries only once RF favorites load, and trusts RF over the local catalog', async () => {
    let releaseVeal;
    const vealReleased = new Promise((resolve) => { releaseVeal = resolve; });
    vealResponse = async () => {
      await vealReleased;
      return { ok: true, status: 200, json: async () => ({ authToken: 'veal-token', isRegistered: true }) };
    };
    myDataResponse = () => ({ ok: false, status: 503, json: async () => ({}) });
    const inCatalog = { id: 's-1', rfSessionId: 'rf-1', ...POST_EVENT };
    // e.g. an Event Session Details favorite: the session isn't in the local catalog.
    const outsideCatalog = { id: 'page-session', rfSessionId: 'rf-2', ...POST_EVENT };
    sessions.value = [inCatalog];

    const pending = [favoriteError(inCatalog), favoriteError(outsideCatalog)];
    await new Promise((resolve) => { setTimeout(resolve); });
    // A repeat click while the attendee is being created must not send another toggle.
    await toggleFavoriteAction(inCatalog);
    releaseVeal();
    const errors = await Promise.all(pending);

    const [vealCall] = vealCalls();
    expect(vealCalls()).to.have.length(1);
    expect(vealCall.href).to.equal(VEAL_URL);
    expect(vealCall.options.method).to.equal('POST');
    expect(vealCall.options.headers).to.deep.equal({ Authorization: 'Bearer fake-token' });
    expect(vealCall.options.signal).to.be.an.instanceOf(AbortSignal);
    // Without RF's favorites, a toggle could remove one the RF record already has.
    expect(errors.map((err) => err.reason)).to.deep.equal(['network', 'network']);
    expect(tokenToggles()).to.deep.equal([]);
    expect(pendingActions.value.size).to.equal(0);
    expect(rfAuthStatus.value).to.equal('missing');

    // A 200 that omits sessionInterests doesn't prove the user has no favorites.
    myDataResponse = () => ({ ok: true, json: async () => ({ mySchedule: [], loggedInUser: {} }) });
    requests.length = 0;
    expect((await favoriteError(inCatalog)).reason).to.equal('network');
    expect(vealCalls()).to.have.length(0);
    expect(tokenToggles()).to.deep.equal([]);

    // RF already has rf-2 favorited, even though the local catalog doesn't know that session.
    myDataResponse = () => ({
      ok: true, json: async () => ({ mySchedule: [], sessionInterests: [{ sessionID: 'rf-2' }], loggedInUser: {} }),
    });
    requests.length = 0;
    await Promise.all([toggleFavoriteAction(inCatalog), toggleFavoriteAction(outsideCatalog)]);

    expect(vealCalls()).to.have.length(0);
    expect(requests.filter(({ href }) => href.includes('myData'))).to.have.length(1);
    expect(tokenToggles()).to.deep.equal(['rf-1']);
    expect([...favorited.value].sort()).to.deep.equal(['page-session', 's-1']);
    expect(pendingActions.value.size).to.equal(0);
    expect(rfAuthStatus.value).to.equal('ready');
  });
});
