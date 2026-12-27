import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setEventConfig, setMetadata } from '../../../../../event-libs/v1/utils/utils.js';
import { eventConfig } from '../../../scripts/mocks/event-config.js';
import { sessionsStatus } from '../../../../../event-libs/v1/utils/session-store.js';
import init from '../../../../../event-libs/v1/c2/blocks/sessions-guide-full-page/sessions-guide-full-page.js';

const localMiloLibs = 'http://localhost:2000/test/unit/mocks';
setEventConfig(
  { ...eventConfig, miloConfig: { ...eventConfig.miloConfig, miloLibs: localMiloLibs } },
  { ...eventConfig.miloConfig, miloLibs: localMiloLibs },
);

describe('sessions-guide-full-page', () => {
  it('starts session state itself instead of waiting for decorateEvent', async () => {
    const fetchStub = sinon.stub(window, 'fetch').callsFake(async () => (
      new Response(JSON.stringify({ sessions: [], sessionTimes: [], speakers: [] }))
    ));
    setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'guide-event' }));
    const el = document.createElement('div');
    el.dataset.sessionGuideConfig = JSON.stringify({ eventId: 'guide-event', theme: 'dark' });
    document.body.append(el);

    await init(el);
    expect(sessionsStatus.value).to.equal('loading');

    await new Promise((resolve) => {
      const unsubscribe = sessionsStatus.subscribe((status) => {
        if (status === 'ready') setTimeout(() => { unsubscribe(); resolve(); });
      });
    });
    fetchStub.restore();
  });
});
