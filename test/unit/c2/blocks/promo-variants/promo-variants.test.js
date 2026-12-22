import { expect } from '@esm-bundle/chai';
import init from '../../../../../event-libs/v1/c2/blocks/promo-variants/promo-variants.js';

const page = () => `
  <div class="section">
    <div class="rich-content" data-block-status="loaded"><div><div>
      <p class="eyebrow">Pricing</p>
      <h1>Early Bird pricing available until December 31.</h1>
      <p>Save US$400 on a full conference in-person pass and pay just $1,895.</p>
      <p class="action-area"><a class="con-button" href="https://reg.example">Register now</a></p>
    </div></div></div>
    <div class="promo-variants">
      <div><div>tapa</div><div>Register by December 31 and save.</div><div><p>Save $600 with promo code S27TAPA. <a href="/fragments/pricing/terms-tapa#terms-tapa">Terms ›</a></p></div></div>
      <div><div>mailing</div><div>Register by December 31 and save.</div><div>Save $600 with promo code S27ML.</div></div>
    </div>
  </div>`;

describe('C2 promo-variants', () => {
  const setHash = (h) => window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${h}`);
  afterEach(() => { setHash(''); document.body.innerHTML = ''; });

  it('without a matching hash keeps the default hero and removes itself', () => {
    document.body.innerHTML = page();
    init(document.querySelector('.promo-variants'));
    expect(document.querySelector('h1').textContent).to.equal('Early Bird pricing available until December 31.');
    expect(document.querySelector('.promo-variants')).to.equal(null);
  });

  it('keeps the default hero when a URL contains a malformed hash', () => {
    setHash('#%not-a-valid-escape');
    document.body.innerHTML = page();
    init(document.querySelector('.promo-variants'));
    expect(document.querySelector('h1').textContent).to.equal('Early Bird pricing available until December 31.');
    expect(document.querySelector('.promo-variants')).to.equal(null);
  });

  it('#tapa swaps the heading and description, keeping links, the eyebrow and the button', () => {
    setHash('#tapa');
    document.body.innerHTML = page();
    init(document.querySelector('.promo-variants'));
    expect(document.querySelector('h1').textContent).to.equal('Register by December 31 and save.');
    const description = document.querySelector('h1').nextElementSibling;
    expect(description.textContent).to.contain('S27TAPA');
    expect(description.querySelector('a').getAttribute('href')).to.equal('/fragments/pricing/terms-tapa#terms-tapa');
    expect(document.querySelector('.eyebrow').textContent).to.equal('Pricing');
    expect(document.querySelector('.action-area a').textContent).to.equal('Register now');
  });

  it('#mailing uses its row (description given as plain text)', () => {
    setHash('#mailing');
    document.body.innerHTML = page();
    init(document.querySelector('.promo-variants'));
    expect(document.querySelector('h1').nextElementSibling.textContent).to.equal('Save $600 with promo code S27ML.');
  });

  it('waits for the hero Rich Content to finish loading before swapping', async () => {
    setHash('#tapa');
    document.body.innerHTML = page();
    const rc = document.querySelector('.rich-content');
    rc.setAttribute('data-block-status', 'loading');
    init(document.querySelector('.promo-variants'));
    expect(document.querySelector('h1').textContent).to.equal('Early Bird pricing available until December 31.');
    rc.setAttribute('data-block-status', 'loaded');
    await new Promise((resolve) => { setTimeout(resolve, 0); });
    expect(document.querySelector('h1').textContent).to.equal('Register by December 31 and save.');
  });
});
