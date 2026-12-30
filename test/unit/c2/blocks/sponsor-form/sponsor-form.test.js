import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { readFile, setViewport } from '@web/test-runner-commands';
import init, { env, FIELDS } from '../../../../../event-libs/v1/c2/blocks/sponsor-form/sponsor-form.js';

const block = () => `
  <div class="sponsor-form">
    <div><div><h2>Sponsorship interest form</h2><p>Please share some contact information.</p></div></div>
    <div><div>endpoint</div><div>https://lead.example/sponsorsummit</div></div>
    <div><div>event-host</div><div>HOSTKEY</div></div>
    <div><div>subscription</div><div>promolist</div></div>
    <div><div>redirect</div><div>/drafts/summit/become-a-sponsor/thank-you</div></div>
    <div><div>consent</div><div><p>The <a href="https://www.adobe.com/privacy/policy.html">Adobe family</a> may keep me informed.</p></div></div>
  </div>`;

const fill = (el, values) => Object.entries(values).forEach(([name, value]) => {
  const c = el.querySelector(`[name="${name}"]`);
  c.value = value;
  c.dispatchEvent(new Event('change', { bubbles: true }));
});
const valid = {
  first_name: 'Jane', last_name: 'Doe', title: 'CMO', email: 'jane@example.com', phone: '555 0100',
  company: 'Example', company_type: 'Agency', how_did_you_hear_about_event: 'Summit website',
};
const submit = async (el) => {
  el.querySelector('button[type="submit"]').click();
  await new Promise((r) => { setTimeout(r, 0); });
};

describe('Sponsor form submission mode', () => {
  it('sends by default only on the production site', () => {
    expect(env.isLive({ hostname: 'business.adobe.com' })).to.be.true;
    ['business.stage.adobe.com', 'forge-replay-preprod.adobe.io', 'main--da-bacom-events--adobecom.aem.page',
      'localhost', 'business.adobe.com.example.org'].forEach((hostname) => {
      expect(env.isLive({ hostname }), hostname).to.be.false;
    });
  });

  it('allows intentional live testing on previews', () => {
    const hostname = 'main--da-bacom-events--adobecom.aem.page';
    expect(env.isLive({ hostname, search: '?sponsor-form=live' })).to.be.true;
    expect(env.isLive({ hostname, search: '?sponsor-form=preview' })).to.be.false;
  });
});

describe('C2 sponsor-form', () => {
  let el;
  let navigate;
  let live;
  beforeEach(() => {
    document.body.innerHTML = block();
    el = document.querySelector('.sponsor-form');
    navigate = sinon.stub(env, 'navigate');
    live = sinon.stub(env, 'isLive').returns(false);
    init(el);
  });
  afterEach(() => sinon.restore());

  it('renders the source fields, the intro, the opt-in and the consent text', () => {
    expect(el.querySelector('.sponsor-form-intro h2').textContent).to.equal('Sponsorship interest form');
    FIELDS.forEach((f) => expect(el.querySelector(`[name="${f.name}"]`), f.name).to.exist);
    expect(el.querySelectorAll('[name="promo_email"]')).to.have.length(2);
    expect(el.querySelector('.sponsor-form-consent a').getAttribute('href')).to.equal('https://www.adobe.com/privacy/policy.html');
    expect(el.querySelector('[name="htitle"]').getAttribute('tabindex')).to.equal('-1');
  });

  it('shows area of expertise only for company types that have one, with their options', () => {
    const area = el.querySelector('.field-area-of-expertise');
    expect(area.hidden).to.be.true;
    fill(el, { company_type: 'Hardware' });
    expect(area.hidden).to.be.false;
    expect([...area.querySelectorAll('option')].map((o) => o.value).filter(Boolean)).to.deep.equal(['Data Storage', 'Displays', 'Laptop', 'Work Station']);
    fill(el, { company_type: 'Staffing' });
    expect(area.hidden).to.be.true;
  });

  it('does not submit with missing required fields and marks them', async () => {
    const fetchStub = sinon.stub(window, 'fetch');
    await submit(el);
    expect(navigate.called).to.be.false;
    expect(fetchStub.called).to.be.false;
    expect(el.querySelector('[name="first_name"]').getAttribute('aria-invalid')).to.equal('true');
    expect(el.querySelector('.field-first-name .sponsor-form-error').hidden).to.be.false;
  });

  it('preview dry run: sends nothing and goes to the thank-you page', async () => {
    const fetchStub = sinon.stub(window, 'fetch');
    fill(el, valid);
    el.querySelector('[name="promo_email"][value="Yes"]').checked = true;
    await submit(el);
    expect(fetchStub.called).to.be.false;
    expect(navigate.calledWith('/drafts/summit/become-a-sponsor/thank-you')).to.be.true;
  });

  it('rejects whitespace-only required fields before making a live request', async () => {
    live.returns(true);
    const fetchStub = sinon.stub(window, 'fetch');
    fill(el, { ...valid, first_name: '   ' });
    el.querySelector('[name="promo_email"][value="No"]').checked = true;
    await submit(el);
    expect(fetchStub.called).to.be.false;
    expect(el.querySelector('[name="first_name"]').getAttribute('aria-invalid')).to.equal('true');
  });

  it('shows an error and does not send anything when the live endpoint is missing', async () => {
    live.returns(true);
    const fetchStub = sinon.stub(window, 'fetch');
    document.body.innerHTML = block().replace('https://lead.example/sponsorsummit', '');
    el = document.querySelector('.sponsor-form');
    init(el);
    fill(el, valid);
    el.querySelector('[name="promo_email"][value="Yes"]').checked = true;
    await submit(el);
    expect(fetchStub.called).to.be.false;
    expect(navigate.called).to.be.false;
    expect(el.querySelector('.sponsor-form-status').hidden).to.be.false;
  });

  it('live: posts the lead as the source does, then subscribes on opt-in and redirects', async () => {
    live.returns(true);
    const fetchStub = sinon.stub(window, 'fetch');
    fetchStub.onFirstCall().resolves(new Response('{"eventhost":"HOSTKEY"}', { status: 200 }));
    fetchStub.onSecondCall().resolves(new Response('{"successful":true}', { status: 200 }));
    fill(el, { ...valid, company_type: 'Agency' });
    fill(el, { area_of_expertise: 'Design' });
    el.querySelector('[name="promo_email"][value="Yes"]').checked = true;
    await submit(el);
    await new Promise((r) => { setTimeout(r, 0); });
    expect(fetchStub.secondCall.args[0]).to.equal('https://www.adobe.com/api2/subscribe_v1');
    const sub = JSON.parse(fetchStub.secondCall.args[1].body);
    expect(sub).to.include({ email: 'jane@example.com', sname: 'promolist' });
    expect(sub.consent_notice).to.contain('Adobe family');
    expect(fetchStub.firstCall.args[0]).to.equal('https://lead.example/sponsorsummit');
    const lead = Object.fromEntries(fetchStub.firstCall.args[1].body);
    expect(lead).to.deep.equal({
      eventhost: 'HOSTKEY', first_name: 'Jane', last_name: 'Doe', title: 'CMO', email: 'jane@example.com', phone: '555 0100',
      company: 'Example', company_type: 'Agency', area_of_expertise: 'Design', how_did_you_hear_about_event: 'Summit website',
      referral_name: '', promo_email: 'Yes',
    });
    expect(navigate.calledWith('/drafts/summit/become-a-sponsor/thank-you')).to.be.true;
  });

  it('live: no opt-in call without opt-in; an unexpected response shows the error', async () => {
    live.returns(true);
    const fetchStub = sinon.stub(window, 'fetch').resolves(new Response('{}', { status: 200 }));
    fill(el, valid);
    el.querySelector('[name="promo_email"][value="No"]').checked = true;
    await submit(el);
    await new Promise((r) => { setTimeout(r, 0); });
    expect(fetchStub.callCount).to.equal(1);
    expect(navigate.called).to.be.false;
    expect(el.querySelector('.sponsor-form-status').hidden).to.be.false;
  });

  describe('live: slow or failing requests', () => {
    const LEAD_OK = () => new Response('{"eventhost":"HOSTKEY"}', { status: 200 });
    // Never answers, but rejects when aborted, as a real request does.
    const hang = (url, { signal }) => new Promise((resolve, reject) => {
      signal?.addEventListener('abort', () => reject(signal.reason));
    });
    // Answers right away, but its body never arrives.
    const stall = async (url, options) => ({ ok: true, json: () => hang(url, options) });
    const optIn = () => {
      live.returns(true);
      fill(el, valid);
      el.querySelector('[name="promo_email"][value="Yes"]').checked = true;
    };
    let clock;

    beforeEach(() => { clock = sinon.useFakeTimers(); });

    [
      ['hangs', hang],
      ['fails', () => Promise.reject(new TypeError('Failed to fetch'))],
      ['is rejected', async () => new Response('', { status: 500 })],
    ].forEach(([what, answer]) => it(`sends the lead and redirects when the newsletter request ${what}`, async () => {
      const fetchStub = sinon.stub(window, 'fetch').callsFake((url, options) => (
        url === 'https://lead.example/sponsorsummit' ? Promise.resolve(LEAD_OK()) : answer(url, options)));
      optIn();
      el.querySelector('button[type="submit"]').click();
      await clock.tickAsync(5000);
      expect(fetchStub.args.map(([url]) => url)).to.deep.equal(['https://lead.example/sponsorsummit', 'https://www.adobe.com/api2/subscribe_v1']);
      expect(navigate.calledOnceWith('/drafts/summit/become-a-sponsor/thank-you')).to.be.true;
      expect(el.querySelector('.sponsor-form-status').hidden).to.be.true;
    }));

    it('sends the lead once when the visitor clicks again while the next page loads, and allows it after going back', async () => {
      const fetchStub = sinon.stub(window, 'fetch').callsFake(async () => LEAD_OK());
      optIn();
      const button = el.querySelector('button[type="submit"]');
      button.click();
      await clock.tickAsync(100);
      expect(navigate.calledOnce).to.be.true;
      button.click();
      await clock.tickAsync(100);
      expect(fetchStub.args.filter(([url]) => url === 'https://lead.example/sponsorsummit')).to.have.length(1);
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
      expect(button.disabled).to.be.false;
    });

    [['hangs', hang], ['answers but never finishes', stall]].forEach(([what, answer]) => it(`shows the error and allows another try when the lead request ${what}, without subscribing`, async () => {
      const fetchStub = sinon.stub(window, 'fetch').callsFake(answer);
      optIn();
      const button = el.querySelector('button[type="submit"]');
      button.click();
      await clock.tickAsync(29000);
      expect(button.disabled).to.be.true;
      await clock.tickAsync(1000);
      expect(button.disabled).to.be.false;
      expect(el.querySelector('.sponsor-form-status').hidden).to.be.false;
      expect(navigate.called).to.be.false;
      expect(fetchStub.callCount).to.equal(1);
    }));
  });

  it('a filled honeypot (bot) submits nothing', async () => {
    live.returns(true);
    const fetchStub = sinon.stub(window, 'fetch');
    fill(el, valid);
    el.querySelector('[name="promo_email"][value="No"]').checked = true;
    el.querySelector('[name="htitle"]').value = 'bot';
    await submit(el);
    expect(fetchStub.called).to.be.false;
    expect(navigate.called).to.be.false;
  });

  describe('layout options', () => {
    let style;
    before(async () => {
      style = document.createElement('style');
      style.textContent = await readFile({ path: '../../../../../event-libs/v1/c2/blocks/sponsor-form/sponsor-form.css' });
      document.head.append(style);
    });
    after(async () => {
      style.remove();
      await setViewport({ width: 800, height: 600 });
    });

    it('panel: a light grey panel with rounded corners and the live padding', async () => {
      await setViewport({ width: 1440, height: 900 });
      el.classList.add('panel');
      const cs = getComputedStyle(el);
      expect(cs.backgroundColor).to.equal('rgb(248, 248, 248)');
      expect(cs.borderTopLeftRadius).to.equal('24px');
      expect(cs.paddingTop).to.equal('58px');
      await setViewport({ width: 375, height: 800 });
      expect(getComputedStyle(el).paddingTop).to.equal('40px');
    });

    it('in a two-up section: one field per row and a left-aligned intro', async () => {
      await setViewport({ width: 1440, height: 900 });
      const section = document.createElement('div');
      section.className = 'two-up';
      el.before(section);
      section.append(el);
      expect(getComputedStyle(el.querySelector('.sponsor-form-form')).gridTemplateColumns.split(' ')).to.have.length(1);
      expect(getComputedStyle(el.querySelector('.sponsor-form-intro')).textAlign).to.equal('start');
    });
  });
});
