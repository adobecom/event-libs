import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setMetadata } from '../../../event-libs/v1/utils/utils.js';
import BlockMediator from '../../../event-libs/v1/deps/block-mediator.min.js';
import {
  upsertEntry, dismissEntry, getEntry, notificationsReady, setNotificationsReady,
} from '../../../event-libs/v1/features/swan-notifications/notification-store.js';
import { resetNotifications } from '../features/swan-notifications/mocks/notification-store.js';

// session-store.js holds module-level singleton state (initialized, apiConfig, etc.) that
// @web/test-runner does not reliably reset between test files sharing a worker session —
// cache-bust the import so this file gets its own fresh instance regardless.
const {
  initSessionState, sessionsStatus, auth, rfAuthStatus,
} = await import(`../../../event-libs/v1/utils/session-store.js?t=${Math.random()}`);

function waitForSessionsReady() {
  if (sessionsStatus.value === 'ready') return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = sessionsStatus.subscribe((status) => {
      if (status !== 'ready') return;
      unsubscribe();
      resolve();
    });
  });
}

describe('session-store: myData is skipped without an rfAuthToken', () => {
  let originalFetch;
  let myDataCalled;
  let clock;
  let lanaLogStub;

  const logsFor = (scope) => lanaLogStub.getCalls()
    .filter((call) => call.args[1]?.tags === scope)
    .map((call) => ({ message: call.args[0], severity: call.args[1].severity }));

  async function settleFreshStore(response) {
    const freshStore = await import(`../../../event-libs/v1/utils/session-store.js?t=${Math.random()}`);
    const previousFetch = window.fetch;
    window.fetch = async (url) => (url.includes('/jwt') ? response : previousFetch(url));
    try {
      await new Promise((resolve) => {
        const unsubscribe = freshStore.rfAuthStatus.subscribe((status) => {
          if (status === 'loading') return;
          unsubscribe();
          resolve();
        });
        freshStore.initSessionState();
      });
      await new Promise((resolve) => {
        const unsubscribe = freshStore.sessionsStatus.subscribe((status) => {
          if (status !== 'ready') return;
          unsubscribe();
          resolve();
        });
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    } finally {
      window.fetch = previousFetch;
    }
    return freshStore;
  }

  before(async () => {
    originalFetch = window.fetch;
    clock = sinon.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    lanaLogStub = sinon.stub(window.lana, 'log');
    await resetNotifications();
    setNotificationsReady(false);
    upsertEntry('RF-dismissed', { stage: 'live', title: 'Dismissed before refresh' });
    dismissEntry('RF-dismissed');
    myDataCalled = false;
    window.fetch = async (url) => {
      // RF has no linked attendee for this identity — rfAuthToken stays null.
      if (url.includes('/jwt')) {
        return { ok: true, status: 200, json: async () => ({ responseCode: '104' }) };
      }
      if (url.includes('session-catalog')) {
        return { ok: true, status: 200, json: async () => ({ sessions: [], sessionTimes: [], speakers: [] }) };
      }
      myDataCalled = true;
      return { ok: true, status: 200, json: async () => ({ mySchedule: [], sessionInterests: [], loggedInUser: {} }) };
    };

    BlockMediator.set('imsProfile', { first_name: 'Test', account_type: 'type1', userId: 'user-3' });

    setMetadata('swan-notifications', 'feds');
    setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'test-no-token', rfApiUrl: 'https://mock.example/api', rfProfileId: 'test-profile' }));
    initSessionState();
    await waitForSessionsReady();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  after(() => {
    window.fetch = originalFetch;
    document.head.querySelector('meta[name="tier-1-event-config"]')?.remove();
    // BlockMediator is a real, shared singleton across test files (unlike session-store.js's
    // cache-busted copy) — reset so this profile doesn't leak into whichever test runs next.
    BlockMediator.set('imsProfile', undefined);
    document.head.querySelector('meta[name="swan-notifications"]')?.remove();
    clock.restore();
    lanaLogStub.restore();
  });

  it('never calls myData when the jwt exchange returns no token', () => {
    expect(myDataCalled).to.be.false;
    expect(rfAuthStatus.value).to.equal('missing');
  });

  it('logs RF responseCode 104 as an expected no-token outcome at info, not warning', () => {
    const tokenLogs = logsFor('session-store,rf-auth-token');
    const myDataLogs = logsFor('session-store,my-data');
    expect(tokenLogs).to.have.length(1);
    expect(tokenLogs[0].severity).to.equal('info');
    expect(tokenLogs[0].message).to.include('"responseCode":"104"');
    expect(myDataLogs).to.have.length(1);
    expect(myDataLogs[0].severity).to.equal('info');
    expect(myDataLogs[0].message).to.include('"responseCode":"104"');
  });

  it('settles isRegistered to null (checked, unknown) rather than leaving it undefined forever', () => {
    expect(auth.value.isRegistered).to.be.null;
  });

  it('does not treat missing auth as an authoritative empty schedule on later ticks', async () => {
    await clock.tickAsync(45_000);
    expect(getEntry('RF-dismissed').dismissed).to.equal(true);
    expect(notificationsReady.value).to.equal(false);
  });

  [
    {
      name: 'an unknown responseCode',
      body: { responseCode: '999', sessionKey: 'secret-session-value', user: { email: 'person@example.com' } },
      code: '"responseCode":"999"',
      keys: '"keys":["responseCode","sessionKey","user"]',
      status: 'error',
    },
    {
      name: 'a success code without a recognizable token (renamed field)',
      body: { responseCode: '0', newTokenField: 'secret-token-value' },
      code: '"responseCode":"0"',
      keys: '"keys":["responseCode","newTokenField"]',
      status: 'missing',
    },
    {
      name: 'a response without a responseCode',
      body: { jwtValue: 'secret-jwt-value' },
      code: '"responseCode":null',
      keys: '"keys":["jwtValue"]',
      status: 'missing',
    },
  ].forEach(({
    name, body, code, keys, status,
  }) => {
    it(`warns with the responseCode and top-level keys only for ${name}`, async () => {
      lanaLogStub.resetHistory();
      const freshStore = await settleFreshStore({ ok: true, status: 200, json: async () => body });
      const tokenLogs = logsFor('session-store,rf-auth-token');
      const myDataLogs = logsFor('session-store,my-data');
      expect(freshStore.rfAuthStatus.value).to.equal(status);
      expect(tokenLogs).to.have.length(1);
      expect(tokenLogs[0].severity).to.equal('warning');
      expect(tokenLogs[0].message).to.include(code).and.include(keys);
      expect(myDataLogs).to.have.length(1);
      expect(myDataLogs[0].severity).to.equal('warning');
      expect(myDataLogs[0].message).to.include(code);
      [...tokenLogs, ...myDataLogs].forEach(({ message }) => {
        expect(message).to.not.include('secret-');
        expect(message).to.not.include('person@example.com');
      });
    });
  });

  [
    { name: 'HTTP failure', response: { ok: false, status: 503 } },
    { name: 'RF API failure', response: { ok: true, json: async () => ({ responseCode: '500' }) } },
  ].forEach(({ name, response }) => {
    it(`does not classify an auth ${name} as confirmed missing credentials`, async () => {
      const failedStore = await import(`../../../event-libs/v1/utils/session-store.js?t=${Math.random()}`);
      const previousFetch = window.fetch;
      window.fetch = async (url) => (url.includes('/jwt') ? response : previousFetch(url));
      try {
        await new Promise((resolve) => {
          const unsubscribe = failedStore.rfAuthStatus.subscribe((status) => {
            if (status === 'loading') return;
            unsubscribe();
            resolve();
          });
          failedStore.initSessionState();
        });
        expect(failedStore.rfAuthStatus.value).to.equal('error');
        expect(myDataCalled).to.be.false;
      } finally {
        window.fetch = previousFetch;
      }
    });
  });
});
