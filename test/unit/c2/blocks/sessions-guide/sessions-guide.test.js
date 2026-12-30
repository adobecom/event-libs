import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';
import sinon from 'sinon';
import { setEventConfig, setMetadata } from '../../../../../event-libs/v1/utils/utils.js';
import { eventConfig } from '../../../scripts/mocks/event-config.js';
import { sessions, sessionsStatus } from '../../../../../event-libs/v1/utils/session-store.js';
import { expectAccessible } from '../../../helpers/a11y.js';
import init from '../../../../../event-libs/v1/c2/blocks/sessions-guide/sessions-guide.js';

const body = await readFile({ path: './mocks/default.html' });

const localMiloLibs = 'http://localhost:2000/test/unit/mocks';
setEventConfig(
  { ...eventConfig, miloConfig: { ...eventConfig.miloConfig, miloLibs: localMiloLibs } },
  { ...eventConfig.miloConfig, miloLibs: localMiloLibs },
);

describe('sessions-guide', () => {
  let el;

  beforeEach(() => {
    document.body.innerHTML = body;
    document.head.innerHTML = '';
    el = document.querySelector('.sessions-guide');
    // The catalog loads once per page, so set a loaded one for every test.
    sessions.value = [];
    sessionsStatus.value = 'ready';
  });

  // These two come first: session state starts once per page, and the other tests use it loaded.
  it('says that sessions failed to load when the page has no Tier 1 config', async () => {
    await init(el);
    expect(el.querySelector('.sg-error').textContent).to.equal('Failed to load sessions.');
  });

  it('starts session state itself instead of waiting for decorateEvent', async () => {
    const fetchStub = sinon.stub(window, 'fetch').callsFake(async () => (
      new Response(JSON.stringify({ sessions: [], sessionTimes: [], speakers: [] }))
    ));
    setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'guide-event' }));

    await init(el);
    expect(sessionsStatus.value).to.equal('loading');

    await new Promise((resolve) => {
      const unsubscribe = sessionsStatus.subscribe((status) => {
        if (status === 'ready') setTimeout(() => { unsubscribe(); resolve(); });
      });
    });
    fetchStub.restore();
  });

  it('renders .sg-app into the block', async () => {
    await init(el);
    expect(el.querySelector('.sg-app')).to.exist;
  });

  it('sets data-theme attribute from config', async () => {
    await init(el);
    expect(el.dataset.theme).to.equal('dark');
  });

  it('clears the authoring table rows before rendering', async () => {
    await init(el);
    expect(el.querySelectorAll(':scope > div').length).to.equal(0);
  });

  it('renders sessions view immediately (sessions are pre-fetched)', async () => {
    await init(el);
    expect(el.querySelector('.sg-view')).to.exist;
    expect(el.querySelector('.sg-loading')).to.not.exist;
  });

  it('has no WCAG 2.1 AA violations once rendered', async () => {
    await init(el);
    await expectAccessible(el);
  });
});
