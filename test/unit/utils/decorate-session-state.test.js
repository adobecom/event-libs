import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setMetadata } from '../../../event-libs/v1/utils/utils.js';
import { decorateEvent } from '../../../event-libs/v1/utils/decorate.js';

const SESSION_STORE = '../../../event-libs/v1/utils/session-store.js';

function sessionCodeRequested() {
  return performance.getEntriesByType('resource').some(({ name }) => name.includes('/session-store.js'));
}

async function waitFor(predicate) {
  for (let i = 0; i < 40 && !predicate(); i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => { setTimeout(resolve, 50); });
  }
}

describe('decorateEvent: session state', () => {
  let fetchStub;

  before(() => {
    fetchStub = sinon.stub(window, 'fetch').callsFake(async () => (
      new Response(JSON.stringify({ sessions: [], sessionTimes: [], speakers: [] }))
    ));
  });

  after(() => {
    fetchStub.restore();
    document.head.querySelector('meta[name="tier-1-event-config"]')?.remove();
  });

  it('loads no session code on a page without Tier 1 config', async () => {
    decorateEvent(document.createElement('div'));
    await new Promise((resolve) => { setTimeout(resolve, 300); });

    expect(sessionCodeRequested()).to.be.false;
  });

  it('loads and starts session state on a Tier 1 page', async () => {
    setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'tier-one-event' }));
    decorateEvent(document.createElement('div'));
    await waitFor(sessionCodeRequested);
    const { sessionsStatus } = await import(SESSION_STORE);
    await waitFor(() => sessionsStatus.value === 'ready');

    expect(sessionsStatus.value).to.equal('ready');
    expect(fetchStub.calledWithMatch('/tier-one-event/session-catalog')).to.be.true;
  });
});
