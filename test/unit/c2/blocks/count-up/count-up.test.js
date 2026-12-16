import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';
import sinon from 'sinon';
import init, { parseStat, formatStat, countUp } from '../../../../../event-libs/v1/c2/blocks/count-up/count-up.js';

const statsBody = await readFile({ path: './mocks/stats.html' });
const undecoratedBody = await readFile({ path: './mocks/undecorated.html' });
// the number on screen (the counting span once a count has started)
const shown = (h) => (h.querySelector('.count-up-number') || h).textContent;

function stubReducedMotion(matches) {
  return sinon.stub(window, 'matchMedia').returns({
    matches,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
}

describe('C2 count-up', () => {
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
    expect(shown(h)).to.equal('0%');
    // assistive tech reads the final value; the counting number is hidden from it
    expect(h.querySelector('.count-up-label').textContent).to.equal('95%');
    expect(h.querySelector('.count-up-number').getAttribute('aria-hidden')).to.equal('true');
    tick(15);
    expect(shown(h)).to.equal('47%');
    tick(30);
    await done;
    expect(shown(h)).to.equal('95%');
    expect(h.querySelector('.count-up-label').textContent).to.equal('95%');
  });

  it('hides itself and counts each number when it comes into view', () => {
    stubReducedMotion(false);
    const el = document.querySelector('.count-up');
    init(el);
    expect(el.hidden).to.equal(true);
    expect(observers).to.have.lengthOf(1);

    const [first, second, other] = document.querySelectorAll('h3');
    expect(observers[0].observe.calledWith(first)).to.equal(true);
    expect(observers[0].observe.calledWith(second)).to.equal(true);
    expect(observers[0].observe.calledWith(other)).to.equal(false);

    observers[0].callback([{ target: first, isIntersecting: false }]);
    expect(shown(first)).to.equal('95%');

    observers[0].callback([{ target: first, isIntersecting: true }, { target: second, isIntersecting: true }]);
    expect(shown(first)).to.equal('0%');
    expect(shown(second)).to.equal('0+');
    expect(other.textContent).to.equal('Keynotes');
    expect(observers[0].disconnect.called).to.equal(false);
  });

  it('counts again every time a number comes back into view', async () => {
    const h = document.querySelector('h3');
    const stat = parseStat('95%');
    const first = countUp(h, stat, 20);
    tick(20);
    await first;
    expect(shown(h)).to.equal('95%');
    const again = countUp(h, stat, 20);
    expect(shown(h)).to.equal('0%');
    tick(10);
    expect(shown(h)).to.equal('47%');
    tick(20);
    await again;
    expect(shown(h)).to.equal('95%');
  });

  it('a restart replaces a count still running', async () => {
    const h = document.querySelector('h3');
    const stat = parseStat('95%');
    const first = countUp(h, stat, 1000);
    const second = countUp(h, stat, 20);
    tick(20);
    await Promise.all([first, second]);
    expect(shown(h)).to.equal('95%');
    expect(h.querySelector('.count-up-label').textContent).to.equal('95%');
    expect(frames).to.have.lengthOf(0);
  });

  it('leaves the authored numbers alone with reduced motion', () => {
    stubReducedMotion(true);
    const el = document.querySelector('.count-up');
    init(el);
    expect(el.hidden).to.equal(true);
    expect(observers).to.have.lengthOf(0);
    expect(document.querySelector('h3').textContent).to.equal('95%');
  });

  it('finds stats on base-cards that Milo has not decorated yet', () => {
    stubReducedMotion(false);
    document.body.innerHTML = undecoratedBody;
    init(document.querySelector('.count-up'));
    const [first, second] = document.querySelectorAll('h3');
    expect(observers[0].observe.calledWith(first)).to.equal(true);
    expect(observers[0].observe.calledWith(second)).to.equal(true);
    observers[0].callback([{ target: first, isIntersecting: true }]);
    expect(shown(first)).to.equal('0%');
  });

  it('scans again when the stat cards appear after Count Up', async () => {
    stubReducedMotion(false);
    document.body.innerHTML = '<div class="section four-up"><div class="count-up"><div><div></div></div></div></div>';
    const section = document.querySelector('.section');
    init(section.querySelector('.count-up'));
    expect(observers[0].observe.called).to.equal(false);
    section.insertAdjacentHTML('afterbegin', '<div class="base-card heading-super"><div><div><h3>94%</h3></div><div></div></div></div>');
    await new Promise((resolve) => { setTimeout(resolve, 0); });
    expect(observers[0].observe.calledWith(section.querySelector('h3'))).to.equal(true);
  });
});
