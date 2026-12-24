import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setMetadata } from '../../../event-libs/v1/utils/utils.js';
import { decorateEvent } from '../../../event-libs/v1/utils/decorate.js';

const SESSION_STORE = '../../../event-libs/v1/utils/session-store.js';

function sessionCodeRequested() {
  return performance.getEntriesByType('resource').some(({ name }) => name.includes('/session-store.js'));
}

// Real-time waits: imports don't advance with fake timers.
function wait(ms) {
  return new Promise((resolve) => { const id = setInterval(() => { clearInterval(id); resolve(); }, ms); });
}

async function waitFor(predicate) {
  for (let i = 0; i < 40 && !predicate(); i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await wait(50);
  }
}

describe('decorateEvent: session state', () => {
  let clock;
  let paint;
  let originalObserver;
  let fetchStub;

  before(() => {
    clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    originalObserver = window.PerformanceObserver;
    window.PerformanceObserver = class {
      constructor(callback) {
        paint = (name) => callback({ getEntriesByName: (entry) => (entry === name ? [{}] : []) }, this);
      }

      observe() {}

      disconnect() {}
    };
    fetchStub = sinon.stub(window, 'fetch').callsFake(async () => (
      new Response(JSON.stringify({ sessions: [], sessionTimes: [], speakers: [] }))
    ));
  });

  after(() => {
    clock.restore();
    window.PerformanceObserver = originalObserver;
    fetchStub.restore();
    document.head.querySelector('meta[name="tier-1-event-config"]')?.remove();
  });

  it('loads no session code on a page without Tier 1 config', async () => {
    decorateEvent(document.createElement('div'));
    paint?.('first-contentful-paint');
    await clock.tickAsync(10000);
    await wait(200);

    expect(sessionCodeRequested()).to.be.false;
  });

  it('starts session state after the first paint on a Tier 1 page', async () => {
    setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'tier-one-event' }));
    decorateEvent(document.createElement('div'));

    paint('first-paint');
    await clock.tickAsync(1000);
    expect(sessionCodeRequested(), 'before any content is painted').to.be.false;

    paint('first-contentful-paint');
    await clock.tickAsync(600);
    await waitFor(sessionCodeRequested);
    const { sessionsStatus } = await import(SESSION_STORE);
    await waitFor(() => sessionsStatus.value === 'ready');

    expect(sessionsStatus.value).to.equal('ready');
    expect(fetchStub.calledWithMatch('/tier-one-event/session-catalog')).to.be.true;
  });
});
