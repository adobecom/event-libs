import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { registerStreamIds, unregisterStreamIds, subscribe } from '../../../../../../event-libs/v1/services/sessions/poller.js';
import { initSessionState, getEventApiConfig, sessionsStatus } from '../../../../../../event-libs/v1/utils/session-store.js';
import { setMetadata } from '../../../../../../event-libs/v1/utils/utils.js';
import { watchPlaybackPhase, PLAYBACK_PHASE } from '../../../../../../event-libs/v1/c2/utils/video-session.js';

function stubFetch(responses) {
  const calls = [];
  window.fetch = async (url) => {
    calls.push(url);
    const ids = new URL(url).searchParams.get('ids').split(',');
    const response = responses.shift() || { active: [], inactive: ids };
    return new Response(JSON.stringify(response));
  };
  return calls;
}

describe('poller registry', () => {
  let realFetch;

  beforeEach(() => {
    realFetch = window.fetch;
  });

  afterEach(() => {
    window.fetch = realFetch;
  });

  it('batches ids from multiple registrants into a single request', async () => {
    const calls = stubFetch([{ active: [], inactive: ['a', 'b'] }]);
    registerStreamIds(['a']);
    registerStreamIds(['b']);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(calls.length).to.equal(1);
    const requestedIds = new URL(calls[0]).searchParams.get('ids').split(',');
    expect(requestedIds.sort()).to.deep.equal(['a', 'b']);

    unregisterStreamIds(['a']);
    unregisterStreamIds(['b']);
  });

  it('keeps an id registered while any registrant still needs it', async () => {
    const calls = stubFetch([{ active: [], inactive: ['shared'] }]);
    registerStreamIds(['shared']);
    registerStreamIds(['shared']);
    unregisterStreamIds(['shared']);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(calls.length).to.equal(1);
    expect(calls[0]).to.contain('shared');

    unregisterStreamIds(['shared']);
  });

  it('notifies subscribers with the poll result', async () => {
    stubFetch([{ active: ['x'], inactive: [] }]);
    let received = null;
    const unsubscribe = subscribe((result) => { received = result; });
    registerStreamIds(['x']);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(received).to.deep.equal({ active: ['x'], inactive: [] });

    unsubscribe();
    unregisterStreamIds(['x']);
  });

  it('stops notifying after unsubscribe', async () => {
    stubFetch([{ active: [], inactive: ['y'] }]);
    let calls = 0;
    const unsubscribe = subscribe(() => { calls += 1; });
    unsubscribe();
    registerStreamIds(['y']);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(calls).to.equal(0);

    unregisterStreamIds(['y']);
  });

  it('fires an immediate extra fetch when a new id joins an already-polling group', async () => {
    const calls = stubFetch([
      { active: [], inactive: ['p'] },
      { active: [], inactive: ['p', 'q'] },
    ]);
    registerStreamIds(['p']);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls.length).to.equal(1);

    // 'q' joins a group whose 30s interval is already running — it shouldn't have to wait
    // for that interval to come back around.
    registerStreamIds(['q']);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(calls.length).to.equal(2);
    const secondCallIds = new URL(calls[1]).searchParams.get('ids').split(',');
    expect(secondCallIds.sort()).to.deep.equal(['p', 'q']);

    unregisterStreamIds(['p', 'q']);
  });

  it('does not fire an extra fetch when re-registering an id that is already tracked', async () => {
    const calls = stubFetch([{ active: [], inactive: ['r'] }]);
    registerStreamIds(['r']);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls.length).to.equal(1);

    // Same id, no new ids in the mix — already due on the next scheduled tick like anything
    // else in the group, so this shouldn't trigger a tick of its own.
    registerStreamIds(['r']);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls.length).to.equal(1);

    unregisterStreamIds(['r']);
    unregisterStreamIds(['r']);
  });

  it('waits for an in-flight fetch to resolve before re-ticking for a new id, instead of racing a second request', async () => {
    const calls = [];
    let resolveFirst;
    window.fetch = async (url) => {
      calls.push(url);
      if (calls.length === 1) {
        return new Promise((resolve) => {
          resolveFirst = () => resolve(new Response(JSON.stringify({ active: [], inactive: ['s'] })));
        });
      }
      return new Response(JSON.stringify({ active: [], inactive: ['s', 't'] }));
    };

    registerStreamIds(['s']);
    // Let the first (immediate) tick start and hang mid-flight.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(calls.length).to.equal(1);

    // 't' arrives while the first fetch is still in the air.
    registerStreamIds(['t']);
    await new Promise((resolve) => setTimeout(resolve, 10));
    // No second concurrent request — the new id is queued behind the in-flight one.
    expect(calls.length).to.equal(1);

    resolveFirst();
    await new Promise((resolve) => setTimeout(resolve, 20));

    // The follow-up tick fired as soon as the first resolved, picking up both ids.
    expect(calls.length).to.equal(2);
    const secondIds = new URL(calls[1]).searchParams.get('ids').split(',');
    expect(secondIds.sort()).to.deep.equal(['s', 't']);

    unregisterStreamIds(['s', 't']);
  });
});

describe('poller registry: adaptive polling', () => {
  let realFetch;
  let realLana;
  let clock;
  let hidden;
  let logs;
  let calls;
  let replies;

  const ok = (active = []) => ({ ok: true, status: 200, json: async () => ({ active, inactive: [] }) });
  const fail = (status, headers = {}) => ({
    ok: false, status, headers: new Headers(headers), json: async () => ({}),
  });

  beforeEach(() => {
    realFetch = window.fetch;
    realLana = window.lana;
    logs = [];
    window.lana = { log: (message, { severity }) => logs.push({ message, severity }) };
    calls = [];
    replies = [];
    window.fetch = async (url) => {
      calls.push(new URL(url).searchParams.get('ids').split(','));
      const reply = replies.shift() || ok();
      if (reply instanceof Error) throw reply;
      return reply;
    };
    hidden = false;
    sinon.stub(document, 'hidden').get(() => hidden);
    sinon.stub(Math, 'random').returns(0);
    clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  });

  afterEach(() => {
    clock.restore();
    sinon.restore();
    window.fetch = realFetch;
    window.lana = realLana;
  });

  it('backs off after 403/5xx/network errors up to 5 minutes, then returns to 30s after a success', async () => {
    replies = [fail(403), new TypeError('Failed to fetch'), fail(503), fail(403), fail(403), ok()];
    registerStreamIds(['bk']);
    await clock.tickAsync(0);
    expect(calls.length).to.equal(1);

    // 60s, 120s, 240s, then capped at 300s.
    const expectedDelays = [60_000, 120_000, 240_000, 300_000, 300_000];
    for (const [index, delay] of expectedDelays.entries()) {
      // eslint-disable-next-line no-await-in-loop
      await clock.tickAsync(delay - 1);
      expect(calls.length).to.equal(index + 1);
      // eslint-disable-next-line no-await-in-loop
      await clock.tickAsync(1);
      expect(calls.length).to.equal(index + 2);
    }

    await clock.tickAsync(30_000);
    expect(calls.length).to.equal(7);

    const errors = logs.filter((log) => log.severity === 'error');
    expect(errors.length).to.equal(1);
    expect(errors[0].message).to.include('polling failed').and.to.include('"status":403')
      .and.to.include('"intervalMs":60000');
    const infos = logs.filter((log) => log.severity === 'info');
    expect(infos.length).to.equal(1);
    expect(infos[0].message).to.include('polling recovered').and.to.include('"streak":5');

    unregisterStreamIds(['bk']);
  });

  it('jitters the backoff delay', async () => {
    Math.random.returns(1);
    replies = [fail(429), ok()];
    registerStreamIds(['jt']);
    await clock.tickAsync(0);

    await clock.tickAsync(47_999);
    expect(calls.length).to.equal(1);
    await clock.tickAsync(1);
    expect(calls.length).to.equal(2);

    unregisterStreamIds(['jt']);
  });

  it('waits for Retry-After and adds new ids to that poll instead of polling right away', async () => {
    replies = [fail(429, { 'Retry-After': '600' }), ok(['ra', 'ra-new'])];
    registerStreamIds(['ra']);
    await clock.tickAsync(0);
    expect(calls.length).to.equal(1);

    registerStreamIds(['ra-new']);
    await clock.tickAsync(599_999);
    expect(calls.length).to.equal(1);
    await clock.tickAsync(1);
    expect(calls.length).to.equal(2);
    expect(calls[1].sort()).to.deep.equal(['ra', 'ra-new']);

    unregisterStreamIds(['ra', 'ra-new']);
  });

  it('pauses while the tab is hidden and polls right away when it is shown again', async () => {
    registerStreamIds(['vis']);
    await clock.tickAsync(0);
    expect(calls.length).to.equal(1);

    hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    await clock.tickAsync(120_000);
    expect(calls.length).to.equal(1);

    hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    await clock.tickAsync(0);
    expect(calls.length).to.equal(2);

    await clock.tickAsync(30_000);
    expect(calls.length).to.equal(3);

    unregisterStreamIds(['vis']);
  });

  [['succeeds', () => ok()], ['fails without backing off', () => fail(400)]].forEach(([label, reply]) => {
    it(`keeps a Retry-After wait when another poll group ${label} meanwhile`, async () => {
      replies = [fail(429, { 'Retry-After': '600' }), reply()];
      registerStreamIds(['ra-a']);
      registerStreamIds(['ra-b'], { intervalMs: 10_000 });
      await clock.tickAsync(0);
      expect(calls.length).to.equal(2);

      registerStreamIds(['ra-a-new']);
      await clock.tickAsync(599_999);
      expect(calls.length).to.equal(2);
      await clock.tickAsync(1);
      expect(calls.length).to.be.greaterThan(2);

      unregisterStreamIds(['ra-a', 'ra-a-new']);
      unregisterStreamIds(['ra-b'], { intervalMs: 10_000 });
    });
  });

  it('does not retry unknown ids while another group waits for Retry-After', async () => {
    const notFound = new Promise((resolve) => {
      setTimeout(() => resolve({
        ok: false,
        status: 404,
        headers: new Headers(),
        json: async () => ({ message: 'ID nf-a not found in JSON data.' }),
      }), 1_000);
    });
    replies = [fail(429, { 'Retry-After': '600' }), notFound];
    registerStreamIds(['ra-x']);
    registerStreamIds(['nf-a', 'nf-b'], { intervalMs: 10_000 });
    await clock.tickAsync(1_000);
    await clock.tickAsync(598_999);
    expect(calls.length).to.equal(2);
    await clock.tickAsync(1);
    expect(calls.length).to.be.greaterThan(2);

    unregisterStreamIds(['ra-x']);
    unregisterStreamIds(['nf-a', 'nf-b'], { intervalMs: 10_000 });
  });

  it('adds ids registered from a result listener to the pending follow-up poll', async () => {
    replies = [new Promise((resolve) => { setTimeout(() => resolve(ok()), 1_000); })];
    let registered = false;
    const unsubscribe = subscribe(() => {
      if (registered) return;
      registered = true;
      registerStreamIds(['re-c']);
    }, ['re-a']);
    registerStreamIds(['re-a']);
    await clock.tickAsync(0);
    registerStreamIds(['re-b']);
    await clock.tickAsync(1_000);
    await clock.tickAsync(10_000);

    expect(calls.length).to.equal(2);
    expect(calls[1].sort()).to.deep.equal(['re-a', 're-b', 're-c']);

    unsubscribe();
    unregisterStreamIds(['re-a', 're-b', 're-c']);
  });

  it('does not run a poll that was deferred behind a slow request once the tab is hidden', async () => {
    replies = [new Promise((resolve) => { setTimeout(() => resolve(ok()), 31_000); })];
    registerStreamIds(['slow']);
    await clock.tickAsync(30_000);
    expect(calls.length).to.equal(1);

    hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    await clock.tickAsync(1_000);
    expect(calls.length).to.equal(1);
    await clock.tickAsync(120_000);
    expect(calls.length).to.equal(1);

    hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    await clock.tickAsync(0);
    expect(calls.length).to.equal(2);

    unregisterStreamIds(['slow']);
  });
});

describe('poller registry: event window', () => {
  const HOUR = 3_600_000;
  const NOW = Date.parse('2026-11-10T16:00:00Z');
  let realFetch;
  let realLana;
  let clock;
  let logs;
  let calls;
  let hidden;

  before(async () => {
    // The window comes from session-store's Tier 1 config; initialize it without bounds.
    realFetch = window.fetch;
    window.fetch = async () => new Response(JSON.stringify({ sessions: [], sessionTimes: [], speakers: [] }));
    setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'test-event' }));
    initSessionState();
    if (sessionsStatus.value !== 'ready') {
      await new Promise((resolve) => {
        const unsubscribe = sessionsStatus.subscribe((status) => {
          if (status !== 'ready') return;
          unsubscribe();
          resolve();
        });
      });
    }
    window.fetch = realFetch;
  });

  after(() => {
    document.head.querySelector('meta[name="tier-1-event-config"]')?.remove();
  });

  function setWindow(eventStartMs, eventEndMs) {
    Object.assign(getEventApiConfig(), { eventStartMs, eventEndMs });
  }

  beforeEach(() => {
    realFetch = window.fetch;
    realLana = window.lana;
    logs = [];
    window.lana = { log: (message, { severity }) => logs.push({ message, severity }) };
    calls = [];
    window.fetch = async (url) => {
      calls.push(new URL(url).searchParams.get('ids').split(','));
      return { ok: true, status: 200, json: async () => ({ active: [], inactive: [] }) };
    };
    hidden = false;
    sinon.stub(document, 'hidden').get(() => hidden);
    clock = sinon.useFakeTimers({ now: NOW, toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  });

  afterEach(() => {
    clock.restore();
    sinon.restore();
    setWindow(null, null);
    window.fetch = realFetch;
    window.lana = realLana;
  });

  it('does not poll before the event starts, then polls right away at the start', async () => {
    setWindow(NOW + HOUR, NOW + 10 * HOUR);
    registerStreamIds(['pre']);
    await clock.tickAsync(0);
    registerStreamIds(['pre-new']);
    document.dispatchEvent(new Event('visibilitychange'));
    await clock.tickAsync(HOUR - 1);
    expect(calls.length).to.equal(0);

    await clock.tickAsync(1);
    expect(calls.length).to.equal(1);
    expect(calls[0].sort()).to.deep.equal(['pre', 'pre-new']);
    await clock.tickAsync(30_000);
    expect(calls.length).to.equal(2);

    const debugs = logs.filter((log) => log.severity === 'debug');
    expect(debugs.length).to.equal(1);
    expect(debugs[0].message).to.include('outside the event window').and.to.include('event not started');

    unregisterStreamIds(['pre', 'pre-new']);
  });

  it('waits for a start further away than the longest timer delay', async () => {
    setWindow(String(NOW + 30 * 24 * HOUR), null);
    registerStreamIds(['far']);
    await clock.tickAsync(30 * 24 * HOUR - 1);
    expect(calls.length).to.equal(0);
    await clock.tickAsync(1);
    expect(calls.length).to.equal(1);

    unregisterStreamIds(['far']);
  });

  it('never polls after the event ends, even when ids register later', async () => {
    setWindow(NOW - 10 * HOUR, new Date(NOW - 1000).toISOString());
    registerStreamIds(['post']);
    await clock.tickAsync(0);
    registerStreamIds(['post-new']);
    document.dispatchEvent(new Event('visibilitychange'));
    await clock.tickAsync(10 * 60_000);

    expect(calls.length).to.equal(0);
    expect(clock.countTimers()).to.equal(0);

    unregisterStreamIds(['post', 'post-new']);
  });

  it('stops polling when an open page crosses the event end', async () => {
    setWindow(null, NOW + 45_000);
    registerStreamIds(['cross']);
    await clock.tickAsync(0);
    expect(calls.length).to.equal(1);
    await clock.tickAsync(30_000);
    expect(calls.length).to.equal(2);

    await clock.tickAsync(30_000);
    expect(calls.length).to.equal(2);

    // Nothing restarts it: not more time, not the tab becoming visible, not new ids.
    await clock.tickAsync(60 * 60_000);
    document.dispatchEvent(new Event('visibilitychange'));
    await clock.tickAsync(0);
    expect(calls.length).to.equal(2);

    registerStreamIds(['cross-new']);
    await clock.tickAsync(60_000);
    expect(calls.length).to.equal(2);

    unregisterStreamIds(['cross', 'cross-new']);
  });

  it('publishes every tracked stream as inactive when the event ends, also to later subscribers', async () => {
    setWindow(null, NOW + 45_000);
    window.fetch = async (url) => {
      calls.push(new URL(url).searchParams.get('ids').split(','));
      return { ok: true, status: 200, json: async () => ({ active: ['end-live'], inactive: [] }) };
    };
    const seen = [];
    const unsubscribe = subscribe(({ active }) => seen.push(active), ['end-live']);
    registerStreamIds(['end-live']);
    await clock.tickAsync(0);
    expect(seen).to.deep.equal([['end-live']]);

    await clock.tickAsync(60_000);
    expect(calls.length).to.equal(2);
    expect(seen.at(-1)).to.deep.equal([]);

    const late = [];
    const unsubscribeLate = subscribe(({ active }) => late.push(active), ['end-live']);
    await clock.tickAsync(0);
    expect(late).to.deep.equal([[]]);

    unsubscribe();
    unsubscribeLate();
    unregisterStreamIds(['end-live']);
  });

  it('publishes the end on time during a Retry-After wait, and never replays the stale live result', async () => {
    // Runs two hours early so the Retry-After deadline it leaves behind has expired for later tests.
    const start = NOW - 2 * HOUR;
    clock.setSystemTime(start);
    setWindow(null, start + 45_000);
    const replies = [
      { ok: true, status: 200, json: async () => ({ active: ['end-ra'], inactive: [] }) },
      { ok: false, status: 429, headers: new Headers({ 'Retry-After': '600' }), json: async () => ({}) },
    ];
    window.fetch = async (url) => {
      calls.push(new URL(url).searchParams.get('ids').split(','));
      return replies.shift();
    };
    const seen = [];
    const unsubscribe = subscribe(({ active }) => seen.push(active), ['end-ra']);
    registerStreamIds(['end-ra']);
    await clock.tickAsync(30_000);
    expect(calls.length).to.equal(2);
    expect(seen).to.deep.equal([['end-ra']]);

    await clock.tickAsync(15_000);
    expect(seen).to.deep.equal([['end-ra'], []]);

    const late = [];
    const unsubscribeLate = subscribe(({ active }) => late.push(active), ['end-ra']);
    await clock.tickAsync(0);
    expect(late).to.deep.equal([[]]);
    expect(calls.length).to.equal(2);
    expect(clock.countTimers()).to.equal(0);

    unsubscribe();
    unsubscribeLate();
    unregisterStreamIds(['end-ra']);
  });

  it('publishes the end on time while a poll request is still pending', async () => {
    setWindow(null, NOW + 45_000);
    let resolvePending;
    window.fetch = async (url) => {
      calls.push(new URL(url).searchParams.get('ids').split(','));
      const reply = { ok: true, status: 200, json: async () => ({ active: ['end-pending'], inactive: [] }) };
      if (calls.length === 1) return reply;
      return new Promise((resolve) => { resolvePending = () => resolve(reply); });
    };
    const seen = [];
    const unsubscribe = subscribe(({ active }) => seen.push(active), ['end-pending']);
    registerStreamIds(['end-pending']);
    await clock.tickAsync(30_000);
    expect(calls.length).to.equal(2);

    await clock.tickAsync(15_000);
    expect(seen).to.deep.equal([['end-pending'], []]);

    resolvePending();
    await clock.tickAsync(60_000);
    expect(seen).to.deep.equal([['end-pending'], []]);
    expect(calls.length).to.equal(2);
    expect(clock.countTimers()).to.equal(0);

    unsubscribe();
    unregisterStreamIds(['end-pending']);
  });

  it('publishes the end on time in a hidden tab, and to every listener even if one throws', async () => {
    setWindow(null, NOW + 45_000);
    window.fetch = async (url) => {
      calls.push(new URL(url).searchParams.get('ids').split(','));
      return { ok: true, status: 200, json: async () => ({ active: ['end-hidden'], inactive: [] }) };
    };
    const unsubscribeThrowing = subscribe(({ active }) => {
      if (!active.length) throw new Error('listener failed');
    }, ['end-hidden']);
    const seen = [];
    const unsubscribe = subscribe(({ active }) => seen.push(active), ['end-hidden']);
    registerStreamIds(['end-hidden']);
    await clock.tickAsync(10_000);
    hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));

    await clock.tickAsync(35_000);
    expect(calls.length).to.equal(1);
    expect(seen).to.deep.equal([['end-hidden'], []]);
    expect(logs.some((log) => log.message.includes('poll listener failed'))).to.equal(true);

    unsubscribeThrowing();
    unsubscribe();
    unregisterStreamIds(['end-hidden']);
  });

  it('does not replay a live result to a subscriber when the end passed before its timer fired', async () => {
    setWindow(null, NOW + HOUR);
    window.fetch = async (url) => {
      calls.push(new URL(url).searchParams.get('ids').split(','));
      return { ok: true, status: 200, json: async () => ({ active: ['end-late'], inactive: [] }) };
    };
    registerStreamIds(['end-late']);
    await clock.tickAsync(0);
    // A throttled background timer: the end has passed, but no poll timer has run since.
    setWindow(null, NOW - 1);

    const late = [];
    const unsubscribe = subscribe(({ active }) => late.push(active), ['end-late']);
    await clock.tickAsync(0);
    expect(late).to.deep.equal([[]]);
    expect(clock.countTimers()).to.equal(0);

    unsubscribe();
    unregisterStreamIds(['end-late']);
  });

  it('does not send unknown-id retries after the event ends', async () => {
    setWindow(null, NOW + 1_000);
    window.fetch = (url) => {
      calls.push(new URL(url).searchParams.get('ids').split(','));
      return new Promise((resolve) => {
        setTimeout(() => resolve({
          ok: false,
          status: 404,
          headers: new Headers(),
          json: async () => ({ message: 'ID gone-a not found in JSON data.' }),
        }), 2_000);
      });
    };
    registerStreamIds(['gone-a', 'gone-b']);
    await clock.tickAsync(2_000);
    await clock.tickAsync(60_000);
    expect(calls.length).to.equal(1);
    expect(logs.filter((log) => log.severity === 'error')).to.deep.equal([]);

    unregisterStreamIds(['gone-a', 'gone-b']);
  });

  it('lets watchPlaybackPhase use the clock right away after the event instead of waiting for a poll', async () => {
    setWindow(NOW - 10 * HOUR, NOW - 1000);
    const phases = [];
    const stop = watchPlaybackPhase({
      mrStreamId: 'post-phase',
      startTimeUtc: new Date(NOW - 5 * HOUR).toISOString(),
      endTimeUtc: new Date(NOW - 4 * HOUR).toISOString(),
    }, (phase) => phases.push(phase));

    expect(phases).to.deep.equal([PLAYBACK_PHASE.ON_DEMAND]);
    expect(calls.length).to.equal(0);
    stop();
  });

  it('polls as before when no event window is configured', async () => {
    registerStreamIds(['open']);
    await clock.tickAsync(0);
    expect(calls.length).to.equal(1);
    await clock.tickAsync(30_000);
    expect(calls.length).to.equal(2);

    unregisterStreamIds(['open']);
  });
});
