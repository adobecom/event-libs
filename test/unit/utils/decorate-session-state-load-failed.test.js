import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setMetadata } from '../../../event-libs/v1/utils/utils.js';
import { decorateEvent } from '../../../event-libs/v1/utils/decorate.js';

// Own file: the CSP below can't be undone, so nothing in this page can load scripts afterwards.
describe('decorateEvent: session code that fails to load', () => {
  let lanaStub;

  before(() => {
    lanaStub = sinon.stub(window.lana, 'log');
    const csp = document.createElement('meta');
    csp.httpEquiv = 'Content-Security-Policy';
    csp.content = "script-src 'none'";
    document.head.append(csp);
  });

  after(() => {
    lanaStub.restore();
    document.head.querySelector('meta[name="tier-1-event-config"]')?.remove();
  });

  it('still decorates the page, and logs the failure', async () => {
    setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'tier-one-event' }));
    setMetadata('event-id', 'tier-one-event');
    setMetadata('event-title', 'Adobe Summit');
    const parent = document.createElement('div');
    parent.innerHTML = '<p>[[event-title]]</p>';
    const clock = sinon.useFakeTimers({ toFake: ['setTimeout'] });
    decorateEvent(parent);
    clock.tick(5000);
    clock.restore();

    const failure = () => lanaStub.args.find(([message]) => message.includes('session state failed to start'));
    for (let i = 0; i < 40 && !failure(); i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => { setTimeout(resolve, 50); });
    }

    expect(parent.textContent).to.equal('Adobe Summit');
    expect(failure()?.[1]).to.include({ tags: 'decorate,session-state', severity: 'error' });
  });
});
