import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';
import sinon from 'sinon';
import init, {
  columnOffsets, scrollProgress, TRAVEL,
} from '../../../../../event-libs/v1/c2/blocks/quote-mosaic/quote-mosaic.js';

const body = await readFile({ path: './mocks/mosaic.html' });

function stubMotion(matches) {
  return sinon.stub(window, 'matchMedia').returns({
    matches,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
}

describe('C2 quote-mosaic', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = body;
  });

  afterEach(() => {
    sinon.restore();
  });

  it('builds the quote with a hanging opening mark and the attribution', () => {
    stubMotion(false);
    const el = document.querySelector('.quote-mosaic');
    init(el);
    const quote = el.querySelector('blockquote.quote-mosaic-text');
    expect(quote.querySelector('.quote-mosaic-open').textContent).to.equal('“');
    expect(quote.textContent).to.equal('“Inspired by the experience and it\'s already impacting what’s next!”');
    expect(el.querySelector('figcaption').textContent).to.equal('– Adobe Summit 2026 attendee');
  });

  it('builds three decorative columns, each repeating its first photo', () => {
    stubMotion(false);
    const el = document.querySelector('.quote-mosaic');
    init(el);
    const columns = el.querySelectorAll('.quote-mosaic-column');
    expect(columns).to.have.lengthOf(3);
    expect(el.querySelector('.quote-mosaic-columns').getAttribute('aria-hidden')).to.equal('true');
    columns.forEach((col) => {
      expect(col.querySelectorAll('.quote-mosaic-tile')).to.have.lengthOf(4);
      expect(col.querySelector('.quote-mosaic-tile.repeat')).to.exist;
    });
    expect([...el.querySelectorAll('img')].every((img) => img.alt === '')).to.equal(true);
  });

  it('moves the columns with scroll progress like the source', () => {
    expect(columnOffsets(0)).to.deep.equal([0, -TRAVEL, 109.2]);
    expect(columnOffsets(1)).to.deep.equal([-TRAVEL, 0, 109.2 - TRAVEL]);
    expect(columnOffsets(2)).to.deep.equal(columnOffsets(1));
    expect(scrollProgress({ top: 900, height: 934 }, 900)).to.equal(0);
    expect(scrollProgress({ top: -934, height: 934 }, 900)).to.equal(1);
  });

  it('leaves the columns static without the motion query (mobile or reduced motion)', () => {
    stubMotion(false);
    const el = document.querySelector('.quote-mosaic');
    init(el);
    el.querySelectorAll('.quote-mosaic-column').forEach((col) => {
      expect(col.style.transform).to.equal('');
    });
  });

  it('positions the columns when motion is allowed', () => {
    stubMotion(true);
    const el = document.querySelector('.quote-mosaic');
    init(el);
    const transforms = [...el.querySelectorAll('.quote-mosaic-column')].map((c) => c.style.transform);
    expect(transforms.every((t) => t.startsWith('translate3d(0'))).to.equal(true);
  });

  it('releases its listeners and reads no layout once the block is removed', () => {
    stubMotion(true);
    const el = document.querySelector('.quote-mosaic');
    init(el);
    const rect = sinon.spy(el, 'getBoundingClientRect');
    const abort = sinon.spy(AbortController.prototype, 'abort');
    el.remove();

    window.dispatchEvent(new Event('resize'));
    const aborts = abort.callCount;
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('scroll'));

    expect(rect.called).to.equal(false);
    expect(aborts).to.be.above(0);
    expect(abort.callCount).to.equal(aborts);
  });

  it('slides the quote in the first time the block comes into view', () => {
    stubMotion(false);
    let callback;
    const disconnect = sinon.spy();
    sinon.stub(window, 'IntersectionObserver').callsFake((cb) => {
      callback = cb;
      return { observe: () => {}, disconnect, unobserve: () => {} };
    });
    const el = document.querySelector('.quote-mosaic');
    init(el);
    expect(el.classList.contains('has-slide-in')).to.equal(true);
    expect(el.classList.contains('is-in-view')).to.equal(false);
    callback([{ isIntersecting: false }], { disconnect });
    expect(el.classList.contains('is-in-view')).to.equal(false);
    callback([{ isIntersecting: true }], { disconnect });
    expect(el.classList.contains('is-in-view')).to.equal(true);
    expect(disconnect.called).to.equal(true);
  });
});
