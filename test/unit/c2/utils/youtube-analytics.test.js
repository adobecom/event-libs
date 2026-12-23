import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';

const MODULE = '../../../../event-libs/v1/c2/utils/youtube-analytics.js?';
let counter = 0;

// The module logs a missing Launch once per page, so each test imports a fresh copy.
async function freshModule() {
  counter += 1;
  return import(`${MODULE}${counter}`);
}

function addIframe() {
  const iframe = document.createElement('iframe');
  document.body.append(iframe);
  return iframe;
}

describe('youtube-analytics registerYouTubeTracking', () => {
  let clock;
  let satelliteDescriptor;
  let registerYouTubeTracking;

  beforeEach(async () => {
    ({ registerYouTubeTracking } = await freshModule());
    clock = sinon.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    sinon.stub(document, 'readyState').get(() => 'complete');
    window.lana = { log: sinon.stub() };
    satelliteDescriptor = Object.getOwnPropertyDescriptor(window, '_satellite');
    Object.defineProperty(window, '_satellite', { configurable: true, writable: true, value: undefined });
  });

  afterEach(() => {
    document.body.innerHTML = '';
    clock.restore();
    sinon.restore();
    if (satelliteDescriptor) Object.defineProperty(window, '_satellite', satelliteDescriptor);
    else delete window._satellite;
  });

  it('registers once when Launch loads after the page completes', () => {
    const iframe = addIframe();
    registerYouTubeTracking(iframe, 'test');
    registerYouTubeTracking(iframe, 'test');
    clock.tick(2000);
    const track = sinon.spy();
    window._satellite = { track };
    clock.tick(500);
    expect(track.calledOnceWithExactly('trackYoutube')).to.be.true;
    window.dispatchEvent(new Event('alloy_sendEvent'));
    clock.tick(60000);
    expect(track.calledOnce).to.be.true;
    expect(window.lana.log.called).to.be.false;
  });

  // Launch scans the page for YouTube iframes when it loads, so only an iframe added later needs a re-scan.
  [
    { name: 'does not ask Launch to re-scan when it loaded after the iframe', late: true, scans: 0 },
    { name: 'asks Launch to re-scan for an iframe added after it loaded', late: false, scans: 1 },
  ].forEach(({ name, late, scans }) => {
    it(name, () => {
      const loadLaunch = () => {
        window._satellite = { track: sinon.spy() };
        window.YT = { Player() {} };
        window.initiateYTubeTracking = sinon.spy();
      };
      if (!late) loadLaunch();
      registerYouTubeTracking(addIframe(), 'test');
      if (late) loadLaunch();
      clock.tick(1000);

      expect(window._satellite.track.calledOnce).to.be.true;
      expect(window.initiateYTubeTracking.callCount).to.equal(scans);
      delete window.YT;
      delete window.initiateYTubeTracking;
    });
  });

  it('registers as soon as alloy sends its first event', () => {
    registerYouTubeTracking(addIframe(), 'test');
    const track = sinon.spy();
    window._satellite = { track };
    window.dispatchEvent(new Event('alloy_sendEvent'));
    expect(track.calledOnceWithExactly('trackYoutube')).to.be.true;
    clock.tick(60000);
    expect(track.calledOnce).to.be.true;
  });

  it('logs a single warning per page when Launch never loads', () => {
    registerYouTubeTracking(addIframe(), 'test');
    registerYouTubeTracking(addIframe(), 'test');
    clock.tick(29500);
    expect(window.lana.log.called).to.be.false;
    clock.tick(500);
    registerYouTubeTracking(addIframe(), 'test');
    clock.tick(60000);
    expect(window.lana.log.calledOnce).to.be.true;
    const [message, options] = window.lana.log.firstCall.args;
    expect(message).to.include('YouTube tracking unavailable');
    expect(options.severity).to.equal('warning');
  });

  it('skips an iframe removed while waiting for Launch', () => {
    const iframe = addIframe();
    registerYouTubeTracking(iframe, 'test');
    clock.tick(1000);
    iframe.remove();
    const track = sinon.spy();
    window._satellite = { track };
    window.dispatchEvent(new Event('alloy_sendEvent'));
    clock.tick(60000);
    expect(track.called).to.be.false;
    expect(window.lana.log.called).to.be.false;
  });
});
