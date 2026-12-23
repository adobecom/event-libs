import { expect } from '@esm-bundle/chai';

// Runs the deployed classic worker as a real Worker: chrono-box loads this file, not worker.js.
const WORKER_URL = new URL(
  '../../../../event-libs/v1/features/timing-framework/worker-traditional.js',
  import.meta.url,
).href;
const TAB_ID = 'worker-traditional-test';
const HOUR = 3600000;

describe('worker-traditional.js (deployed worker)', function deployedWorker() {
  this.timeout(8000);

  let worker;
  let received;

  const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

  function start(items, streams = {}) {
    // Same linked list with prev/next that chrono-box sends.
    items.forEach((item, i) => {
      item.prev = items[i - 1] || null;
      item.next = items[i + 1] || null;
    });
    received = [];
    worker = new Worker(WORKER_URL);
    worker.onmessage = ({ data }) => received.push(data.pathToFragment);
    worker.postMessage({
      schedule: items[0],
      plugins: { mobileRider: { type: 'mobileRider', data: streams } },
      tabId: TAB_ID,
      // Testing mode keeps the worker on the local clock instead of calling the time API.
      testing: { serverTime: String(Date.now()) },
    });
  }

  function setStream(sessionId, isActive) {
    const channel = new BroadcastChannel('mobile-rider-store');
    channel.postMessage({ sessionId, isActive, tabId: TAB_ID });
    channel.close();
  }

  afterEach(() => worker.terminate());

  it('sends one message when several items come due between two ticks', async () => {
    const now = Date.now();
    start([
      { toggleTime: now - 1000, pathToFragment: '/current' },
      { toggleTime: now + 400, pathToFragment: '/missed-1' },
      { toggleTime: now + 401, pathToFragment: '/missed-2' },
      { toggleTime: now + 402, pathToFragment: '/latest' },
      { toggleTime: now + HOUR, pathToFragment: '/future' },
    ]);
    await wait(4000);

    expect(received).to.deep.equal(['/current', '/latest']);
  });

  it('holds a live stream when the next due stream is not live, and advances once it ends', async () => {
    const now = Date.now();
    start([
      { toggleTime: now - 3000, pathToFragment: '/live', mobileRider: { sessionId: 'live1' } },
      { toggleTime: now - 1000, pathToFragment: '/next', mobileRider: { sessionId: 'next1' } },
      { toggleTime: now + HOUR, pathToFragment: '/later' },
    ], { live1: true, next1: false });
    await wait(2500);
    expect(received).to.deep.equal(['/live']);

    setStream('live1', false);
    await wait(2000);
    expect(received).to.deep.equal(['/live', '/later']);
  });

  it('returns to a skipped stream that turns on during its own slot', async () => {
    const now = Date.now();
    start([
      { toggleTime: now - 1000, pathToFragment: '/keynote', mobileRider: { sessionId: 'key1' } },
      { toggleTime: now + HOUR, pathToFragment: '/replay' },
    ], { key1: false });
    await wait(1500);
    expect(received).to.deep.equal(['/replay']);

    setStream('key1', true);
    await wait(2500);
    expect(received).to.deep.equal(['/replay', '/keynote']);
  });
});
