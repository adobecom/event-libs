import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setMetadata } from '../../../event-libs/v1/utils/utils.js';

// session-store.js holds module-level singleton state (initialized, eventApiConfig, etc.)
// that @web/test-runner does not reliably reset between test files sharing a worker session —
// cache-bust the import so this file gets its own fresh instance regardless.
const {
  initSessionState, getEventApiConfig, sessionsStatus,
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

describe('session-store: RF config sourced from tier-1-event-config', () => {
  let originalFetch;

  before(async () => {
    // Only apiConfig is under test here, not the session catalog — stub the real ESL
    // fetch with an empty payload.
    originalFetch = window.fetch;
    window.fetch = async () => new Response(JSON.stringify({ sessions: [], sessionTimes: [], speakers: [] }));

    setMetadata('tier-1-event-config', JSON.stringify({
      eventId: 'config-event-id',
      rfApiUrl: 'https://example.com/from-tier-1-config/',
      rfProfileId: 'profile-from-tier-1-config',
      rfWidgetId: 'widget-from-tier-1-config',
      registerUrl: '/from-tier-1-config/register',
      eventStartDateTime: 1798750800000,
      eventEndDateTime: 1798761600000,
    }));
    initSessionState();
    await waitForSessionsReady();
  });

  after(() => {
    window.fetch = originalFetch;
    document.head.querySelector('meta[name="tier-1-event-config"]')?.remove();
  });

  it('reads the RainFocus, registration and date settings from the tier-1-event-config payload', () => {
    const eventApiConfig = getEventApiConfig();
    expect(eventApiConfig.apiUrl).to.equal('https://example.com/from-tier-1-config/');
    expect(eventApiConfig.rfProfileId).to.equal('profile-from-tier-1-config');
    expect(eventApiConfig.rfWidgetId).to.equal('widget-from-tier-1-config');
    expect(eventApiConfig.registerUrl).to.equal('/from-tier-1-config/register');
    expect(eventApiConfig.eventStartMs).to.equal(1798750800000);
    expect(eventApiConfig.eventEndMs).to.equal(1798761600000);
  });
});

describe('session-store: eventId sourced from tier-1-event-config, page event-id as fallback', () => {
  let originalFetch;

  afterEach(() => {
    window.fetch = originalFetch;
    document.head.querySelector('meta[name="tier-1-event-config"]')?.remove();
    document.head.querySelector('meta[name="event-id"]')?.remove();
  });

  it('uses tier-1-event-config.eventId over page event-id metadata when both are present', async () => {
    const { initSessionState, getEventApiConfig, sessionsStatus } = await import(`../../../event-libs/v1/utils/session-store.js?t=${Math.random()}`);
    originalFetch = window.fetch;
    window.fetch = async () => new Response(JSON.stringify({ sessions: [], sessionTimes: [], speakers: [] }));

    setMetadata('event-id', 'page-event-id');
    setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'config-event-id' }));
    initSessionState();
    await new Promise((resolve) => {
      if (sessionsStatus.value === 'ready') { resolve(); return; }
      const unsubscribe = sessionsStatus.subscribe((status) => {
        if (status !== 'ready') return;
        unsubscribe();
        resolve();
      });
    });

    expect(getEventApiConfig().eventId).to.equal('config-event-id');
  });

  it('falls back to page event-id metadata when tier-1-event-config has no eventId', async () => {
    const { initSessionState, getEventApiConfig, sessionsStatus } = await import(`../../../event-libs/v1/utils/session-store.js?t=${Math.random()}`);
    originalFetch = window.fetch;
    window.fetch = async () => new Response(JSON.stringify({ sessions: [], sessionTimes: [], speakers: [] }));

    setMetadata('event-id', 'page-event-id');
    setMetadata('tier-1-event-config', JSON.stringify({}));
    initSessionState();
    await new Promise((resolve) => {
      if (sessionsStatus.value === 'ready') { resolve(); return; }
      const unsubscribe = sessionsStatus.subscribe((status) => {
        if (status !== 'ready') return;
        unsubscribe();
        resolve();
      });
    });

    expect(getEventApiConfig().eventId).to.equal('page-event-id');
  });
});

describe('session-store: an event that is not MAX', () => {
  afterEach(() => {
    sinon.restore();
    document.head.querySelector('meta[name="tier-1-event-config"]')?.remove();
  });

  it('never uses MAX\'s RainFocus IDs', async () => {
    const { getEventApiConfig } = await import(`../../../event-libs/v1/utils/session-store.js?t=${Math.random()}`);
    setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'summit-event' }));

    expect(getEventApiConfig()).to.include({ rfProfileId: null, rfWidgetId: null });
  });

  it('requests no catalog without an event ID and reports an error', async () => {
    const { initSessionState, sessionsStatus } = await import(`../../../event-libs/v1/utils/session-store.js?t=${Math.random()}`);
    setMetadata('tier-1-event-config', JSON.stringify({ rfProfileId: 'summit-profile', rfWidgetId: 'summit-widget' }));
    const fetchStub = sinon.stub(window, 'fetch');
    const lanaStub = sinon.stub(window.lana, 'log');
    initSessionState();

    expect(fetchStub.calledWithMatch('session-catalog')).to.equal(false);
    expect(sessionsStatus.value).to.equal('error');
    expect(lanaStub.args.map(([message]) => message).join('\n')).to.include('eventId is missing');
  });
});

describe('session-store: tier-1-event-config read before session state starts', () => {
  afterEach(() => {
    document.head.querySelector('meta[name="tier-1-event-config"]')?.remove();
  });

  it('returns the config without starting session state', async () => {
    const { getEventApiConfig, sessionsStatus } = await import(`../../../event-libs/v1/utils/session-store.js?t=${Math.random()}`);
    setMetadata('tier-1-event-config', JSON.stringify({ registerUrl: '/summit/register', eventEndDateTime: 1798761600000 }));

    expect(getEventApiConfig()).to.include({ registerUrl: '/summit/register', eventEndMs: 1798761600000 });
    expect(sessionsStatus.value).to.equal('idle');
  });

  it('logs an invalid config once, however often it is read', async () => {
    const { getEventApiConfig } = await import(`../../../event-libs/v1/utils/session-store.js?t=${Math.random()}`);
    setMetadata('tier-1-event-config', '{not valid json');
    const lanaStub = sinon.stub(window.lana, 'log');
    const reads = [getEventApiConfig(), getEventApiConfig(), getEventApiConfig()];
    const messages = lanaStub.args.map(([message]) => message);
    lanaStub.restore();

    expect(reads).to.deep.equal([null, null, null]);
    expect(messages).to.have.lengthOf(1);
    expect(messages[0]).to.include('invalid tier-1-event-config JSON');
  });
});
