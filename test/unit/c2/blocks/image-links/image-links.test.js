import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';
import sinon from 'sinon';
import init from '../../../../../event-libs/v1/c2/blocks/image-links/image-links.js';

const tierBody = await readFile({ path: './mocks/tier.html' });
const tickerBody = await readFile({ path: './mocks/ticker.html' });
const emptyBody = await readFile({ path: './mocks/empty.html' });
const hydratedBody = await readFile({ path: './mocks/hydrated.html' });

function stubReducedMotion(matches) {
  return sinon.stub(window, 'matchMedia').returns({
    matches,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
}

describe('C2 image-links', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  afterEach(() => {
    sinon.restore();
  });

  it('keeps the size variant and renders the title row as a header', () => {
    document.body.innerHTML = tierBody;
    const el = document.querySelector('.image-links');
    init(el);

    expect(el.classList.contains('large')).to.be.true;
    expect(el.querySelector('.image-links-header h2').textContent).to.equal('Diamond');
  });

  it('defaults to the medium size', () => {
    document.body.innerHTML = tickerBody;
    stubReducedMotion(false);
    const el = document.querySelector('.image-links');
    el.classList.remove('ticker');
    init(el);

    expect(el.classList.contains('medium')).to.be.true;
  });

  it('renders one list item per logo and skips empty cells', () => {
    document.body.innerHTML = tierBody;
    const el = document.querySelector('.image-links');
    init(el);

    const items = el.querySelectorAll('ul.image-links-container > li.image-links-item');
    expect(items.length).to.equal(3);
  });

  it('links logos to the authored URL and names the link with the image alt text', () => {
    document.body.innerHTML = tierBody;
    const el = document.querySelector('.image-links');
    init(el);

    const links = el.querySelectorAll('a.image-links-tile');
    expect(links.length).to.equal(2);
    expect(links[0].getAttribute('href')).to.equal('https://partner-a.example');
    expect(links[0].querySelector('img').getAttribute('alt')).to.equal('Partner A');
  });

  it('keeps the authored link attributes (target, rel, title) on the logo tile', () => {
    document.body.innerHTML = hydratedBody;
    init(document.querySelector('.image-links'));
    const tile = document.querySelector('a.image-links-tile');
    expect(tile.getAttribute('href')).to.equal('https://sponsor.example');
    expect(tile.getAttribute('target')).to.equal('_blank');
    expect(tile.getAttribute('rel')).to.equal('noopener noreferrer');
    expect(tile.getAttribute('title')).to.equal('Sponsor A');
    expect(tile.querySelector('img').getAttribute('alt')).to.equal('Sponsor A');
  });

  it('keeps unlinked logos as non-interactive tiles', () => {
    document.body.innerHTML = tierBody;
    const el = document.querySelector('.image-links');
    init(el);

    const unlinked = el.querySelector('span.image-links-tile');
    expect(unlinked).to.exist;
    expect(unlinked.querySelector('img').getAttribute('alt')).to.equal('Partner C');
  });

  it('omits an empty title row', () => {
    document.body.innerHTML = tickerBody;
    stubReducedMotion(false);
    const el = document.querySelector('.image-links');
    init(el);

    expect(el.querySelector('.image-links-header')).to.be.null;
  });

  it('removes the block when there are no logos', () => {
    document.body.innerHTML = emptyBody;
    const el = document.querySelector('.image-links');
    init(el);

    expect(document.querySelector('.image-links')).to.be.null;
  });

  describe('ticker', () => {
    it('adds a hidden copy of the logos for the loop', () => {
      document.body.innerHTML = tickerBody;
      stubReducedMotion(false);
      const el = document.querySelector('.image-links');
      init(el);

      const lists = el.querySelectorAll('.image-links-track > ul.image-links-container');
      expect(lists.length).to.equal(2);
      expect(lists[0].hasAttribute('aria-hidden')).to.be.false;
      expect(lists[1].getAttribute('aria-hidden')).to.equal('true');
    });

    it('toggles pause and play with an accessible button', () => {
      document.body.innerHTML = tickerBody;
      stubReducedMotion(false);
      const el = document.querySelector('.image-links');
      init(el);

      const button = el.querySelector('button.image-links-toggle');
      expect(button.hidden).to.be.false;
      expect(button.getAttribute('aria-pressed')).to.equal('false');
      expect(button.textContent).to.equal('Pause logo animation');

      button.click();
      expect(el.classList.contains('is-paused')).to.be.true;
      expect(button.getAttribute('aria-pressed')).to.equal('true');
      expect(button.textContent).to.equal('Play logo animation');
    });

    it('starts paused and hides the button with reduced motion', () => {
      document.body.innerHTML = tickerBody;
      stubReducedMotion(true);
      const el = document.querySelector('.image-links');
      init(el);

      expect(el.classList.contains('is-paused')).to.be.true;
      expect(el.querySelector('button.image-links-toggle').hidden).to.be.true;
    });
  });
});
