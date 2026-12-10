import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import mount from '../../../../event-libs/v1/features/eventcircle-prototype/mount.js';
import BlockMediator from '../../../../event-libs/v1/deps/block-mediator.min.js';
import { getEventConfig, setEventConfig } from '../../../../event-libs/v1/utils/utils.js';
import { DEMO_EVENT_ID } from '../../../../event-libs/tools/da-apps/eventcircle-prototype/demo-data.js';

async function until(predicate) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (predicate()) return;
    await new Promise((resolve) => { setTimeout(resolve, 10); });
  }
  throw new Error('Timed out waiting for the attendee profile message');
}

describe('EventCircle host profile bridge', () => {
  let frame;
  let messages;
  let requests;
  let config;
  let profile;
  let rsvp;
  let pageUrl;

  beforeEach(async () => {
    config = getEventConfig();
    profile = BlockMediator.get('imsProfile');
    rsvp = BlockMediator.get('rsvpData');
    pageUrl = window.location.href;
    setEventConfig(config, { ...config.miloConfig, miloLibs: '/node_modules/@adobecom/milo/libs' });
    document.head.innerHTML = '<meta name="event-id" content="test-circle">';
    document.body.innerHTML = '<main><section class="marquee"><div class="foreground"></div></section></main>';
    BlockMediator.set('imsProfile', { displayName: 'Test Attendee' });
    requests = [];
    sinon.stub(window, 'fetch').callsFake(async () => new Promise((resolve) => requests.push(resolve)));
    mount();
    frame = document.querySelector('iframe');
    const hasSource = sinon.stub(frame, 'hasAttribute').withArgs('src').returns(false);
    const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    frame.src = 'about:blank';
    await loaded;
    hasSource.returns(true);
    messages = [];
    sinon.stub(frame.contentWindow, 'postMessage').callsFake((message) => messages.push(message));
  });

  afterEach(async () => {
    document.querySelector('[data-eventcircle-preview]')?.remove();
    await Promise.resolve();
    document.body.innerHTML = '';
    sinon.restore();
    setEventConfig(config, config.miloConfig);
    BlockMediator.set('imsProfile', profile);
    BlockMediator.set('rsvpData', rsvp);
    window.history.replaceState(null, '', pageUrl);
    document.head.innerHTML = '';
  });

  function load() {
    frame.dispatchEvent(new Event('load'));
  }

  function profiles() {
    return messages.filter((message) => message.type === 'eventcircle:profile');
  }

  it('uses the saved attendee job title, refreshes on RSVP updates, and sends only the label', async () => {
    load();
    await until(() => requests.length === 1);
    requests[0]({ ok: true, json: async () => ({ jobTitle: 'Animator', email: 'not-forwarded@example.com' }) });
    await until(() => profiles().at(-1)?.profession === 'Animators');
    expect(profiles().at(-1)).to.deep.equal({
      type: 'eventcircle:profile', username: 'Test Attendee', profession: 'Animators',
    });

    BlockMediator.set('rsvpData', { registrationStatus: 'registered' });
    await until(() => requests.length === 2);
    requests[1]({ ok: true, json: async () => ({ jobTitle: 'Sales Representative' }) });
    await until(() => profiles().at(-1)?.profession === 'Sales Professionals');
  });

  it('ignores a late attendee response after sign-out', async () => {
    load();
    await until(() => requests.length === 1);
    BlockMediator.set('imsProfile', { noProfile: true });
    expect(profiles().at(-1)).to.deep.equal({
      type: 'eventcircle:profile', username: null, profession: null,
    });
    const count = profiles().length;
    requests[0]({ ok: true, json: async () => ({ jobTitle: 'Animator' }) });
    await new Promise((resolve) => { setTimeout(resolve, 20); });
    expect(profiles()).to.have.length(count);
  });

  it('keeps an IMS job-title fallback when no attendee profile exists', async () => {
    BlockMediator.set('imsProfile', { displayName: 'Test Attendee', job_title: 'Photographer' });
    await until(() => requests.length === 1);
    expect(profiles().at(-1).profession).to.equal('Photographers');
    requests[0]({ ok: false, status: 404, text: async () => 'Not found' });
    await new Promise((resolve) => { setTimeout(resolve, 20); });
    expect(profiles().at(-1).profession).to.equal('Photographers');
  });

  it('does not publish an in-flight response after the preview is removed', async () => {
    load();
    await until(() => requests.length === 1);
    document.querySelector('[data-eventcircle-preview]').remove();
    await Promise.resolve();
    const count = profiles().length;
    requests[0]({ ok: true, json: async () => ({ jobTitle: 'Animator' }) });
    await new Promise((resolve) => { setTimeout(resolve, 20); });
    expect(profiles()).to.have.length(count);
  });

  it('selects the San Jose seed by event ID without changing other event previews', async () => {
    let source;
    sinon.stub(HTMLIFrameElement.prototype, 'src').set((value) => { source = value; });
    for (const eventId of [DEMO_EVENT_ID, 'another-event']) {
      document.querySelector('[data-eventcircle-preview]').remove();
      await Promise.resolve();
      document.querySelector('meta[name="event-id"]').content = eventId;
      mount();
      document.querySelector('.eventcircle-explore').click();
      const url = new URL(source);
      expect(url.searchParams.get('demo')).to.equal(eventId === DEMO_EVENT_ID ? 'san-jose' : null);
      expect(url.searchParams.get('embedded')).to.equal('1');
    }
  });
});
