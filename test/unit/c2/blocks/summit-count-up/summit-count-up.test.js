import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';
import sinon from 'sinon';
import init, { parseStat, formatStat, countUp } from '../../../../../event-libs/v1/c2/blocks/summit-count-up/summit-count-up.js';

const statsBody = await readFile({ path: './mocks/stats.html' });

function stubReducedMotion(matches) {
  return sinon.stub(window, 'matchMedia').returns({
    matches,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
}

describe('C2 summit-count-up', () => {
  let observers;
  let frames;
  // Animation frames are driven by the test (headless Chrome does not run requestAnimationFrame
  // in background tabs, e.g. when the suite runs several files at once): tick(t) runs the queued
  // frames at time t (ms since the count started).
  const tick = (t) => frames.splice(0).forEach((cb) => cb(t));

  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = statsBody;
    frames = [];
    sinon.stub(window, 'requestAnimationFrame').callsFake((cb) => frames.push(cb));
    sinon.stub(performance, 'now').returns(0);
    observers = [];
    sinon.stub(window, 'IntersectionObserver').callsFake((callback) => {
      const observer = { callback, observe: sinon.spy(), disconnect: sinon.spy() };
      observers.push(observer);
      return observer;
    });
  });

  afterEach(() => {
    sinon.restore();
  });

  it('parses the number and keeps the text around it', () => {
    expect(parseStat('95%')).to.include({ prefix: '', value: 95, suffix: '%', decimals: 0, grouped: false });
    expect(parseStat('$1,200+')).to.include({ prefix: '$', value: 1200, suffix: '+', grouped: true });
    expect(parseStat('4.5x')).to.include({ value: 4.5, decimals: 1, suffix: 'x' });
    expect(parseStat('Keynotes')).to.equal(null);
  });

  it('formats intermediate values like the authored number', () => {
    expect(formatStat(parseStat('95%'), 42)).to.equal('42%');
    expect(formatStat(parseStat('1,200+'), 1200)).to.equal('1,200+');
    expect(formatStat(parseStat('4.5x'), 0)).to.equal('0.0x');
  });

  it('counts a heading up to its authored value and restores it', async () => {
    const h = document.querySelector('h3');
    const done = countUp(h, parseStat('95%'), 30);
    expect(h.textContent).to.equal('0%');
    expect(h.getAttribute('aria-label')).to.equal('95%');
    tick(15);
    expect(h.textContent).to.equal('47%');
    tick(30);
    await done;
    expect(h.textContent).to.equal('95%');
    expect(h.hasAttribute('aria-label')).to.equal(false);
  });

  it('hides itself and counts each number when it comes into view', () => {
    stubReducedMotion(false);
    const el = document.querySelector('.summit-count-up');
    init(el);
    expect(el.hidden).to.equal(true);
    expect(observers).to.have.lengthOf(1);

    const [first, second, other] = document.querySelectorAll('h3');
    expect(observers[0].observe.calledWith(first)).to.equal(true);
    expect(observers[0].observe.calledWith(second)).to.equal(true);
    expect(observers[0].observe.calledWith(other)).to.equal(false);

    observers[0].callback([{ target: first, isIntersecting: false }]);
    expect(first.textContent).to.equal('95%');

    observers[0].callback([{ target: first, isIntersecting: true }, { target: second, isIntersecting: true }]);
    expect(first.textContent).to.equal('0%');
    expect(second.textContent).to.equal('0+');
    expect(other.textContent).to.equal('Keynotes');
    expect(observers[0].disconnect.called).to.equal(false);
  });

  it('counts again every time a number comes back into view', async () => {
    const h = document.querySelector('h3');
    const stat = parseStat('95%');
    const first = countUp(h, stat, 20);
    tick(20);
    await first;
    expect(h.textContent).to.equal('95%');
    const again = countUp(h, stat, 20);
    expect(h.textContent).to.equal('0%');
    tick(10);
    expect(h.textContent).to.equal('47%');
    tick(20);
    await again;
    expect(h.textContent).to.equal('95%');
  });

  it('a restart replaces a count still running', async () => {
    const h = document.querySelector('h3');
    const stat = parseStat('95%');
    const first = countUp(h, stat, 1000);
    const second = countUp(h, stat, 20);
    tick(20);
    await Promise.all([first, second]);
    expect(h.textContent).to.equal('95%');
    expect(h.hasAttribute('aria-label')).to.equal(false);
    expect(frames).to.have.lengthOf(0);
  });

  it('leaves the authored numbers alone with reduced motion', () => {
    stubReducedMotion(true);
    const el = document.querySelector('.summit-count-up');
    init(el);
    expect(el.hidden).to.equal(true);
    expect(observers).to.have.lengthOf(0);
    expect(document.querySelector('h3').textContent).to.equal('95%');
  });
});
