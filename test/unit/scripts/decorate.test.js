import { readFile } from '@web/test-runner-commands';
import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { LIBS, setMetadata, setEventConfig, resetCampaignMapCache } from '../../../event-libs/v1/utils/utils.js';
import BlockMediator from '../../../event-libs/v1/deps/block-mediator.min.js';
import { dictionaryManager } from '../../../event-libs/v1/utils/dictionary-manager.js';
import { registerHydrator, resetHydrators } from '../../../event-libs/v1/hydrate/hydrate.js';
import repeatTemplate from '../../../event-libs/v1/hydrate/repeat-template.js';
import {
  convertUtcTimestampToLocalDateTime,
  massageMetadata,
  areTimestampsOnSameDay,
  createSmartDateRange,
  createTemplatedDateRange,
  shouldHideTimezoneLabel,
} from '../../../event-libs/v1/utils/date-time-helper.js';

const decorateModule = await import('../../../event-libs/v1/utils/decorate.js');
const {
  decorateEvent,
  updateAnalyticTag,
  updateRSVPButtonState,
  signIn,
  validatePageAndRedirect,
  updatePictureElement,
  getNonProdData,
  processAutoBlockLinks,
  applyAreaTheme,
} = decorateModule;
const decorateArea = decorateModule.default;
const head = await readFile({ path: './mocks/head.html' });
const body = await readFile({ path: './mocks/full-event.html' });
const defaultDoc = await readFile({ path: './mocks/event-default-doc.html' });

/** Polls rather than waiting a fixed number of ms, which get throttled unpredictably when many test files run concurrently. */
async function waitFor(conditionFn, timeoutMs = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (conditionFn()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error('waitFor: condition not met within timeout');
}

function checkForDoubleSquareBrackets() {
  const bodyContent = document.body.innerHTML;
  const regex = /\[\[.*?\]\]/g;
  const matches = bodyContent.match(regex);
  return !!matches;
}

describe('Content Update Script', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = head;
    window.isTestEnv = true;
    setEventConfig({
      cmsType: 'SP',
    });
  });

  it('leaves no placeholders behind', () => {
    document.body.innerHTML = body;
    const miloDeps = {
      getConfig: () => ({ 
        locale: { ietf: 'en-US' },
        miloConfig: { locale: { ietf: 'en-US' } }
      }),
      miloLibs: LIBS,
    };

    decorateEvent(document, miloDeps);
    expect(checkForDoubleSquareBrackets()).to.be.false;
  });

  describe('photos metadata', () => {
    let lanaSpy;
    const photoLogs = () => lanaSpy.getCalls()
      .filter((call) => call.args[1]?.tags === 'decorate,photo-metadata');

    beforeEach(() => {
      lanaSpy = sinon.spy(window.lana, 'log');
      document.body.innerHTML = '<div><picture><img alt="[[venue-map-image]]" src="./media.png?width=750"></picture></div>';
    });

    afterEach(() => {
      lanaSpy.restore();
    });

    it('logs nothing when photos metadata is missing', () => {
      document.head.querySelector('meta[name="photos"]').remove();

      decorateEvent(document);

      expect(photoLogs()).to.have.lengthOf(0);
    });

    it('logs nothing when photos metadata is empty', () => {
      setMetadata('photos', '');

      decorateEvent(document);

      expect(photoLogs()).to.have.lengthOf(0);
    });

    it('templates photo data from valid photos metadata', () => {
      decorateEvent(document);

      const img = document.querySelector('img');
      expect(img.alt).to.equal('Street Map with Adobe World Headquarters');
      expect(img.src).to.include('/events/1d31d044-4cc5-4713-a8d2-0ab51f61be1d/media_');
      expect(photoLogs()).to.have.lengthOf(0);
    });

    it('logs one warning naming the key when photos metadata is malformed', () => {
      setMetadata('photos', '[{"imageKind":');

      decorateEvent(document);

      const logs = photoLogs();
      expect(logs).to.have.lengthOf(1);
      expect(logs[0].args[1].severity).to.equal('warning');
      expect(logs[0].args[0]).to.include('"photos" metadata');
    });

    it('logs one warning when photos metadata is not an array', () => {
      setMetadata('photos', '{"imageKind":"event-hero-image"}');

      decorateEvent(document);

      const logs = photoLogs();
      expect(logs).to.have.lengthOf(1);
      expect(logs[0].args[1].severity).to.equal('warning');
      expect(logs[0].args[0]).to.include('"photos" metadata');
    });
  });

  // End-to-end proof of the whole consumer contract, as a consumer repo would use it:
  // register a hydrator that only selects items, let repeatTemplate clone the authored
  // template row and rewrite its placeholder indexes, then let processTemplateInAllNodes
  // resolve them. No hydrated content originates in code.
  it('hydrates a registered consumer block template and resolves its placeholders', () => {
    registerHydrator('consumer-speakers', (block) => repeatTemplate(block, {
      selectItems: (speakers) => speakers.filter((s) => s.speakerType === 'Host'),
    }));

    document.body.innerHTML = `
      <div>
        <div class="consumer-speakers hydrate">
          <div>
            <div></div>
            <div><h3>[[speakers.firstName]] [[speakers.lastName]]</h3></div>
            <div><p>[[speakers.bio]]</p></div>
            <div>Read more</div>
          </div>
        </div>
      </div>
    `;
    const miloDeps = {
      getConfig: () => ({
        locale: { ietf: 'en-US' },
        miloConfig: { locale: { ietf: 'en-US' } },
      }),
      miloLibs: LIBS,
    };

    decorateEvent(document, miloDeps);

    const block = document.querySelector('.consumer-speakers');
    expect(block.querySelectorAll(':scope > div')).to.have.lengthOf(1);
    expect(checkForDoubleSquareBrackets()).to.be.false;
    expect(block.querySelector('h3').textContent).to.equal('Hallease Narvaez');
    expect(block.querySelector(':scope > div > div:nth-child(3)').textContent).to.include('Hallease');
    // The label is authored, never produced by the hydrator
    expect(block.querySelector(':scope > div > div:nth-child(4)').textContent.trim()).to.equal('Read more');

    resetHydrators();
  });

  it('handles #event-template special case', () => {
    document.body.innerHTML = defaultDoc;
    const miloDeps = {
      getConfig: () => ({ 
        locale: { ietf: 'en-US' },
        miloConfig: { locale: { ietf: 'en-US' } }
      }),
      miloLibs: LIBS,
    };

    decorateEvent(document, miloDeps);
    expect(checkForDoubleSquareBrackets()).to.be.false;
  });

  it('does not let an unparsable link href abort decoration (processHashtagLinks)', () => {
    // `a[href*="#"]` is namespace-agnostic and also matches inline SVG <a> elements (e.g. an
    // icon link inside fetched fragment content). An SVG anchor's `.href` is an
    // SVGAnimatedString object, not a string, so `new URL(a.href)` throws
    // "Failed to construct 'URL': Invalid URL" - the exact error seen in production.
    const container = document.createElement('div');
    container.innerHTML = '<a href="#rsvp-form">RSVP</a>';
    container.innerHTML += '<svg xmlns="http://www.w3.org/2000/svg"><a href="#some-icon-link"><rect width="10" height="10"/></a></svg>';
    document.body.appendChild(container);

    const lanaSpy = sinon.spy(window.lana, 'log');
    const miloDeps = {
      getConfig: () => ({
        locale: { ietf: 'en-US' },
        miloConfig: { locale: { ietf: 'en-US' } },
      }),
      miloLibs: LIBS,
    };

    expect(() => decorateEvent(container, miloDeps)).to.not.throw();
    expect(lanaSpy.called).to.be.true;

    lanaSpy.restore();
    container.remove();
  });

  it('leaves Milo mailing-list button links unchanged without an error log (processHashtagLinks)', () => {
    const hrefs = ['https://#submit#_button-fill', 'https://#close-form#_button-fill'];
    const container = document.createElement('div');
    container.innerHTML = hrefs.map((href) => `<p><a href="${href}">Button</a></p>`).join('');
    document.body.appendChild(container);

    const lanaSpy = sinon.spy(window.lana, 'log');
    const miloDeps = {
      getConfig: () => ({
        locale: { ietf: 'en-US' },
        miloConfig: { locale: { ietf: 'en-US' } },
      }),
      miloLibs: LIBS,
    };

    decorateEvent(container, miloDeps);

    const links = container.querySelectorAll('a');
    expect([...links].map((a) => a.getAttribute('href'))).to.deep.equal(hrefs);
    const errorLogs = lanaSpy.getCalls()
      .filter(({ args: [, options] }) => options?.severity === 'error');
    expect(errorLogs.map(({ args: [message] }) => message)).to.deep.equal([]);

    lanaSpy.restore();
    container.remove();
  });

  it('still logs an error for an RSVP link that is not a valid URL (processHashtagLinks)', () => {
    const container = document.createElement('div');
    container.innerHTML = '<p><a href="https://#rsvp-form">Register</a></p>';
    document.body.appendChild(container);

    const lanaSpy = sinon.spy(window.lana, 'log');
    decorateEvent(container, {
      getConfig: () => ({ locale: { ietf: 'en-US' }, miloConfig: { locale: { ietf: 'en-US' } } }),
      miloLibs: LIBS,
    });

    const errorLogs = lanaSpy.getCalls()
      .filter(({ args: [, options] }) => options?.severity === 'error');
    expect(errorLogs.length).to.equal(1);
    expect(errorLogs[0].args[0]).to.include('https://#rsvp-form');

    lanaSpy.restore();
    container.remove();
  });

  it('handles RSVP buttons correctly', async () => {
    document.body.innerHTML = body;

    const profile = {
      account_type: 'type3',
      utcOffset: 'null',
      preferred_languages: null,
      displayName: 'Qiyun Dai',
      last_name: 'Dai',
      userId: 'B90719A765B288680A494219@c62f24cc5b5b7e0e0a494004',
      authId: 'B90719A765B288680A494219@c62f24cc5b5b7e0e0a494004',
      tags: [
        'agegroup_unknown',
        'edu',
        'edu_k12',
      ],
      emailVerified: 'true',
      phoneNumber: null,
      countryCode: 'US',
      name: 'Qiyun Dai',
      mrktPerm: 'EMAIL:false,MAIL:false,PHONE:false,PHONE_RENT:false,FAX:false,MAIL_RENT:false,EMAIL_RENT:false',
      mrktPermEmail: 'false',
      first_name: 'Qiyun',
      email: 'cod87753@adobe.com',
    };

    BlockMediator.set('imsProfile', profile);

    const buttonOriginalText = document.querySelector('a[href$="#rsvp-form-1"]').textContent;
    decorateEvent();
    BlockMediator.set('rsvpData', null);

    expect(document.querySelector('a[href$="#rsvp-form-1"]').textContent).to.be.equal(buttonOriginalText);
  });

  it('redirects signed-out visitors to SUSI when guest registration is disabled', async () => {
    document.body.innerHTML = body;
    setMetadata('allow-guest-registration', 'false');
    BlockMediator.set('imsProfile', null);
    const signInSpy = sinon.spy();
    const originalIMS = window.adobeIMS;
    const dictionaryStub = sinon.stub(dictionaryManager, 'initialize').resolves();
    window.adobeIMS = { signIn: signInSpy };

    try {
      decorateEvent(document);
      const button = document.querySelector('a[href$="#rsvp-form-1"]');
      await waitFor(() => button.dataset.rsvpInitialized === 'true', 1000);
      const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
      button.dispatchEvent(clickEvent);

      expect(clickEvent.defaultPrevented).to.equal(true);
      expect(signInSpy.calledOnce).to.equal(true);
      expect(signInSpy.firstCall.args[0].redirect_uri).to.include('#rsvp-form-1');
    } finally {
      dictionaryStub.restore();
      window.adobeIMS = originalIMS;
      BlockMediator.set('imsProfile', undefined);
    }
  });

  it('disables both the RSVP button and notification pill on manual closure', async () => {
    document.body.innerHTML = `
      <a class="con-button" href="#rsvp-form-1">Register</a>
      <div class="notification-pill"><a href="#rsvp-form-1">Save your spot</a></div>`;
    setMetadata('allow-guest-registration', 'false');
    BlockMediator.set('imsProfile', null);
    BlockMediator.set('rsvpData', { registrationStatus: 'registered' });
    const sandbox = sinon.createSandbox();
    const signInSpy = sinon.spy();
    const originalIMS = window.adobeIMS;
    window.adobeIMS = { ...originalIMS, signIn: signInSpy };
    sandbox.stub(dictionaryManager, 'initialize').resolves();
    sandbox.stub(dictionaryManager, 'getValue').withArgs('registration-closed-cta-text').returns('Inscriptions closes');
    sandbox.stub(window, 'fetch').resolves({
      ok: true,
      json: () => ({ registrationDetails: { status: 'open', settings: { access: { closeRegistration: true } } } }),
    });

    try {
      decorateEvent(document);
      const links = [...document.querySelectorAll('a')];
      await waitFor(() => links.every((link) => link.textContent === 'Inscriptions closes'));
      links.forEach((link) => {
        expect(link.getAttribute('aria-disabled')).to.equal('true');
        expect(link.getAttribute('tabindex')).to.equal('-1');
        expect(link.hasAttribute('href')).to.be.false;
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        link.dispatchEvent(click);
        expect(click.defaultPrevented).to.be.true;
      });
      expect(signInSpy.called).to.be.false;
    } finally {
      sandbox.restore();
      window.adobeIMS = originalIMS;
      BlockMediator.set('imsProfile', undefined);
      BlockMediator.set('rsvpData', null);
    }
  });
});

describe('updateRSVPButtonState', () => {
  let fetchStub;
  let originalLocationSearch;

  beforeEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = head;
    setMetadata('event-id', 'test-event-id');
    BlockMediator.set('rsvpData', null);
    BlockMediator.set('eventData', null);
    BlockMediator.set('imsProfile', null);
    originalLocationSearch = window.location.search;
  });

  afterEach(() => {
    fetchStub?.restore();
    if (originalLocationSearch !== undefined) {
      window.history.replaceState(null, '', window.location.pathname + window.location.hash + originalLocationSearch);
    }
  });

  it('hides RSVP button and shows message when event is inviteOnly and URL has no valid campaign', async () => {
    fetchStub = sinon.stub(window, 'fetch').resolves({
      ok: true,
      json: () => Promise.resolve({ inviteOnly: true, isFull: false, allowWaitlisting: false, attendeeCount: 0, attendeeLimit: 100 }),
    });
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);

    const wrapper = document.createElement('p');
    const anchor = document.createElement('a');
    anchor.href = '#rsvp-form';
    anchor.textContent = 'Register';
    anchor.dataset.modalHash = '#rsvp-form';
    wrapper.appendChild(anchor);
    document.body.appendChild(wrapper);
    const rsvpBtn = { el: anchor, originalText: 'Register' };

    await updateRSVPButtonState(rsvpBtn);

    expect(anchor.style.display).to.equal('none');
    expect(anchor.getAttribute('aria-hidden')).to.equal('true');
    expect(anchor.getAttribute('tabindex')).to.equal('-1');
    const msgEl = wrapper.querySelector('.rsvp-btn-message');
    expect(msgEl).to.not.be.null;
    expect(msgEl.textContent).to.include('invitation');

    wrapper.remove();
  });

  it('enables RSVP button (default state) when event is inviteOnly but URL has valid campaign', async () => {
    fetchStub = sinon.stub(window, 'fetch').resolves({
      ok: true,
      json: () => Promise.resolve({ inviteOnly: true, isFull: false, allowWaitlisting: false, attendeeCount: 0, attendeeLimit: 100 }),
    });
    window.history.replaceState(null, '', `${window.location.pathname}?campaign=valid-campaign-id${window.location.hash}`);

    const wrapper = document.createElement('p');
    const anchor = document.createElement('a');
    anchor.href = '#rsvp-form';
    anchor.textContent = 'Register';
    anchor.dataset.modalHash = '#rsvp-form';
    wrapper.appendChild(anchor);
    document.body.appendChild(wrapper);
    const rsvpBtn = { el: anchor, originalText: 'Register' };

    await updateRSVPButtonState(rsvpBtn);

    expect(anchor.classList.contains('disabled')).to.be.false;
    expect(anchor.getAttribute('href')).to.equal('#rsvp-form');
    expect(anchor.textContent).to.equal('Register');
    expect(wrapper.querySelector('.rsvp-btn-message')).to.be.null;

    wrapper.remove();
  });

  it('hides the RSVP button when the RSVP token is invalid and registration is not manually closed', async () => {
    fetchStub = sinon.stub(window, 'fetch').resolves({ ok: true, json: () => ({}) });
    BlockMediator.set('imsProfile', { account_type: 'guest', rsvpToken: 'tok-1', rsvpTokenInvalid: true });

    const wrapper = document.createElement('p');
    const anchor = document.createElement('a');
    anchor.href = '#rsvp-form';
    anchor.textContent = 'Register';
    anchor.dataset.modalHash = '#rsvp-form';
    wrapper.appendChild(anchor);
    document.body.appendChild(wrapper);
    const rsvpBtn = { el: anchor, originalText: 'Register' };

    await updateRSVPButtonState(rsvpBtn);

    expect(anchor.style.display).to.equal('none');
    expect(anchor.getAttribute('aria-hidden')).to.equal('true');
    expect(anchor.getAttribute('tabindex')).to.equal('-1');
    const msgEl = wrapper.querySelector('.rsvp-btn-message');
    expect(msgEl).to.not.be.null;
    expect(msgEl.textContent).to.include('valid');

    wrapper.remove();
  });
});

describe('updateAnalyticTag', () => {
  it('updates the text content of an element', () => {
    const element = document.createElement('div');
    updateAnalyticTag(element, 'new text');
    expect(element.getAttribute('daa-ll')).to.equal('new text|Create Now Chicago 2024 Test');
  });
});

describe('updateRSVPButtonState', () => {
  let sandbox;
  let rsvpBtn;
  let originalHref;

  function stubFetchByUrl(sandbox, { eventResponse, campaignResponse }) {
    return sandbox.stub(window, 'fetch').callsFake((url) => {
      if (typeof url === 'string' && url.includes('/campaigns/')) {
        return Promise.resolve(campaignResponse != null ? campaignResponse : { json: () => ({}), ok: false, status: 404 });
      }
      return Promise.resolve(eventResponse);
    });
  }

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    originalHref = window.location.href;
    setMetadata('event-id', 'ev-1');
    BlockMediator.set('rsvpData', null);
    BlockMediator.set('imsProfile', { account_type: 'type3' });
    window.adobeIMS = window.adobeIMS || { getAccessToken: () => ({ token: 'test-token' }) };
    const el = document.createElement('a');
    el.href = '#rsvp-form';
    el.dataset.modalHash = '#rsvp-form';
    el.textContent = 'Register';
    rsvpBtn = { el, originalText: 'Register' };
  });

  afterEach(() => {
    sandbox.restore();
    window.history.replaceState({}, '', originalHref);
  });

  it('uses event capacity when no campaign in URL', async () => {
    setMetadata('allow-wait-listing', 'false');
    stubFetchByUrl(sandbox, {
      eventResponse: {
        json: () => ({
          isFull: true,
          allowWaitlisting: false,
          attendeeCount: 100,
          attendeeLimit: 100,
        }),
        ok: true,
      },
    });
    await updateRSVPButtonState(rsvpBtn);
    expect(rsvpBtn.el.classList.contains('disabled')).to.be.true;
    expect(rsvpBtn.el.getAttribute('tabindex')).to.equal('-1');
  });

  it('gives a supplied manual closure priority over invite-only, invalid token, and attendee states', async () => {
    BlockMediator.set('imsProfile', { account_type: 'guest', rsvpTokenInvalid: true });
    BlockMediator.set('rsvpData', { registrationStatus: 'waitlisted' });
    sandbox.stub(dictionaryManager, 'getValue').callsFake((key) => key);
    const fetch = stubFetchByUrl(sandbox, {
      eventResponse: { json: () => ({ inviteOnly: true, registrationDetails: { status: 'open' } }), ok: true },
    });

    await updateRSVPButtonState(rsvpBtn, { closeRegistration: true, base: { status: 'open' } });

    expect(rsvpBtn.el.textContent).to.equal('Registration is closed');
    expect(rsvpBtn.el.getAttribute('aria-disabled')).to.equal('true');
    expect(fetch.calledWithMatch('/registration/summary')).to.be.false;
  });

  it('uses base lifecycle status without treating a full base path as manual closure', async () => {
    sandbox.stub(dictionaryManager, 'getValue').callsFake((key) => key);
    stubFetchByUrl(sandbox, {
      eventResponse: {
        json: () => ({
          allowWaitlisting: true,
          registrationDetails: { status: 'closed', settings: { access: { closeRegistration: false } } },
        }),
        ok: true,
      },
    });

    await updateRSVPButtonState(rsvpBtn);
    expect(rsvpBtn.el.textContent).to.equal('event-full-cta-text');
    expect(rsvpBtn.el.getAttribute('aria-disabled')).to.equal('true');

    await updateRSVPButtonState(rsvpBtn, { base: { status: 'waitlisted' } });
    expect(rsvpBtn.el.textContent).to.equal('waitlist-cta-text');
    expect(rsvpBtn.el.hasAttribute('aria-disabled')).to.be.false;
    expect(rsvpBtn.el.getAttribute('href')).to.equal('#rsvp-form');
  });

  [
    { status: 'open', baseStatus: 'closed', text: 'Register', disabled: false },
    { status: 'waitlisted', baseStatus: 'open', text: 'waitlist-cta-text', disabled: false },
    { status: 'full', baseStatus: 'open', text: 'event-full-cta-text', disabled: true },
    { status: 'closed', baseStatus: 'open', text: 'Registration is closed', disabled: true },
  ].forEach(({ status, baseStatus, text, disabled }) => {
    it(`uses the reserved link's "${status}" availability even when base status is "${baseStatus}"`, async () => {
      sandbox.stub(dictionaryManager, 'getValue').callsFake((key) => key);
      window.history.replaceState({}, '', `${window.location.pathname}?campaign=old-camp`);
      BlockMediator.set('imsProfile', { account_type: 'guest' });
      resetCampaignMapCache();
      const fetch = sandbox.stub(window, 'fetch');
      fetch.withArgs(sinon.match(/campaign-map\.json$/)).resolves({
        ok: true, json: () => ({ data: [{ old: 'old-camp', new: 'reserved' }] }),
      });
      fetch.withArgs(sinon.match(/\/events\/ev-1$/)).resolves({
        ok: true, json: () => ({ isFull: baseStatus === 'closed', registrationDetails: { status: baseStatus } }),
      });

      try {
        await updateRSVPButtonState(rsvpBtn, {
          closeRegistration: false,
          status: baseStatus,
          base: { status: baseStatus },
          links: [
            { campaignId: 'old-camp', status: baseStatus },
            { campaignId: 'reserved', allocation: 'reserved', status },
          ],
        });

        expect(rsvpBtn.el.textContent).to.equal(text);
        expect(rsvpBtn.el.hasAttribute('aria-disabled')).to.equal(disabled);
        expect(fetch.calledWithMatch('/campaigns/')).to.be.false;
        expect(fetch.calledWithMatch('/registration/summary')).to.be.false;
      } finally {
        resetCampaignMapCache();
      }
    });
  });

  it('shows toWaitlist when the count is at the limit, waitlisting is on and isFull is not set yet', async () => {
    sandbox.stub(dictionaryManager, 'getValue').callsFake((key) => key);
    stubFetchByUrl(sandbox, {
      eventResponse: {
        json: () => ({ allowWaitlisting: true, attendeeCount: 1, attendeeLimit: 1 }),
        ok: true,
      },
    });
    await updateRSVPButtonState(rsvpBtn);
    expect(rsvpBtn.el.textContent).to.equal('waitlist-cta-text');
    expect(rsvpBtn.el.classList.contains('disabled')).to.be.false;
  });

  it('keeps toWaitlist when the event is at its limit but the campaign still has room', async () => {
    sandbox.stub(dictionaryManager, 'getValue').callsFake((key) => key);
    window.history.replaceState({}, '', `${originalHref.split('?')[0]}?campaign=camp-1`);
    stubFetchByUrl(sandbox, {
      eventResponse: { json: () => ({ allowWaitlisting: true, attendeeCount: 1, attendeeLimit: 1 }), ok: true },
      campaignResponse: { json: () => ({ attendeeLimit: 10, attendeeCount: 0, waitlistAttendeeCount: 0 }), ok: true },
    });
    await updateRSVPButtonState(rsvpBtn);
    expect(rsvpBtn.el.textContent).to.equal('waitlist-cta-text');
  });

  it('shows eventClosed, not toWaitlist, when allowWaitlisting is the string "false" at the limit', async () => {
    sandbox.stub(dictionaryManager, 'getValue').callsFake((key) => key);
    stubFetchByUrl(sandbox, {
      eventResponse: { json: () => ({ allowWaitlisting: 'false', attendeeCount: 1, attendeeLimit: 1 }), ok: true },
    });
    await updateRSVPButtonState(rsvpBtn);
    expect(rsvpBtn.el.textContent).to.equal('event-full-cta-text');
    expect(rsvpBtn.el.classList.contains('disabled')).to.be.true;
  });

  it('uses event capacity when campaign in URL but getCampaign fails', async () => {
    setMetadata('allow-wait-listing', 'false');
    window.history.replaceState({}, '', `${originalHref.split('?')[0]}?campaign=camp-1`);
    stubFetchByUrl(sandbox, {
      eventResponse: {
        json: () => ({
          isFull: true,
          allowWaitlisting: false,
          attendeeCount: 100,
          attendeeLimit: 100,
        }),
        ok: true,
      },
      campaignResponse: { json: () => ({ message: 'Not found' }), ok: false, status: 404 },
    });
    await updateRSVPButtonState(rsvpBtn);
    expect(rsvpBtn.el.classList.contains('disabled')).to.be.true;
  });

  it('uses campaign capacity when campaign in URL and campaign has capacity', async () => {
    setMetadata('allow-wait-listing', 'true');
    window.history.replaceState({}, '', `${originalHref.split('?')[0]}?campaign=camp-1`);
    stubFetchByUrl(sandbox, {
      eventResponse: {
        json: () => ({
          isFull: false,
          allowWaitlisting: true,
          attendeeCount: 50,
          attendeeLimit: 100,
        }),
        ok: true,
      },
      campaignResponse: {
        json: () => ({
          campaignId: 'camp-1',
          attendeeLimit: 100,
          attendeeCount: 50,
          waitlistAttendeeCount: 0,
        }),
        ok: true,
      },
    });
    await updateRSVPButtonState(rsvpBtn);
    expect(rsvpBtn.el.classList.contains('disabled')).to.be.false;
  });

  it('shows toWaitlist when campaign in URL and campaign full and waitlist enabled', async () => {
    setMetadata('allow-wait-listing', 'true');
    window.history.replaceState({}, '', `${originalHref.split('?')[0]}?campaign=camp-1`);
    stubFetchByUrl(sandbox, {
      eventResponse: {
        json: () => ({
          isFull: false,
          allowWaitlisting: true,
          attendeeCount: 50,
          attendeeLimit: 100,
        }),
        ok: true,
      },
      campaignResponse: {
        json: () => ({
          campaignId: 'camp-1',
          attendeeLimit: 100,
          attendeeCount: 100,
          waitlistAttendeeCount: 0,
        }),
        ok: true,
      },
    });
    await updateRSVPButtonState(rsvpBtn);
    expect(rsvpBtn.el.classList.contains('disabled')).to.be.false;
    expect(rsvpBtn.el.getAttribute('tabindex')).to.equal('0');
  });

  it('shows eventClosed when campaign in URL and campaign full and waitlist disabled', async () => {
    setMetadata('allow-wait-listing', 'false');
    window.history.replaceState({}, '', `${originalHref.split('?')[0]}?campaign=camp-1`);
    stubFetchByUrl(sandbox, {
      eventResponse: {
        json: () => ({
          isFull: false,
          allowWaitlisting: false,
          attendeeCount: 50,
          attendeeLimit: 100,
        }),
        ok: true,
      },
      campaignResponse: {
        json: () => ({
          campaignId: 'camp-1',
          attendeeLimit: 100,
          attendeeCount: 100,
          waitlistAttendeeCount: 0,
        }),
        ok: true,
      },
    });
    await updateRSVPButtonState(rsvpBtn);
    expect(rsvpBtn.el.classList.contains('disabled')).to.be.true;
    expect(rsvpBtn.el.getAttribute('tabindex')).to.equal('-1');
  });

  it('falls back to event capacity when campaign in URL but campaign has no attendeeLimit', async () => {
    setMetadata('allow-wait-listing', 'false');
    window.history.replaceState({}, '', `${originalHref.split('?')[0]}?campaign=camp-1`);
    stubFetchByUrl(sandbox, {
      eventResponse: {
        json: () => ({
          isFull: true,
          allowWaitlisting: false,
          attendeeCount: 100,
          attendeeLimit: 100,
        }),
        ok: true,
      },
      campaignResponse: {
        json: () => ({ campaignId: 'camp-1' }),
        ok: true,
      },
    });
    await updateRSVPButtonState(rsvpBtn);
    expect(rsvpBtn.el.classList.contains('disabled')).to.be.true;
  });

  it('ignores invalid campaign ID in URL', async () => {
    setMetadata('allow-wait-listing', 'false');
    window.history.replaceState({}, '', `${originalHref.split('?')[0]}?campaign=<>`);
    stubFetchByUrl(sandbox, {
      eventResponse: {
        json: () => ({
          isFull: true,
          allowWaitlisting: false,
          attendeeCount: 100,
          attendeeLimit: 100,
        }),
        ok: true,
      },
    });
    await updateRSVPButtonState(rsvpBtn);
    expect(rsvpBtn.el.classList.contains('disabled')).to.be.true;
  });

  it('uses event capacity when campaign in URL but user is guest (avoids 403)', async () => {
    setMetadata('allow-wait-listing', 'false');
    window.history.replaceState({}, '', `${originalHref.split('?')[0]}?campaign=camp-1`);
    BlockMediator.set('imsProfile', { account_type: 'guest' });
    let campaignUrlCalled = false;
    sandbox.stub(window, 'fetch').callsFake((url) => {
      if (typeof url === 'string' && url.includes('/campaigns/')) {
        campaignUrlCalled = true;
        return Promise.resolve({ json: () => ({}), ok: false, status: 404 });
      }
      return Promise.resolve({
        json: () => ({
          isFull: true,
          allowWaitlisting: false,
          attendeeCount: 100,
          attendeeLimit: 100,
        }),
        ok: true,
      });
    });
    await updateRSVPButtonState(rsvpBtn);
    expect(rsvpBtn.el.classList.contains('disabled')).to.be.true;
    expect(campaignUrlCalled).to.be.false;
  });
});

describe('signIn', () => {
  let originalAdobeIMS;

  beforeEach(() => {
    originalAdobeIMS = window.adobeIMS;
  });

  afterEach(() => {
    window.adobeIMS = originalAdobeIMS;
  });

  it('calls the signIn method', () => {
    window.adobeIMS = { 
      signIn: () => {},
      getAccessToken: () => ({ token: 'fake-token' })
    };
    const signInSpy = sinon.spy(window.adobeIMS, 'signIn');
    signIn();
    expect(signInSpy.calledOnce).to.be.true;
  });

  it('should log a warning if the signIn method is not available', () => {
    window.lana = { log: () => {} };
    const logSpy = sinon.spy(window.lana, 'log');
    window.adobeIMS = {
      getAccessToken: () => ({ token: 'fake-token' })
    };
    signIn();
    expect(logSpy.calledOnce).to.be.true;
  });
});

describe('validatePageAndRedirect', () => {
  it('should do nothing if no redirection condition is met', async () => {
    const currentLocation = window.location.href;
    await validatePageAndRedirect(LIBS);
    expect(window.location.href).to.equal(currentLocation);
  });
});

describe('updatePictureElement', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <picture>
        <source type="image/webp" srcset="./media_placeholder.png?width=2000&amp;format=webply&amp;optimize=medium" media="(min-width: 600px)">
        <source type="image/webp" srcset="./media_placeholder.png?width=750&amp;format=webply&amp;optimize=medium">
        <source type="image/png" srcset="./media_placeholder.png?width=2000&amp;format=png&amp;optimize=medium" media="(min-width: 600px)">
        <img loading="lazy" alt="" src="./media_placeholder.png?width=750&amp;format=png&amp;optimize=medium" width="600" height="300">
      </picture>
    `;
  });

  it('updates the srcset attribute of a picture element', () => {
    const picture = document.querySelector('picture');
    const img = document.createElement('img');
    img.setAttribute('src', '/mock-image-url.jpg');

    picture.append(img);
    updatePictureElement(img.src, picture, 'alt-text');
    const expectedSrcsetPrefix = `${img.src}?`;
    const sources = picture.querySelectorAll('source');
    sources.forEach((source) => {
      expect(source.srcset.startsWith(expectedSrcsetPrefix)).to.be.true;
    });
  });

  it('should try to parse https://www.adobe.com/ image URLs', () => {
    const picture = document.querySelector('picture');

    updatePictureElement('https://www.adobe.com/mock-image-url.jpg', picture, 'alt-text');
    const sources = picture.querySelectorAll('source');
    sources.forEach((source) => {
      expect(source.srcset.startsWith('/mock-image-url.jpg?')).to.be.true;
    });
  });
});

describe('applyAreaTheme', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = head;
  });

  function setThemeAttribute(name, value) {
    setMetadata('custom-attributes', JSON.stringify([
      { name, values: [{ value }] },
    ]));
  }

  it('does nothing when custom-attributes metadata is absent', () => {
    document.body.innerHTML = '<main><div><div class="foo"></div></div></main>';
    expect(() => applyAreaTheme()).to.not.throw();
    const block = document.querySelector('.foo');
    expect(block.classList.contains('dark')).to.be.false;
    expect(block.classList.contains('light')).to.be.false;
  });

  it('does nothing when custom-attributes metadata is invalid JSON', () => {
    setMetadata('custom-attributes', '{not valid json');
    document.body.innerHTML = '<main><div><div class="foo"></div></div></main>';
    expect(() => applyAreaTheme()).to.not.throw();
    const block = document.querySelector('.foo');
    expect(block.classList.contains('dark')).to.be.false;
    expect(block.classList.contains('light')).to.be.false;
  });

  it('does nothing when there is no theme attribute', () => {
    setMetadata('custom-attributes', JSON.stringify([
      { name: 'other', values: [{ value: 'dark' }] },
    ]));
    document.body.innerHTML = '<main><div><div class="foo"></div></div></main>';
    applyAreaTheme();
    const block = document.querySelector('.foo');
    expect(block.classList.contains('dark')).to.be.false;
  });

  it('does nothing when the theme value is neither dark nor light', () => {
    setThemeAttribute('theme', 'blue');
    document.body.innerHTML = '<main><div><div class="foo"></div></div></main>';
    applyAreaTheme();
    const block = document.querySelector('.foo');
    expect(block.classList.contains('blue')).to.be.false;
    expect(block.classList.contains('dark')).to.be.false;
    expect(block.classList.contains('light')).to.be.false;
  });

  it('applies the dark class to blocks under document via the main selector', () => {
    setThemeAttribute('theme', 'dark');
    document.body.innerHTML = '<main><div><div class="foo"></div></div></main>';
    applyAreaTheme();
    const block = document.querySelector('.foo');
    expect(block.classList.contains('dark')).to.be.true;
  });

  it('applies the light class to blocks under document', () => {
    setThemeAttribute('theme', 'light');
    document.body.innerHTML = '<main><div><div class="foo"></div></div></main>';
    applyAreaTheme();
    const block = document.querySelector('.foo');
    expect(block.classList.contains('light')).to.be.true;
  });

  it('replaces a pre-existing opposite theme class', () => {
    setThemeAttribute('theme', 'light');
    document.body.innerHTML = '<main><div><div class="foo dark"></div></div></main>';
    applyAreaTheme();
    const block = document.querySelector('.foo');
    expect(block.classList.contains('light')).to.be.true;
    expect(block.classList.contains('dark')).to.be.false;
  });

  it('applies the theme class to blocks when area is a specific element', () => {
    setThemeAttribute('theme', 'dark');
    document.body.innerHTML = '<div id="area"><div class="foo"></div></div>';
    const area = document.getElementById('area');
    applyAreaTheme(area);
    const block = area.querySelector('.foo');
    expect(block.classList.contains('dark')).to.be.true;
  });

  it('appends the theme value to an existing style row in section-metadata', () => {
    setThemeAttribute('theme', 'dark');
    document.body.innerHTML = `
      <main><div>
        <div class="section-metadata">
          <div><div>style</div><div>xxl-spacing</div></div>
        </div>
      </div></main>
    `;
    applyAreaTheme();
    const cols = document.querySelectorAll('.section-metadata > div > div');
    expect(cols[1].textContent).to.equal('xxl-spacing, dark');
  });

  it('does not duplicate the theme value in an existing style row', () => {
    setThemeAttribute('theme', 'dark');
    document.body.innerHTML = `
      <main><div>
        <div class="section-metadata">
          <div><div>style</div><div>xxl-spacing, dark</div></div>
        </div>
      </div></main>
    `;
    applyAreaTheme();
    const cols = document.querySelectorAll('.section-metadata > div > div');
    expect(cols[1].textContent).to.equal('xxl-spacing, dark');
  });

  it('creates a new style row in section-metadata when none exists', () => {
    setThemeAttribute('theme', 'dark');
    document.body.innerHTML = `
      <main><div>
        <div class="section-metadata">
          <div><div>other</div><div>value</div></div>
        </div>
      </div></main>
    `;
    applyAreaTheme();
    const rows = document.querySelectorAll('.section-metadata > div');
    const styleRow = Array.from(rows).find(
      (row) => row.querySelectorAll(':scope > div')[0]?.textContent.trim().toLowerCase() === 'style',
    );
    expect(styleRow).to.not.be.undefined;
    expect(styleRow.querySelectorAll(':scope > div')[1].textContent).to.equal('dark');
  });

  it('resolves the theme attribute and value regardless of case or whitespace', () => {
    setThemeAttribute(' Theme ', ' DARK ');
    document.body.innerHTML = '<main><div><div class="foo"></div></div></main>';
    applyAreaTheme();
    const block = document.querySelector('.foo');
    expect(block.classList.contains('dark')).to.be.true;
  });

  it('applies the theme from a real EMC-shaped custom-attributes payload', () => {
    setMetadata('custom-attributes', JSON.stringify([
      {
        name: 'promotionalItems',
        attributeId: '0d433aa1-0a5a-4836-9146-c6a97bdf08bc',
        inputType: 'multi-select',
        label: 'Promotional Items',
        enabled: true,
        values: [
          { valueId: '25506162-aaaa', label: 'Adobe Firefly', value: '/fragments/firefly', ordinal: 0 },
        ],
      },
      {
        name: 'theme',
        attributeId: 'e47464c8-33f8-4e35-bbc8-08b97da80958',
        inputType: 'single-select',
        label: 'Theme',
        enabled: true,
        values: [
          { valueId: '827c5fd5-96e7-4b34-8400-04b9d6e3e5a4', label: 'Light', value: 'light', ordinal: 0 },
        ],
      },
    ]));
    document.body.innerHTML = '<main><div><div class="foo"></div></div></main>';
    applyAreaTheme();
    const block = document.querySelector('.foo');
    expect(block.classList.contains('light')).to.be.true;
  });

  it('still resolves the theme via the legacy `attribute` key', () => {
    setMetadata('custom-attributes', JSON.stringify([
      { attribute: 'theme', values: [{ value: 'dark' }] },
    ]));
    document.body.innerHTML = '<main><div><div class="foo"></div></div></main>';
    applyAreaTheme();
    const block = document.querySelector('.foo');
    expect(block.classList.contains('dark')).to.be.true;
  });

  it('applies a block-scoped theme only to the named block', () => {
    setThemeAttribute('theme', 'dark(blocks:hero-marquee)');
    document.body.innerHTML = `
      <main><div>
        <div class="hero-marquee"></div>
        <div class="profile-cards"></div>
      </div></main>
    `;
    applyAreaTheme();
    expect(document.querySelector('.hero-marquee').classList.contains('dark')).to.be.true;
    expect(document.querySelector('.profile-cards').classList.contains('dark')).to.be.false;
    expect(document.querySelector('.profile-cards').classList.contains('light')).to.be.false;
  });

  it('applies a block-scoped theme to multiple named blocks', () => {
    setThemeAttribute('theme', 'dark(blocks:hero-marquee,profile-cards)');
    document.body.innerHTML = `
      <main><div>
        <div class="hero-marquee"></div>
        <div class="profile-cards"></div>
        <div class="event-agenda"></div>
      </div></main>
    `;
    applyAreaTheme();
    expect(document.querySelector('.hero-marquee').classList.contains('dark')).to.be.true;
    expect(document.querySelector('.profile-cards').classList.contains('dark')).to.be.true;
    expect(document.querySelector('.event-agenda').classList.contains('dark')).to.be.false;
  });

  it('matches block names as exact tokens, not prefixes', () => {
    setThemeAttribute('theme', 'dark(blocks:hero)');
    document.body.innerHTML = `
      <main><div>
        <div class="hero"></div>
        <div class="hero-marquee"></div>
      </div></main>
    `;
    applyAreaTheme();
    expect(document.querySelector('.hero').classList.contains('dark')).to.be.true;
    expect(document.querySelector('.hero-marquee').classList.contains('dark')).to.be.false;
  });

  it('matches block names case-insensitively', () => {
    setThemeAttribute('theme', 'dark(blocks:Hero-Marquee)');
    document.body.innerHTML = '<main><div><div class="hero-marquee"></div></div></main>';
    applyAreaTheme();
    expect(document.querySelector('.hero-marquee').classList.contains('dark')).to.be.true;
  });

  it('applies a block-scoped theme when area is a specific element', () => {
    setThemeAttribute('theme', 'dark(blocks:hero-marquee)');
    document.body.innerHTML = `
      <div id="area">
        <div class="hero-marquee"></div>
        <div class="profile-cards"></div>
      </div>
    `;
    const area = document.getElementById('area');
    applyAreaTheme(area);
    expect(area.querySelector('.hero-marquee').classList.contains('dark')).to.be.true;
    expect(area.querySelector('.profile-cards').classList.contains('dark')).to.be.false;
  });

  it('tolerates whitespace inside the block-scoped syntax', () => {
    setThemeAttribute('theme', ' dark( blocks: hero-marquee , profile-cards ) ');
    document.body.innerHTML = `
      <main><div>
        <div class="hero-marquee"></div>
        <div class="profile-cards"></div>
      </div></main>
    `;
    applyAreaTheme();
    expect(document.querySelector('.hero-marquee').classList.contains('dark')).to.be.true;
    expect(document.querySelector('.profile-cards').classList.contains('dark')).to.be.true;
  });

  it('replaces a pre-existing opposite theme class only on scoped blocks', () => {
    setThemeAttribute('theme', 'light(blocks:hero-marquee)');
    document.body.innerHTML = `
      <main><div>
        <div class="hero-marquee dark"></div>
        <div class="profile-cards dark"></div>
      </div></main>
    `;
    applyAreaTheme();
    expect(document.querySelector('.hero-marquee').classList.contains('light')).to.be.true;
    expect(document.querySelector('.hero-marquee').classList.contains('dark')).to.be.false;
    expect(document.querySelector('.profile-cards').classList.contains('dark')).to.be.true;
  });

  it('does nothing when the block-scoped syntax uses an unsupported keyword', () => {
    setThemeAttribute('theme', 'dark(sections:hero-marquee)');
    document.body.innerHTML = '<main><div><div class="hero-marquee"></div></div></main>';
    applyAreaTheme();
    const block = document.querySelector('.hero-marquee');
    expect(block.classList.contains('dark')).to.be.false;
  });

  it('does nothing when the block-scoped syntax has an empty block list', () => {
    setThemeAttribute('theme', 'dark(blocks:)');
    document.body.innerHTML = '<main><div><div class="hero-marquee"></div></div></main>';
    applyAreaTheme();
    const block = document.querySelector('.hero-marquee');
    expect(block.classList.contains('dark')).to.be.false;
  });

  it('does not sync the section-metadata style row when the theme is block-scoped', () => {
    setThemeAttribute('theme', 'dark(blocks:hero-marquee)');
    document.body.innerHTML = `
      <main><div>
        <div class="hero-marquee"></div>
        <div class="section-metadata">
          <div><div>style</div><div>xxl-spacing</div></div>
        </div>
      </div></main>
    `;
    applyAreaTheme();
    const cols = document.querySelectorAll('.section-metadata > div > div');
    expect(cols[1].textContent).to.equal('xxl-spacing');
  });

  it('applies a positional theme only to the first matching block', () => {
    setThemeAttribute('theme', 'dark(blocks:text[first])');
    document.body.innerHTML = `
      <main><div>
        <div class="text" id="t1"></div>
        <div class="text" id="t2"></div>
      </div></main>
    `;
    applyAreaTheme();
    expect(document.getElementById('t1').classList.contains('dark')).to.be.true;
    expect(document.getElementById('t2').classList.contains('dark')).to.be.false;
  });

  it('applies a positional theme only to the last matching block', () => {
    setThemeAttribute('theme', 'dark(blocks:text[last])');
    document.body.innerHTML = `
      <main><div>
        <div class="text" id="t1"></div>
        <div class="text" id="t2"></div>
      </div></main>
    `;
    applyAreaTheme();
    expect(document.getElementById('t1').classList.contains('dark')).to.be.false;
    expect(document.getElementById('t2').classList.contains('dark')).to.be.true;
  });

  it('applies a positional theme to the block at a 1-based numeric index', () => {
    setThemeAttribute('theme', 'dark(blocks:text[2])');
    document.body.innerHTML = `
      <main><div>
        <div class="text" id="t1"></div>
        <div class="text" id="t2"></div>
        <div class="text" id="t3"></div>
      </div></main>
    `;
    applyAreaTheme();
    expect(document.getElementById('t1').classList.contains('dark')).to.be.false;
    expect(document.getElementById('t2').classList.contains('dark')).to.be.true;
    expect(document.getElementById('t3').classList.contains('dark')).to.be.false;
  });

  it('combines a positional selector with a plain block name', () => {
    setThemeAttribute('theme', 'dark(blocks:text[first],agenda)');
    document.body.innerHTML = `
      <main><div>
        <div class="text" id="t1"></div>
        <div class="text" id="t2"></div>
        <div class="agenda"></div>
      </div></main>
    `;
    applyAreaTheme();
    expect(document.getElementById('t1').classList.contains('dark')).to.be.true;
    expect(document.getElementById('t2').classList.contains('dark')).to.be.false;
    expect(document.querySelector('.agenda').classList.contains('dark')).to.be.true;
  });

  it('silently skips an out-of-range positional selector while applying the rest of the list', () => {
    setThemeAttribute('theme', 'dark(blocks:text[5],agenda)');
    document.body.innerHTML = `
      <main><div>
        <div class="text" id="t1"></div>
        <div class="text" id="t2"></div>
        <div class="agenda"></div>
      </div></main>
    `;
    applyAreaTheme();
    expect(document.getElementById('t1').classList.contains('dark')).to.be.false;
    expect(document.getElementById('t2').classList.contains('dark')).to.be.false;
    expect(document.querySelector('.agenda').classList.contains('dark')).to.be.true;
  });

  it('does nothing when a positional selector keyword is malformed', () => {
    setThemeAttribute('theme', 'dark(blocks:text[foo],agenda)');
    document.body.innerHTML = `
      <main><div>
        <div class="text"></div>
        <div class="agenda"></div>
      </div></main>
    `;
    applyAreaTheme();
    expect(document.querySelector('.text').classList.contains('dark')).to.be.false;
    expect(document.querySelector('.agenda').classList.contains('dark')).to.be.false;
  });

  it('does not sync the section-metadata style row when using a positional selector', () => {
    setThemeAttribute('theme', 'dark(blocks:text[first])');
    document.body.innerHTML = `
      <main><div>
        <div class="text"></div>
        <div class="section-metadata">
          <div><div>style</div><div>xxl-spacing</div></div>
        </div>
      </div></main>
    `;
    applyAreaTheme();
    const cols = document.querySelectorAll('.section-metadata > div > div');
    expect(cols[1].textContent).to.equal('xxl-spacing');
  });

  it('self-heals a stale positional mark when the page-wide first block changes between invocations', () => {
    setThemeAttribute('theme', 'dark(blocks:text[first])');
    document.body.innerHTML = `
      <main><div>
        <div class="text" id="t1"></div>
        <div class="text" id="t2"></div>
      </div></main>
    `;
    applyAreaTheme();
    expect(document.getElementById('t1').classList.contains('dark')).to.be.true;

    const t0 = document.createElement('div');
    t0.className = 'text';
    t0.id = 't0';
    document.querySelector('main > div').prepend(t0);

    applyAreaTheme();

    expect(document.getElementById('t0').classList.contains('dark')).to.be.true;
    expect(document.getElementById('t1').classList.contains('dark')).to.be.false;
    expect(document.getElementById('t2').classList.contains('dark')).to.be.false;
  });

  it('resolves a positional selector against the page-wide block list, ignoring a narrower area boundary', () => {
    setThemeAttribute('theme', 'dark(blocks:text[last])');
    document.body.innerHTML = `
      <main>
        <div id="area"><div class="text" id="t1"></div></div>
        <div><div class="text" id="t2"></div></div>
      </main>
    `;
    const area = document.getElementById('area');
    applyAreaTheme(area);

    expect(document.getElementById('t2').classList.contains('dark')).to.be.true;
    expect(document.getElementById('t1').classList.contains('dark')).to.be.false;
  });

  it("does not let a detached, pre-insertion decoration pass (Milo's fragment.js DOMParser document) leave a stale mark that survives the page-wide revalidation call once the fragment lands live", () => {
    setThemeAttribute('theme', 'dark(blocks:text[first])');
    document.body.innerHTML = `
      <main><div>
        <div class="text" id="t1"></div>
      </div></main>
    `;
    // An earlier page-wide pass (e.g. initial decorateEvent) already marked the real first block.
    applyAreaTheme();
    expect(document.getElementById('t1').classList.contains('dark')).to.be.true;

    // Milo decorates the incoming chrono-box fragment on a detached div, never attached to
    // document, before it's swapped in (see fragment.js).
    const fragmentArea = document.createElement('div');
    const tFrag = document.createElement('div');
    tFrag.className = 'text';
    tFrag.id = 't-frag';
    fragmentArea.append(tFrag);
    applyAreaTheme(fragmentArea);

    // The fragment now lands in the live DOM, after t1.
    document.querySelector('main > div').append(tFrag);

    // chrono-box calls revalidatePageTheme() -> applyAreaTheme() (default/document) once live.
    applyAreaTheme();

    expect(document.getElementById('t1').classList.contains('dark')).to.be.true;
    expect(document.getElementById('t-frag').classList.contains('dark')).to.be.false;
  });

  it('resolves a positional selector against a block nested inside a chrono-box/fragment wrapper', () => {
    // Mirrors the real DOM Milo produces for a loaded fragment: the anchor that triggered
    // loadFragment gets replaced by div.fragment, whose own top-level "section" divs (from
    // the fragment's `body > div` sections) become its direct children — nesting the block
    // several levels below `main > div`, where the plain `main > div > div[class]` selector
    // alone would never reach it.
    setThemeAttribute('theme', 'dark(blocks:text[first])');
    document.body.innerHTML = `
      <main>
        <div>
          <div class="chrono-box">
            <div class="fragment" data-path="/fragments/hero-pre">
              <div>
                <div class="text" id="t-nested"></div>
              </div>
            </div>
          </div>
        </div>
        <div>
          <div class="text" id="t-top-level"></div>
        </div>
      </main>
    `;

    applyAreaTheme();

    expect(document.getElementById('t-nested').classList.contains('dark')).to.be.true;
    expect(document.getElementById('t-top-level').classList.contains('dark')).to.be.false;
  });

  it('resolves a positional selector against a block nested inside a promotional-content fragment wrapper', () => {
    setThemeAttribute('theme', 'dark(blocks:text[first])');
    document.body.innerHTML = `
      <main>
        <div>
          <div class="promotional-content">
            <div class="fragment" data-path="/fragments/product-blade">
              <div>
                <div class="text" id="t-nested"></div>
              </div>
            </div>
          </div>
        </div>
        <div>
          <div class="text" id="t-top-level"></div>
        </div>
      </main>
    `;

    applyAreaTheme();

    expect(document.getElementById('t-nested').classList.contains('dark')).to.be.true;
    expect(document.getElementById('t-top-level').classList.contains('dark')).to.be.false;
  });

  it('does not reach into an unrelated fragment outside chrono-box/promotional-content (e.g. events-form consent)', () => {
    setThemeAttribute('theme', 'dark(blocks:text[first])');
    document.body.innerHTML = `
      <main>
        <div>
          <div class="events-form">
            <div class="fragment" data-path="/fragments/terms-and-conditions">
              <div>
                <div class="text" id="t-unrelated-fragment"></div>
              </div>
            </div>
          </div>
        </div>
        <div>
          <div class="text" id="t-top-level"></div>
        </div>
      </main>
    `;

    applyAreaTheme();

    expect(document.getElementById('t-top-level').classList.contains('dark')).to.be.true;
    expect(document.getElementById('t-unrelated-fragment').classList.contains('dark')).to.be.false;
  });
});

describe('decorateArea', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = head;
  });

  it('loads the shared event-libs stylesheet', () => {
    document.body.innerHTML = '<main><div class="section"></div></main>';
    decorateArea();
    expect(document.getElementById('event-libs-styles')).to.not.be.null;
  });

  it('is idempotent across repeated calls', () => {
    document.body.innerHTML = '<main><div class="section"></div></main>';
    decorateArea();
    decorateArea();
    expect(document.querySelectorAll('#event-libs-styles').length).to.equal(1);
  });
});

describe('getNonProdData', () => {
  it('should return the correct data for non-prod environments', async () => {
    const fetchStub = sinon.stub(window, 'fetch').resolves({
      json: () => ({
        data: [
          { url: '/' },
        ],
      }),
      ok: true,
    });

    const data = await getNonProdData('stage');
    expect(data).to.not.be.null;
    expect(data).to.have.property('url', '/');
    fetchStub.restore();
  });
});

describe('UTC Timestamp to Local DateTime Conversion', () => {
  let originalLana;

  beforeEach(() => {
    // Mock lana for testing
    originalLana = window.lana;
    window.lana = { log: () => {} };
  });

  afterEach(() => {
    window.lana = originalLana;
  });

  it('should convert valid UTC timestamp to local date time string', () => {
    const timestamp = '1759251599990';
    const result = convertUtcTimestampToLocalDateTime(timestamp);
    
    // Should return a formatted date string
    expect(result).to.be.a('string');
    expect(result).to.not.be.empty;
    expect(result).to.match(/\d{4}/); // Should contain a year
    expect(result).to.match(/\d{1,2}:\d{2}/); // Should contain time
  });

  it('should handle numeric timestamp input', () => {
    const timestamp = 1759251599990;
    const result = convertUtcTimestampToLocalDateTime(timestamp);
    
    expect(result).to.be.a('string');
    expect(result).to.not.be.empty;
  });

  it('should return empty string for invalid timestamp', () => {
    const result = convertUtcTimestampToLocalDateTime('invalid');
    expect(result).to.equal('');
  });

  it('should return empty string for null/undefined timestamp', () => {
    expect(convertUtcTimestampToLocalDateTime(null)).to.equal('');
    expect(convertUtcTimestampToLocalDateTime(undefined)).to.equal('');
    expect(convertUtcTimestampToLocalDateTime('')).to.equal('');
  });

  it('should use custom locale when provided', () => {
    const timestamp = '1759251599990';
    const resultEn = convertUtcTimestampToLocalDateTime(timestamp, 'en-US');
    const resultDe = convertUtcTimestampToLocalDateTime(timestamp, 'de-DE');
    
    expect(resultEn).to.be.a('string');
    expect(resultDe).to.be.a('string');
    expect(resultEn).to.not.equal(resultDe); // Different locales should produce different formats
  });

  it('should handle edge case timestamps', () => {
    // Test with current timestamp
    const currentTimestamp = Date.now().toString();
    const result = convertUtcTimestampToLocalDateTime(currentTimestamp);
    expect(result).to.be.a('string');
    expect(result).to.not.be.empty;
  });

  it('should log error for invalid timestamps', () => {
    const logSpy = sinon.spy(window.lana, 'log');
    
    convertUtcTimestampToLocalDateTime('not-a-number');
    expect(logSpy.calledWith(sinon.match(/Invalid timestamp provided/))).to.be.true;

    logSpy.restore();
  });

  it('should omit the timezone abbreviation when hideTimezoneLabel is true', () => {
    const timestamp = '1759251599990';
    const result = convertUtcTimestampToLocalDateTime(timestamp, 'en-US', null, true);

    expect(result).to.be.a('string');
    expect(result).to.not.be.empty;
    expect(result).to.not.match(/[AP]M\s[A-Z]{2,5}$/);
  });

  it('should include the timezone abbreviation when hideTimezoneLabel is false (default)', () => {
    const timestamp = '1759251599990';
    const result = convertUtcTimestampToLocalDateTime(timestamp, 'en-US');

    expect(result).to.match(/[AP]M\s[A-Z]{2,5}$/);
  });
});

describe('Date Range Utilities', () => {
  let originalLana;

  beforeEach(() => {
    // Mock lana for testing
    originalLana = window.lana;
    window.lana = { log: () => {} };
  });

  afterEach(() => {
    window.lana = originalLana;
  });

  describe('areTimestampsOnSameDay', () => {
    it('should return true for timestamps on the same day', () => {
      // Same day, different times
      const startTimestamp = '1759251599990'; // Jan 15, 2025 2:30 PM
      const endTimestamp = '1759255199990';   // Jan 15, 2025 3:30 PM
      
      expect(areTimestampsOnSameDay(startTimestamp, endTimestamp)).to.be.true;
    });

    it('should return false for timestamps on different days', () => {
      // Different days
      const startTimestamp = '1759251599990'; // Jan 15, 2025
      const endTimestamp = '1759337999990';   // Jan 16, 2025
      
      expect(areTimestampsOnSameDay(startTimestamp, endTimestamp)).to.be.false;
    });

    it('should handle numeric timestamps', () => {
      const startTimestamp = 1759251599990;
      const endTimestamp = 1759255199990;
      
      expect(areTimestampsOnSameDay(startTimestamp, endTimestamp)).to.be.true;
    });

    it('should return false for invalid timestamps', () => {
      expect(areTimestampsOnSameDay('invalid', '1759255199990')).to.be.false;
      expect(areTimestampsOnSameDay('1759251599990', 'invalid')).to.be.false;
      expect(areTimestampsOnSameDay(null, '1759255199990')).to.be.false;
      expect(areTimestampsOnSameDay('1759251599990', undefined)).to.be.false;
    });

    it('should handle edge cases around midnight', () => {
      // These are actually the same day, let's use a proper midnight crossing
      const startTimestamp = '1759251599990'; // Jan 15, 2025 11:59 PM
      const endTimestamp = '1759337999990';   // Jan 16, 2025 11:59 PM (next day)
      
      expect(areTimestampsOnSameDay(startTimestamp, endTimestamp)).to.be.false;
    });
  });

  describe('createSmartDateRange', () => {
    it('should return date with time range for same-day events', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';
      
      const result = createSmartDateRange(startTimestamp, endTimestamp, 'en-US');
      
      expect(result).to.be.a('string');
      expect(result).to.include(' - '); // Should contain time range separator
      expect(result).to.match(/\d{4}/); // Should contain a year
      expect(result).to.match(/\d{1,2}:\d{2}/); // Should contain times
      // Pattern should be like "January 15, 2025 2:30 PM - 3:30 PM PST"
    });

    it('should return date range for multi-day events', () => {
      const startTimestamp = '1759251599990'; // Jan 15, 2025
      const endTimestamp = '1759337999990';   // Jan 16, 2025
      
      const result = createSmartDateRange(startTimestamp, endTimestamp, 'en-US');
      
      expect(result).to.be.a('string');
      expect(result).to.include(' - '); // Should contain range separator
      expect(result).to.match(/\d{4}/); // Should contain a year
    });

    it('should handle missing timestamps gracefully', () => {
      expect(createSmartDateRange('', '1759255199990', 'en-US')).to.equal('');
      expect(createSmartDateRange('1759251599990', '', 'en-US')).to.equal('');
      expect(createSmartDateRange(null, '1759255199990', 'en-US')).to.equal('');
      expect(createSmartDateRange('1759251599990', null, 'en-US')).to.equal('');
    });

    it('should use different locales for formatting', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759337999990';
      
      const resultEn = createSmartDateRange(startTimestamp, endTimestamp, 'en-US');
      const resultDe = createSmartDateRange(startTimestamp, endTimestamp, 'de-DE');
      
      expect(resultEn).to.be.a('string');
      expect(resultDe).to.be.a('string');
      expect(resultEn).to.not.equal(resultDe); // Different locales should produce different formats
    });

    it('should handle invalid timestamps gracefully', () => {
      const result = createSmartDateRange('invalid', '1759255199990', 'en-US');
      expect(result).to.equal('');
    });

    it('should omit the timezone abbreviation when hideTimezoneLabel is true', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';

      const result = createSmartDateRange(startTimestamp, endTimestamp, 'en-US', null, true);

      expect(result).to.be.a('string');
      expect(result).to.not.match(/[AP]M\s[A-Z]{2,5}$/);
    });

    it('should include the timezone abbreviation when hideTimezoneLabel is false (default)', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';

      const result = createSmartDateRange(startTimestamp, endTimestamp, 'en-US');

      expect(result).to.match(/[AP]M\s[A-Z]{2,5}$/);
    });
  });

  describe('createTemplatedDateRange', () => {
    it('should format date using template tokens', () => {
      const startTimestamp = '1759251599990'; // Jan 15, 2025
      const endTimestamp = '1759255199990';   // Jan 15, 2025 (1 hour later)
      const template = '{LLL} {dd} | {timeRange} {timeZone}';
      
      const result = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template);
      
      expect(result).to.be.a('string');
      expect(result).to.match(/\w{3} \d{2} \| \d{1,2}:\d{2} [AP]M - \d{1,2}:\d{2} [AP]M \w{3}/); // Pattern like "Jan 15 | 2:30 PM - 3:30 PM PST"
    });

    it('should handle different template formats', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';
      
      const template1 = '{ddd}, {LLL} {dd}';
      const template2 = '{timeRange} {timeZone}';
      const template3 = '{ddd}, {LLL} {dd} | {timeRange} {timeZone}';
      
      const result1 = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template1);
      const result2 = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template2);
      const result3 = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template3);
      
      expect(result1).to.match(/\w{3}, \w{3} \d{2}/); // "Wed, Jan 15"
      expect(result2).to.match(/\d{1,2}:\d{2} [AP]M - \d{1,2}:\d{2} [AP]M \w{3}/); // "2:30 PM - 3:30 PM PST"
      expect(result3).to.include('|'); // Should contain separator
    });

    it('should handle different locales', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';
      const template = '{ddd}, {LLL} {dd}';
      
      const resultEn = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template);
      const resultDe = createTemplatedDateRange(startTimestamp, endTimestamp, 'de-DE', template);
      
      expect(resultEn).to.be.a('string');
      expect(resultDe).to.be.a('string');
      expect(resultEn).to.not.equal(resultDe); // Different locales should produce different formats
    });

    it('should handle missing parameters gracefully', () => {
      expect(createTemplatedDateRange('', '1759255199990', 'en-US', '{LLL} {dd}')).to.equal('');
      expect(createTemplatedDateRange('1759251599990', '', 'en-US', '{LLL} {dd}')).to.equal('');
      expect(createTemplatedDateRange('1759251599990', '1759255199990', 'en-US', '')).to.equal('');
      expect(createTemplatedDateRange('1759251599990', '1759255199990', 'en-US', null)).to.equal('');
    });

    it('should handle invalid timestamps gracefully', () => {
      const template = '{LLL} {dd} | {timeRange} {timeZone}';
      const result = createTemplatedDateRange('invalid', '1759255199990', 'en-US', template);
      expect(result).to.equal('');
    });

    it('should handle numeric timestamps', () => {
      const startTimestamp = 1759251599990;
      const endTimestamp = 1759255199990;
      const template = '{LLL} {dd}';
      
      const result = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template);
      
      expect(result).to.be.a('string');
      expect(result).to.match(/\w{3} \d{2}/); // Should match pattern like "Jan 15"
    });

    it('should handle year tokens (YYYY and YY)', () => {
      const startTimestamp = '1759251599990'; // Jan 15, 2025
      const endTimestamp = '1759255199990';
      
      const templateFull = '{YYYY}-{LLL}-{dd}';
      const templateShort = '{YY}/{LLL}/{dd}';
      
      const resultFull = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', templateFull);
      const resultShort = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', templateShort);
      
      expect(resultFull).to.match(/2025-\w{3}-\d{2}/); // Should match pattern like "2025-Jan-15"
      expect(resultShort).to.match(/25\/\w{3}\/\d{2}/); // Should match pattern like "25/Jan/15"
    });

    it('should handle full year in different templates', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';
      
      const template1 = '{LLL} {dd}, {YYYY}';
      const template2 = '{ddd}, {LLL} {dd}, {YYYY} | {timeRange}';
      
      const result1 = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template1);
      const result2 = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template2);
      
      expect(result1).to.match(/\w{3} \d{2}, 2025/); // "Jan 15, 2025"
      expect(result2).to.include('2025');
      expect(result2).to.include('|');
    });

    it('should handle short year in different locales', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';
      const template = '{dd}/{LLL}/{YY}';
      
      const resultEn = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template);
      const resultDe = createTemplatedDateRange(startTimestamp, endTimestamp, 'de-DE', template);
      
      expect(resultEn).to.be.a('string');
      expect(resultDe).to.be.a('string');
      expect(resultEn).to.include('/25'); // Should contain short year
      expect(resultDe).to.include('/25'); // Should contain short year
    });

    it('should handle full month name token (LLLL)', () => {
      const startTimestamp = '1759251599990'; // Sep 30, 2025
      const endTimestamp = '1759255199990';
      
      const template = '{LLLL} {dd}, {YYYY}';
      
      const result = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template);
      
      expect(result).to.match(/\w+ \d{2}, 2025/); // Should match "September 30, 2025"
      expect(result).to.include('September'); // Full month name
    });

    it('should handle full month name in different locales', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';
      const template = '{LLLL} {dd}, {YYYY}';
      
      const resultEn = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template);
      const resultDe = createTemplatedDateRange(startTimestamp, endTimestamp, 'de-DE', template);
      const resultFr = createTemplatedDateRange(startTimestamp, endTimestamp, 'fr-FR', template);
      
      expect(resultEn).to.be.a('string');
      expect(resultDe).to.be.a('string');
      expect(resultFr).to.be.a('string');
      expect(resultEn).to.include('September'); // English month name
      // Different locales may produce different formats
      expect(resultEn).to.be.a('string').and.not.be.empty;
      expect(resultDe).to.be.a('string').and.not.be.empty;
    });

    it('should handle templates with both short and full month names', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';
      
      const template = '{LLLL} ({LLL})';
      
      const result = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template);
      
      expect(result).to.include('September'); // Full month name
      expect(result).to.include('Sep'); // Short month name
      expect(result).to.match(/\w+ \(\w{3}\)/); // Pattern like "September (Sep)"
    });

    it('should handle verbose templates with all new tokens', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';
      
      const template = '{ddd}, {LLLL} {dd}, {YYYY} from {timeRange} {timeZone}';
      
      const result = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template);
      
      expect(result).to.be.a('string');
      expect(result).to.include('September'); // Full month name
      expect(result).to.include('2025'); // Full year
      expect(result).to.include(' from ');
      expect(result).to.match(/\d{1,2}:\d{2} [AP]M - \d{1,2}:\d{2} [AP]M/); // Time range
    });

    it('should handle full day of week token (dddd)', () => {
      const startTimestamp = '1759251599990'; // Sep 30, 2025 (Tuesday)
      const endTimestamp = '1759255199990';
      
      const template = '{dddd}, {LLLL} {dd}, {YYYY}';
      
      const result = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template);
      
      expect(result).to.be.a('string');
      expect(result).to.include('Tuesday'); // Full day of week
      expect(result).to.include('September'); // Full month name
      expect(result).to.match(/\w+, \w+ \d{2}, 2025/); // Pattern like "Tuesday, September 30, 2025"
    });

    it('should handle full day of week in different locales', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';
      const template = '{dddd}, {LLLL} {dd}, {YYYY}';
      
      const resultEn = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template);
      const resultDe = createTemplatedDateRange(startTimestamp, endTimestamp, 'de-DE', template);
      const resultFr = createTemplatedDateRange(startTimestamp, endTimestamp, 'fr-FR', template);
      const resultEs = createTemplatedDateRange(startTimestamp, endTimestamp, 'es-ES', template);
      
      expect(resultEn).to.be.a('string');
      expect(resultDe).to.be.a('string');
      expect(resultFr).to.be.a('string');
      expect(resultEs).to.be.a('string');
      expect(resultEn).to.include('Tuesday'); // English day name
      // Different locales should produce different day names
      expect(resultEn).to.be.a('string').and.not.be.empty;
      expect(resultDe).to.be.a('string').and.not.be.empty;
      expect(resultFr).to.be.a('string').and.not.be.empty;
    });

    it('should handle templates with both short and full day of week', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';
      
      const template = '{dddd} ({ddd}), {LLL} {dd}';
      
      const result = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template);
      
      expect(result).to.include('Tuesday'); // Full day name
      expect(result).to.include('Tue'); // Short day name
      expect(result).to.match(/\w+ \(\w{3}\), \w{3} \d{2}/); // Pattern like "Tuesday (Tue), Sep 30"
    });

    it('should handle full day of week with time range', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';
      
      const template = '{dddd}, {LLL} {dd} | {timeRange} {timeZone}';
      
      const result = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template);
      
      expect(result).to.be.a('string');
      expect(result).to.include('Tuesday'); // Full day of week
      expect(result).to.include('|');
      expect(result).to.match(/\d{1,2}:\d{2} [AP]M - \d{1,2}:\d{2} [AP]M/); // Time range
    });

    it('should handle ultra verbose templates with all tokens including dddd', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';
      
      const template = '{dddd}, {LLLL} {dd}, {YYYY} at {timeRange} {timeZone}';
      
      const result = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template);
      
      expect(result).to.be.a('string');
      expect(result).to.include('Tuesday'); // Full day of week
      expect(result).to.include('September'); // Full month name
      expect(result).to.include('2025'); // Full year
      expect(result).to.include(' at ');
      expect(result).to.match(/\d{1,2}:\d{2} [AP]M - \d{1,2}:\d{2} [AP]M/); // Time range
    });

    it('should resolve {timeZone} to an empty string when hideTimezoneLabel is true', () => {
      const startTimestamp = '1759251599990';
      const endTimestamp = '1759255199990';
      const template = '{LLL} {dd} | {timeRange} {timeZone}';

      const result = createTemplatedDateRange(startTimestamp, endTimestamp, 'en-US', template, null, true);

      expect(result).to.be.a('string');
      expect(result).to.match(/\w{3} \d{2} \| \d{1,2}:\d{2} [AP]M - \d{1,2}:\d{2} [AP]M\s*$/);
    });
  });
});

describe('Metadata Massaging', () => {
  let originalLana;

  beforeEach(() => {
    // Mock lana for testing
    originalLana = window.lana;
    window.lana = { log: () => {} };
  });

  afterEach(() => {
    window.lana = originalLana;
    // Clean up metadata
    const startMeta = document.head.querySelector('meta[name="local-start-time-millis"]');
    if (startMeta) document.head.removeChild(startMeta);
    const endMeta = document.head.querySelector('meta[name="local-end-time-millis"]');
    if (endMeta) document.head.removeChild(endMeta);
    const templateMeta = document.head.querySelector('meta[name="custom-date-time-format"]');
    if (templateMeta) document.head.removeChild(templateMeta);
    const customAttrsMeta = document.head.querySelector('meta[name="custom-attributes"]');
    if (customAttrsMeta) document.head.removeChild(customAttrsMeta);
    ['time-format', 'time-suffix'].forEach((name) => {
      document.head.querySelector(`meta[name="${name}"]`)?.remove();
    });
  });

  function setHideTimezoneLabelAttribute(value) {
    setMetadata('custom-attributes', JSON.stringify([
      { name: 'hide-timezone-label', values: [{ value }] },
    ]));
  }

  describe('shouldHideTimezoneLabel', () => {
    it('returns false when custom-attributes metadata is absent', () => {
      expect(shouldHideTimezoneLabel()).to.be.false;
    });

    it('returns false when custom-attributes metadata is invalid JSON', () => {
      setMetadata('custom-attributes', '{not valid json');
      expect(shouldHideTimezoneLabel()).to.be.false;
    });

    it('returns false when there is no hide-timezone-label attribute', () => {
      setMetadata('custom-attributes', JSON.stringify([
        { name: 'theme', values: [{ value: 'dark' }] },
      ]));
      expect(shouldHideTimezoneLabel()).to.be.false;
    });

    it('returns true when the hide-timezone-label attribute value is "true"', () => {
      setHideTimezoneLabelAttribute('true');
      expect(shouldHideTimezoneLabel()).to.be.true;
    });

    it('returns false when the hide-timezone-label attribute value is "false"', () => {
      setHideTimezoneLabelAttribute('false');
      expect(shouldHideTimezoneLabel()).to.be.false;
    });

    it('resolves regardless of case or whitespace', () => {
      setMetadata('custom-attributes', JSON.stringify([
        { name: ' Hide-Timezone-Label ', values: [{ value: ' TRUE ' }] },
      ]));
      expect(shouldHideTimezoneLabel()).to.be.true;
    });

    it('still resolves via the legacy `attribute` key', () => {
      setMetadata('custom-attributes', JSON.stringify([
        { attribute: 'hide-timezone-label', values: [{ value: 'true' }] },
      ]));
      expect(shouldHideTimezoneLabel()).to.be.true;
    });

    it('returns false when the attribute is disabled in EMC', () => {
      setMetadata('custom-attributes', JSON.stringify([
        { name: 'hide-timezone-label', enabled: false, values: [{ value: 'true' }] },
      ]));
      expect(shouldHideTimezoneLabel()).to.be.false;
    });

    it('resolves a boolean-typed value the same as the string equivalent', () => {
      setMetadata('custom-attributes', JSON.stringify([
        { name: 'hide-timezone-label', values: [{ value: true }] },
      ]));
      expect(shouldHideTimezoneLabel()).to.be.true;
    });

    it('returns false when values is empty or missing', () => {
      setMetadata('custom-attributes', JSON.stringify([
        { name: 'hide-timezone-label', values: [] },
      ]));
      expect(shouldHideTimezoneLabel()).to.be.false;

      setMetadata('custom-attributes', JSON.stringify([
        { name: 'hide-timezone-label' },
      ]));
      expect(shouldHideTimezoneLabel()).to.be.false;
    });

    it('resolves correctly alongside a theme attribute in the same custom-attributes payload', () => {
      setMetadata('custom-attributes', JSON.stringify([
        { name: 'theme', values: [{ value: 'dark' }] },
        { name: 'hide-timezone-label', values: [{ value: 'true' }] },
      ]));
      expect(shouldHideTimezoneLabel()).to.be.true;

      document.body.innerHTML = '<main><div><div class="foo"></div></div></main>';
      applyAreaTheme();
      expect(document.querySelector('.foo').classList.contains('dark')).to.be.true;
    });
  });

  it('should massage start time metadata', () => {
    // Set up test metadata
    setMetadata('local-start-time-millis', '1759251599990');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Verify the timestamp was converted
    expect(result).to.have.property('user-start-date-time');
    expect(result['user-start-date-time']).to.be.a('string');
    expect(result['user-start-date-time']).to.not.be.empty;
    expect(result['user-start-date-time']).to.match(/\d{4}/); // Should contain a year
  });

  it('should massage end time metadata', () => {
    // Set up test metadata
    setMetadata('local-end-time-millis', '1759251599990');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Verify the timestamp was converted
    expect(result).to.have.property('user-end-date-time');
    expect(result['user-end-date-time']).to.be.a('string');
    expect(result['user-end-date-time']).to.not.be.empty;
  });

  it('should massage multiple metadata fields', () => {
    // Set up test metadata
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Verify both timestamps were converted
    expect(result).to.have.property('user-start-date-time');
    expect(result).to.have.property('user-end-date-time');
    expect(result['user-start-date-time']).to.be.a('string');
    expect(result['user-end-date-time']).to.be.a('string');
  });

  it('should massage smart date range for same-day events', () => {
    // Set up test metadata for same-day event
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Verify smart date range was created
    expect(result).to.have.property('user-event-date-time-range');
    expect(result['user-event-date-time-range']).to.be.a('string');
    expect(result['user-event-date-time-range']).to.include(' - '); // Same day, with time range separator
    expect(result['user-event-date-time-range']).to.match(/\d{1,2}:\d{2}/); // Should contain times
  });

  it('should massage smart date range for multi-day events', () => {
    // Set up test metadata for multi-day event
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759337999990');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Verify smart date range was created
    expect(result).to.have.property('user-event-date-time-range');
    expect(result['user-event-date-time-range']).to.be.a('string');
    expect(result['user-event-date-time-range']).to.include(' - '); // Multi-day, should have range separator
  });

  it('should handle missing timestamps for smart date range', () => {
    // Call massageMetadata without setting any timestamps
    const result = massageMetadata('en-US');

    // Should not have the smart date range for missing timestamps
    expect(result).to.not.have.property('user-event-date-time-range');
  });

  it('should use custom template when provided', () => {
    // Set up test metadata with custom template
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');
    setMetadata('custom-date-time-format', '{LLL} {dd} | {timeRange} {timeZone}');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Verify templated date range was created
    expect(result).to.have.property('user-event-date-time-range');
    expect(result['user-event-date-time-range']).to.be.a('string');
    expect(result['user-event-date-time-range']).to.match(/\w{3} \d{2} \| \d{1,2}:\d{2} [AP]M - \d{1,2}:\d{2} [AP]M \w{3}/);
  });

  it('should render 24h times with the Uhr suffix when time-format and time-suffix are set', () => {
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');
    setMetadata('custom-date-time-format', '{LLL} {dd} | {timeRange}');
    setMetadata('time-format', '24h');
    setMetadata('time-suffix', 'Uhr');

    const result = massageMetadata('de-DE');

    expect(result['user-start-date-time']).to.not.match(/AM|PM/i);
    expect(result['user-end-date-time']).to.match(/\d{2}:\d{2} Uhr/);
    expect(result['user-event-date-time-range']).to.match(/\d{2}:\d{2} - \d{2}:\d{2} Uhr$/);
    expect(result['user-event-date-time-range'].match(/Uhr/g)).to.have.length(1);
  });

  it('should keep 12h output when time-format is not set', () => {
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');
    setMetadata('time-suffix', 'Uhr');

    const result = massageMetadata('en-US');

    expect(result['user-end-date-time']).to.match(/[AP]M/);
    expect(result['user-end-date-time']).to.not.contain('Uhr');
  });

  it('should omit the timezone abbreviation everywhere when the hide-timezone-label custom attribute is true', () => {
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');
    setHideTimezoneLabelAttribute('true');

    const result = massageMetadata('en-US');

    expect(result['user-start-date-time']).to.not.match(/[AP]M\s[A-Z]{2,5}$/);
    expect(result['user-end-date-time']).to.not.match(/[AP]M\s[A-Z]{2,5}$/);
    expect(result['user-event-date-time-range']).to.be.a('string');
    expect(result['user-event-date-time-range']).to.not.match(/[AP]M\s[A-Z]{2,5}$/);
  });

  it('should still show the timezone abbreviation when the hide-timezone-label custom attribute is absent', () => {
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');

    const result = massageMetadata('en-US');

    expect(result['user-start-date-time']).to.match(/[AP]M\s[A-Z]{2,5}$/);
    expect(result['user-event-date-time-range']).to.match(/[AP]M\s[A-Z]{2,5}$/);
  });

  it('should still show the timezone abbreviation when the hide-timezone-label custom attribute is false', () => {
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');
    setHideTimezoneLabelAttribute('false');

    const result = massageMetadata('en-US');

    expect(result['user-start-date-time']).to.match(/[AP]M\s[A-Z]{2,5}$/);
  });

  it('should omit the {timeZone} template token when the hide-timezone-label custom attribute is true', () => {
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');
    setMetadata('custom-date-time-format', '{LLL} {dd} | {timeRange} {timeZone}');
    setHideTimezoneLabelAttribute('true');

    const result = massageMetadata('en-US');

    expect(result['user-event-date-time-range']).to.match(/\w{3} \d{2} \| \d{1,2}:\d{2} [AP]M - \d{1,2}:\d{2} [AP]M\s*$/);
  });

  it('should use custom template with year tokens', () => {
    // Set up test metadata with custom template containing year tokens
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');
    setMetadata('custom-date-time-format', '{LLL} {dd}, {YYYY}');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Verify templated date range was created with year
    expect(result).to.have.property('user-event-date-time-range');
    expect(result['user-event-date-time-range']).to.be.a('string');
    expect(result['user-event-date-time-range']).to.match(/\w{3} \d{2}, 2025/);
  });

  it('should use custom template with full month name token', () => {
    // Set up test metadata with custom template containing full month name
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');
    setMetadata('custom-date-time-format', '{LLLL} {dd}, {YYYY}');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Verify templated date range was created with full month name
    expect(result).to.have.property('user-event-date-time-range');
    expect(result['user-event-date-time-range']).to.be.a('string');
    expect(result['user-event-date-time-range']).to.include('September');
    expect(result['user-event-date-time-range']).to.match(/\w+ \d{2}, 2025/);
  });

  it('should use custom template with all new tokens', () => {
    // Set up test metadata with custom template containing all new tokens
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');
    setMetadata('custom-date-time-format', '{ddd}, {LLLL} {dd}, {YYYY} | {timeRange} {timeZone}');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Verify templated date range was created with all tokens
    expect(result).to.have.property('user-event-date-time-range');
    expect(result['user-event-date-time-range']).to.be.a('string');
    expect(result['user-event-date-time-range']).to.include('September');
    expect(result['user-event-date-time-range']).to.include('2025');
    expect(result['user-event-date-time-range']).to.include('|');
  });

  it('should use custom template with full day of week token', () => {
    // Set up test metadata with custom template containing full day of week
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');
    setMetadata('custom-date-time-format', '{dddd}, {LLLL} {dd}, {YYYY}');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Verify templated date range was created with full day of week
    expect(result).to.have.property('user-event-date-time-range');
    expect(result['user-event-date-time-range']).to.be.a('string');
    expect(result['user-event-date-time-range']).to.include('Tuesday');
    expect(result['user-event-date-time-range']).to.include('September');
    expect(result['user-event-date-time-range']).to.match(/\w+, \w+ \d{2}, 2025/);
  });

  it('should use custom template with full day of week and time range', () => {
    // Set up test metadata with custom template containing full day of week and time
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');
    setMetadata('custom-date-time-format', '{dddd}, {LLL} {dd} | {timeRange} {timeZone}');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Verify templated date range was created with full day of week and time
    expect(result).to.have.property('user-event-date-time-range');
    expect(result['user-event-date-time-range']).to.be.a('string');
    expect(result['user-event-date-time-range']).to.include('Tuesday');
    expect(result['user-event-date-time-range']).to.include('|');
  });

  it('should fallback to smart date range when no custom template', () => {
    // Set up test metadata without custom template
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Verify smart date range was created (fallback behavior)
    expect(result).to.have.property('user-event-date-time-range');
    expect(result['user-event-date-time-range']).to.be.a('string');
    expect(result['user-event-date-time-range']).to.include(' - '); // Same day, with time range separator
    expect(result['user-event-date-time-range']).to.match(/\d{1,2}:\d{2}/); // Should contain times
  });

  it('should use custom locale for formatting', () => {
    // Set up test metadata
    setMetadata('local-start-time-millis', '1759251599990');

    // Call massageMetadata with different locales
    const resultEn = massageMetadata('en-US');
    const resultDe = massageMetadata('de-DE');

    // Both should have the property but with different formatting
    expect(resultEn).to.have.property('user-start-date-time');
    expect(resultDe).to.have.property('user-start-date-time');
    expect(resultEn['user-start-date-time']).to.not.equal(resultDe['user-start-date-time']);
  });

  it('should handle invalid metadata gracefully', () => {
    // Set up test metadata with invalid timestamp
    setMetadata('local-start-time-millis', 'invalid-timestamp');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Should not have the hydrated field for invalid data
    expect(result).to.not.have.property('user-start-date-time');
  });

  it('should log errors for transformation failures', () => {
    // Set up test metadata with invalid timestamp
    setMetadata('local-start-time-millis', 'invalid-timestamp');
    const logSpy = sinon.spy(window.lana, 'log');

    // Call massageMetadata
    massageMetadata('en-US');

    // Should log error for invalid timestamp
    expect(logSpy.calledWith(sinon.match(/Invalid timestamp provided/))).to.be.true;

    logSpy.restore();
  });

  it('should handle transformation errors gracefully', () => {
    // Set up test metadata with invalid timestamp
    setMetadata('local-start-time-millis', 'invalid');

    // Call massageMetadata
    const result = massageMetadata('en-US');

    // Should handle error gracefully
    expect(result).to.be.an('object');
    expect(result).to.not.have.property('user-start-date-time');
  });
});

describe('decorateEvent - Timestamp Integration', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    // Mock lana for testing
    window.lana = { log: () => {} };
  });

  afterEach(() => {
    document.body.removeChild(container);
    // Clean up metadata
    const meta = document.head.querySelector('meta[name="local-start-time-millis"]');
    if (meta) document.head.removeChild(meta);
    const eventIdMeta = document.head.querySelector('meta[name="event-id"]');
    if (eventIdMeta) document.head.removeChild(eventIdMeta);
  });

  it('should hydrate metadata and convert timestamps in decorateEvent', () => {
    // Set up test metadata
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');
    setMetadata('event-id', 'test-event');

    // Create test HTML that uses the converted timestamps
    container.innerHTML = '<p>Event starts: [[user-start-date-time]] and ends: [[user-end-date-time]]</p>';

    // Mock miloDeps
    const miloDeps = {
      getConfig: () => ({ locale: { ietf: 'en-US' } }),
      miloLibs: '/libs',
    };

    // Call decorateEvent
    decorateEvent(container, miloDeps, {});

    // Verify both timestamps were converted and used
    expect(container.textContent).to.not.include('[[');
    expect(container.textContent).to.not.include(']]');
    expect(container.textContent).to.match(/\d{4}/); // Should contain a year
    expect(container.textContent).to.match(/\d{1,2}:\d{2}/); // Should contain time
  });

  it('should massage smart date range in decorateEvent for same-day events', () => {
    // Set up test metadata for same-day event
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759255199990');
    setMetadata('event-id', 'test-event');

    // Create test HTML that uses the smart date range
    container.innerHTML = '<p>Event: [[user-event-date-time-range]]</p>';

    // Mock miloDeps
    const miloDeps = {
      getConfig: () => ({ locale: { ietf: 'en-US' } }),
      miloLibs: '/libs',
    };

    // Call decorateEvent
    decorateEvent(container, miloDeps, {});

    // Verify smart date range was used (should contain time range separator for same day)
    expect(container.textContent).to.not.include('[[');
    expect(container.textContent).to.not.include(']]');
    expect(container.textContent).to.include(' - '); // Same day, with time range separator
    expect(container.textContent).to.match(/\d{4}/); // Should contain a year
    expect(container.textContent).to.match(/\d{1,2}:\d{2}/); // Should contain times
  });

  it('should massage smart date range in decorateEvent for multi-day events', () => {
    // Set up test metadata for multi-day event
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('local-end-time-millis', '1759337999990');
    setMetadata('event-id', 'test-event');

    // Create test HTML that uses the smart date range
    container.innerHTML = '<p>Event: [[user-event-date-time-range]]</p>';

    // Mock miloDeps
    const miloDeps = {
      getConfig: () => ({ locale: { ietf: 'en-US' } }),
      miloLibs: '/libs',
    };

    // Call decorateEvent
    decorateEvent(container, miloDeps, {});

    // Verify smart date range was used (should contain range separator for multi-day)
    expect(container.textContent).to.not.include('[[');
    expect(container.textContent).to.not.include(']]');
    expect(container.textContent).to.include(' - '); // Multi-day, should have range separator
    expect(container.textContent).to.match(/\d{4}/); // Should contain a year
  });

  it('should handle missing local-start-time-millis gracefully', () => {
    // Set up test metadata without timestamp
    setMetadata('event-id', 'test-event');

    // Create test HTML
    container.innerHTML = '<p>Event starts: [[user-start-date-time]]</p>';

    // Mock miloDeps
    const miloDeps = {
      getConfig: () => ({ locale: { ietf: 'en-US' } }),
      miloLibs: '/libs',
    };

    // Call decorateEvent
    decorateEvent(container, miloDeps, {});

    // Should replace placeholder with empty string when no metadata
    expect(container.textContent).to.equal('Event starts: ');
  });

  it('should use locale from config for timestamp conversion', () => {
    // Set up test metadata
    setMetadata('local-start-time-millis', '1759251599990');
    setMetadata('event-id', 'test-event');

    // Create test HTML
    container.innerHTML = '<p>Event starts: [[user-start-date-time]]</p>';

    // Mock miloDeps with German locale
    const miloDeps = {
      getConfig: () => ({ locale: { ietf: 'de-DE' } }),
      miloLibs: '/libs',
    };

    // Call decorateEvent
    decorateEvent(container, miloDeps, {});

    // Verify the timestamp was converted using German locale
    expect(container.textContent).to.not.include('[[');
    expect(container.textContent).to.not.include(']]');
    expect(container.textContent).to.be.a('string');
    expect(container.textContent.length).to.be.greaterThan(0);
  });

  it('should handle invalid timestamp gracefully', () => {
    // Set up test metadata with invalid timestamp
    setMetadata('local-start-time-millis', 'invalid-timestamp');
    setMetadata('event-id', 'test-event');

    // Create test HTML
    container.innerHTML = '<p>Event starts: [[user-start-date-time]]</p>';

    // Mock miloDeps
    const miloDeps = {
      getConfig: () => ({ locale: { ietf: 'en-US' } }),
      miloLibs: '/libs',
    };

    // Call decorateEvent
    decorateEvent(container, miloDeps, {});

    // Should replace placeholder with empty string for invalid timestamp
    expect(container.textContent).to.equal('Event starts: ');
  });
});

describe('decorateEvent - Array Iteration', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    document.body.removeChild(container);
  });

  describe('@array syntax', () => {
    it('should debug META_REG pattern', () => {
      // Test what META_REG captures
      const META_REG = /\[\[(.*?)\]\]/g;
      const testText = 'Contact us: [[@array(contacts),]]';
      const matches = [];
      let match;
      // eslint-disable-next-line no-cond-assign
      while ((match = META_REG.exec(testText)) !== null) {
        matches.push(match);
      }

      console.log('META_REG matches:', matches);
      expect(matches.length).to.be.greaterThan(0);
      expect(matches[0][1]).to.equal('@array(contacts),');
    });

    it('should process @array(contacts) with English commas', () => {
      // Set up test metadata
      setMetadata('contacts', JSON.stringify(['John Doe', 'Jane Smith', 'Bob Johnson']));
      setMetadata('event-id', 'test-event'); // Required for decorateEvent to run

      // Create test HTML with @array syntax
      container.innerHTML = '<p>Contact us: [[@array(contacts),]]</p>';

      // Call decorateEvent
      decorateEvent(container);

      // Verify the result - comma is used exactly as provided
      expect(container.textContent).to.equal('Contact us: John Doe,Jane Smith,Bob Johnson');
    });

    it('should process @array(contacts) with custom separator', () => {
      // Set up test metadata
      setMetadata('contacts', JSON.stringify(['John Doe', 'Jane Smith', 'Bob Johnson']));
      setMetadata('event-id', 'test-event');

      // Create test HTML with custom separator
      container.innerHTML = '<p>Contact us: [[@array(contacts) | ]]</p>';

      // Call decorateEvent
      decorateEvent(container);

      // Verify the result uses custom separator
      expect(container.textContent).to.equal('Contact us: John Doe | Jane Smith | Bob Johnson');
    });

    it('should process @array(contacts) with no separator (defaults to space)', () => {
      // Set up test metadata
      setMetadata('contacts', JSON.stringify(['John Doe', 'Jane Smith', 'Bob Johnson']));
      setMetadata('event-id', 'test-event');

      // Create test HTML with no separator
      container.innerHTML = '<p>Contact us: [[@array(contacts)]]</p>';

      // Call decorateEvent
      decorateEvent(container);

      // Verify the result uses space as default separator
      expect(container.textContent).to.equal('Contact us: John Doe Jane Smith Bob Johnson');
    });

    it('should process @array(contacts) with Japanese separators for comma', () => {
      // Set up test metadata
      setMetadata('contacts', JSON.stringify(['田中太郎', '佐藤花子', '鈴木一郎']));
      setMetadata('event-id', 'test-event');

      // Create test HTML with @array syntax
      container.innerHTML = '<p>連絡先: [[@array(contacts),]]</p>';

      // Call decorateEvent
      decorateEvent(container);

      // Verify the result uses the comma as provided (no locale-specific handling)
      expect(container.textContent).to.equal('連絡先: 田中太郎,佐藤花子,鈴木一郎');
    });

    it('should process @array(contacts) with Chinese separators for comma', () => {
      // Set up test metadata
      setMetadata('contacts', JSON.stringify(['张三', '李四', '王五']));
      setMetadata('event-id', 'test-event');

      // Create test HTML with @array syntax
      container.innerHTML = '<p>联系人: [[@array(contacts),]]</p>';

      // Call decorateEvent
      decorateEvent(container);

      // Verify the result uses the comma as provided (no locale-specific handling)
      expect(container.textContent).to.equal('联系人: 张三,李四,王五');
    });

    it('should handle empty arrays gracefully', () => {
      // Set up test metadata with empty array
      setMetadata('contacts', JSON.stringify([]));
      setMetadata('event-id', 'test-event');

      // Create test HTML with @array syntax
      container.innerHTML = '<p>Contact us: [[@array(contacts),]]</p>';

      // Call decorateEvent
      decorateEvent(container);

      // Verify the result is empty
      expect(container.textContent).to.equal('Contact us: ');
    });

    it('should handle non-array metadata gracefully', () => {
      // Set up test metadata with non-array
      setMetadata('contacts', 'John Doe');
      setMetadata('event-id', 'test-event');

      // Create test HTML with @array syntax
      container.innerHTML = '<p>Contact us: [[@array(contacts),]]</p>';   

      // Call decorateEvent
      decorateEvent(container);

      // Verify the result is empty (non-array returns empty string)
      expect(container.textContent).to.equal('Contact us: ');
    });

    it('should fallback to English commas for unsupported locales', () => {
      // Set up test metadata
      setMetadata('contacts', JSON.stringify(['John Doe', 'Jane Smith']));
      setMetadata('event-id', 'test-event');

      // Create test HTML with @array syntax
      container.innerHTML = '<p>Contact us: [[@array(contacts),]]</p>';

      // Call decorateEvent
      decorateEvent(container);

      // Verify the result uses the comma as provided (no locale-specific handling)
      expect(container.textContent).to.equal('Contact us: John Doe,Jane Smith');
    });

    it('should work with nested metadata paths', () => {
      // Set up test metadata with nested structure
      setMetadata('event-data', JSON.stringify({
        contacts: ['John Doe', 'Jane Smith'],
        other: 'data',
      }));
      setMetadata('event-id', 'test-event');

      // Create test HTML with nested @array syntax
      container.innerHTML = '<p>Contact us: [[@array(event-data.contacts),]]</p>';

      // Call decorateEvent
      decorateEvent(container);

      // Verify the result
      expect(container.textContent).to.equal('Contact us: John Doe,Jane Smith');
    });

    it('should extract object attributes from array', () => {
      // Set up test metadata with array of objects
      setMetadata('speakers', JSON.stringify([
        { name: 'Dr. Alice Brown', title: 'Senior Researcher' },
        { name: 'Prof. Charlie Wilson', title: 'Professor' },
        { name: 'Jane Smith', title: 'Engineer' },
      ]));
      setMetadata('event-id', 'test-event');

      // Create test HTML with attribute extraction
      container.innerHTML = '<p>Speakers: [[@array(speakers.name),]]</p>';

      // Call decorateEvent
      decorateEvent(container);

      // Verify the result extracts the 'name' attribute
      expect(container.textContent).to.equal('Speakers: Dr. Alice Brown,Prof. Charlie Wilson,Jane Smith');
    });

    it('should extract object attributes with custom separator', () => {
      // Set up test metadata with array of objects
      setMetadata('speakers', JSON.stringify([
        { name: 'Dr. Alice Brown', title: 'Senior Researcher' },
        { name: 'Prof. Charlie Wilson', title: 'Professor' },
      ]));
      setMetadata('event-id', 'test-event');

      // Create test HTML with attribute extraction and custom separator
      container.innerHTML = '<p>Speakers: [[@array(speakers.name) | ]]</p>';

      // Call decorateEvent
      decorateEvent(container);

      // Verify the result uses custom separator
      expect(container.textContent).to.equal('Speakers: Dr. Alice Brown | Prof. Charlie Wilson');
    });

    it('should handle nested arrays with object attributes', () => {
      // Set up test metadata with nested structure containing objects
      setMetadata('event-data', JSON.stringify({
        speakers: [
          { name: 'Dr. Alice Brown', title: 'Senior Researcher' },
          { name: 'Prof. Charlie Wilson', title: 'Professor' },
        ],
        other: 'data',
      }));
      setMetadata('event-id', 'test-event');

      // Create test HTML with nested array and attribute extraction
      container.innerHTML = '<p>Speakers: [[@array(event-data.speakers.name),]]</p>';

      // Call decorateEvent
      decorateEvent(container);

      // Verify the result
      expect(container.textContent).to.equal('Speakers: Dr. Alice Brown,Prof. Charlie Wilson');
    });

    it('should handle objects without attribute specification', () => {
      // Set up test metadata with array of objects
      setMetadata('speakers', JSON.stringify([
        { name: 'Dr. Alice Brown', title: 'Senior Researcher' },
        { name: 'Prof. Charlie Wilson', title: 'Professor' },
      ]));
      setMetadata('event-id', 'test-event');

      // Create test HTML without attribute specification
      container.innerHTML = '<p>Speakers: [[@array(speakers),]]</p>';
    
      // Call decorateEvent
      decorateEvent(container);

      // Verify the result converts objects to JSON strings
      expect(container.textContent).to.include('Speakers: {"name":"Dr. Alice Brown","title":"Senior Researcher"},{"name":"Prof. Charlie Wilson","title":"Professor"}');
    });

    it('should handle missing attributes gracefully', () => {
      // Set up test metadata with array of objects
      setMetadata('speakers', JSON.stringify([
        { name: 'Dr. Alice Brown', title: 'Senior Researcher' },
        { name: 'Prof. Charlie Wilson' }, // Missing title
        { title: 'Engineer' }, // Missing name
      ]));
      setMetadata('event-id', 'test-event');

      // Create test HTML with attribute extraction
      container.innerHTML = '<p>Speakers: [[@array(speakers.name),]]</p>';      

      // Call decorateEvent
      decorateEvent(container);

      // Verify the result handles missing attributes
      expect(container.textContent).to.equal('Speakers: Dr. Alice Brown,Prof. Charlie Wilson,');
    });
  });

  describe('processAutoBlockLinks', () => {
    // A present window.mobilerider makes the mobile-rider block's loadScript() short-circuit, so it
    // never injects the real assets.mobilerider.com/player.min.js <script> (disallowed in unit
    // tests). Same stub the mobile-rider block's own test file uses.
    beforeEach(() => { globalThis.mobilerider = { embed: sinon.stub() }; });
    afterEach(() => { delete globalThis.mobilerider; sinon.restore(); });

    it('should add link-block class and call initBlock for selfInit blocks', async () => {
      const parent = document.createElement('div');
      const link = document.createElement('a');
      link.href = 'https://assets.mobilerider.com/embed?videoId=abc123';
      parent.appendChild(link);

      processAutoBlockLinks(parent);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      // Classes are added synchronously before the dynamic import
      expect(link.classList.contains('mobile-rider')).to.be.true;
      expect(link.classList.contains('link-block')).to.be.true;

      // initBlock(link) is confirmed called: handleAnchorElement replaces the <a>
      // with a .mobile-rider div and removes the original anchor from the DOM
      expect(parent.querySelector('.mobile-rider')).to.not.be.null;
      expect(parent.querySelector('a')).to.be.null;
    });

    it('should not throw when Promise.all rejects on a bad import', async () => {
      const parent = document.createElement('div');
      const link = document.createElement('a');
      link.href = 'https://assets.mobilerider.com/embed?videoId=bad';
      parent.appendChild(link);

      // processAutoBlockLinks should not throw even if the dynamic import fails
      expect(() => processAutoBlockLinks(parent)).to.not.throw();
      await new Promise((resolve) => { setTimeout(resolve, 50); });
    });

    it('routes the MR auto-block to the C2 copy on a foundation:c2 page', async () => {
      // The block injects its own CSS from its module path, so the injected
      // link's href reveals which copy (classic vs c2/) actually loaded.
      document.getElementById('mobile-rider-css')?.remove();
      setMetadata('foundation', 'c2');
      try {
        const parent = document.createElement('div');
        const link = document.createElement('a');
        link.href = 'https://assets.mobilerider.com/embed?videoId=c2test';
        parent.appendChild(link);

        processAutoBlockLinks(parent);
        await waitFor(() => document.getElementById('mobile-rider-css'));

        const cssLink = document.getElementById('mobile-rider-css');
        expect(cssLink, 'block CSS injected — the module ran').to.not.be.null;
        expect(cssLink.href, 'loaded from the c2/ path').to.contain('/c2/blocks/mobile-rider/');
      } finally {
        setMetadata('foundation', '');
        document.getElementById('mobile-rider-css')?.remove();
      }
    });

    function encodeSchedule(schedule) {
      return window.btoa(unescape(encodeURIComponent(JSON.stringify(schedule))));
    }

    function buildScheduleMakerLink(org, repo) {
      const schedule = {
        scheduleId: 'test-schedule-id',
        title: 'Test Schedule',
        blocks: [{ fragmentPath: '/fragments/one', title: 'Block One', startDateTime: 1750000000000 }],
      };
      const link = document.createElement('a');
      link.href = `https://da.live/app/${org}/${repo}/tools/da-apps/schedule-maker#schedule=${encodeSchedule(schedule)}`;
      return link;
    }

    it('should stamp data-schedule-repo from the authored org/repo (da-events)', async () => {
      const parent = document.createElement('div');
      const p = document.createElement('p');
      p.appendChild(buildScheduleMakerLink('adobecom', 'da-events'));
      parent.appendChild(p);

      processAutoBlockLinks(parent);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      const chronoBox = parent.querySelector('.chrono-box');
      expect(chronoBox).to.not.be.null;
      expect(chronoBox.getAttribute('data-schedule-repo')).to.equal('adobecom/da-events');
    });

    it('should stamp data-schedule-repo from the authored org/repo (da-events-fg-pink)', async () => {
      const parent = document.createElement('div');
      const p = document.createElement('p');
      p.appendChild(buildScheduleMakerLink('adobecom', 'da-events-fg-pink'));
      parent.appendChild(p);

      processAutoBlockLinks(parent);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      const chronoBox = parent.querySelector('.chrono-box');
      expect(chronoBox).to.not.be.null;
      expect(chronoBox.getAttribute('data-schedule-repo')).to.equal('adobecom/da-events-fg-pink');
    });

    function encodeTecConfig(config) {
      return window.btoa(unescape(encodeURIComponent(JSON.stringify(config))));
    }

    function buildTecHomepageLink(config) {
      const link = document.createElement('a');
      link.href = `https://da.live/app/adobecom/da-events/tools/da-apps/tier-1-event-configurator#tecHomepage=${encodeTecConfig(config)}`;
      return link;
    }

    it('builds an upcoming-sessions div for a homepage-upcoming-sessions link', async () => {
      const parent = document.createElement('div');
      const p = document.createElement('p');
      const config = {
        eventId: 'event-1', configType: 'homepage-upcoming-sessions', heading: 'Upcoming', entries: [{ sessionId: 's1' }],
      };
      p.appendChild(buildTecHomepageLink(config));
      parent.appendChild(p);

      processAutoBlockLinks(parent);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      const block = parent.querySelector('.upcoming-sessions');
      expect(block).to.not.be.null;
      expect(parent.querySelector('.featured-sessions')).to.be.null;
      expect(JSON.parse(block.dataset.upcomingSessionsConfig)).to.deep.equal(config);
    });

    it('builds a featured-sessions div for a homepage-featured-sessions link', async () => {
      const parent = document.createElement('div');
      const p = document.createElement('p');
      const config = {
        eventId: 'event-1', configType: 'homepage-featured-sessions', heading: 'Featured', entries: [{ sessionId: 's1' }],
      };
      p.appendChild(buildTecHomepageLink(config));
      parent.appendChild(p);

      processAutoBlockLinks(parent);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      const block = parent.querySelector('.featured-sessions');
      expect(block).to.not.be.null;
      expect(parent.querySelector('.upcoming-sessions')).to.be.null;
      expect(JSON.parse(block.dataset.featuredSessionsConfig)).to.deep.equal(config);
    });

    it('leaves the link alone when entries is missing/invalid', async () => {
      const parent = document.createElement('div');
      const p = document.createElement('p');
      const link = buildTecHomepageLink({ eventId: 'event-1', configType: 'homepage-upcoming-sessions' });
      p.appendChild(link);
      parent.appendChild(p);

      processAutoBlockLinks(parent);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      expect(parent.querySelector('.upcoming-sessions')).to.be.null;
      expect(parent.querySelector('.featured-sessions')).to.be.null;
      expect(parent.querySelector('a')).to.equal(link);
    });

    // Session Guide and Homepage links now share the consolidated Event Configurator path,
    // so the two auto-blocks are told apart by payload key alone.
    function buildSessionGuideLink(config, { legacy = false } = {}) {
      const encoded = encodeTecConfig(config);
      const path = legacy
        ? 'tools/da-apps/session-guide-configurator'
        : 'tools/da-apps/tier-1-event-configurator';
      const suffix = legacy ? `?sgConfig=${encoded}` : `#sgConfig=${encoded}`;
      const link = document.createElement('a');
      link.href = `https://da.live/app/adobecom/da-events/${path}${suffix}`;
      return link;
    }

    it('builds a sessions-guide div for a #sgConfig= link on the consolidated path', async () => {
      const parent = document.createElement('div');
      const p = document.createElement('p');
      const config = { eventId: 'event-1', surface: 'widget', theme: 'dark' };
      p.appendChild(buildSessionGuideLink(config));
      parent.appendChild(p);

      processAutoBlockLinks(parent);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      const block = parent.querySelector('.sessions-guide');
      expect(block).to.not.be.null;
      // Same path as a Homepage link now — the payload key is what disambiguates.
      expect(parent.querySelector('.upcoming-sessions')).to.be.null;
      expect(parent.querySelector('.featured-sessions')).to.be.null;
      expect(JSON.parse(block.dataset.sessionGuideConfig)).to.deep.equal(config);
    });

    it('builds the full-page variant for a surface:page config', async () => {
      const parent = document.createElement('div');
      const p = document.createElement('p');
      p.appendChild(buildSessionGuideLink({ eventId: 'event-1', surface: 'page' }));
      parent.appendChild(p);

      processAutoBlockLinks(parent);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      expect(parent.querySelector('.sessions-guide-full-page')).to.not.be.null;
    });

    it('still builds a sessions-guide div for a legacy ?sgConfig= link on the old path', async () => {
      const parent = document.createElement('div');
      const p = document.createElement('p');
      const config = { eventId: 'event-1', surface: 'widget' };
      p.appendChild(buildSessionGuideLink(config, { legacy: true }));
      parent.appendChild(p);

      processAutoBlockLinks(parent);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      const block = parent.querySelector('.sessions-guide');
      expect(block).to.not.be.null;
      expect(JSON.parse(block.dataset.sessionGuideConfig)).to.deep.equal(config);
    });

    it('does not treat a Homepage link as a Session Guide config, or vice versa', async () => {
      const parent = document.createElement('div');
      const p = document.createElement('p');
      p.appendChild(buildTecHomepageLink({
        eventId: 'event-1', configType: 'homepage-upcoming-sessions', entries: [{ sessionId: 's1' }],
      }));
      parent.appendChild(p);

      processAutoBlockLinks(parent);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      expect(parent.querySelector('.upcoming-sessions')).to.not.be.null;
      expect(parent.querySelector('.sessions-guide')).to.be.null;
      expect(parent.querySelector('.sessions-guide-full-page')).to.be.null;
    });
  });
});
