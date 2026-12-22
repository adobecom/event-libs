import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import {
  normalizeRecommendationSchedule, getActiveScheduledIds, getNextScheduleBoundary,
  scheduleNextBoundary, MAX_BOUNDARY_DELAY_MS, getNextLocalMidnight, getNextRecommendationWake,
} from '../../../../../../event-libs/v1/c2/blocks/sessions-guide/utils/recommendation-schedule.js';

const T = 1_800_000_000_000;
const HOUR = 3_600_000;

const authored = (start, end, ids, extra = {}) => ({
  id: extra.id || `w-${start}`, label: extra.label || '', startDateTime: start, endDateTime: end, recommendedSessions: ids,
});

describe('recommendation-schedule/normalizeRecommendationSchedule', () => {
  beforeEach(() => { window.lana = { log: () => {} }; });

  it('returns [] when nothing is authored (configs saved before scheduling existed)', () => {
    expect(normalizeRecommendationSchedule(undefined)).to.deep.equal([]);
    expect(normalizeRecommendationSchedule(null)).to.deep.equal([]);
  });

  it('ignores a value that is not an array', () => {
    expect(normalizeRecommendationSchedule({ startDateTime: T })).to.deep.equal([]);
  });

  it('keeps valid windows in authored order, accepting numeric strings', () => {
    const result = normalizeRecommendationSchedule([
      authored(String(T + HOUR), String(T + 2 * HOUR), ['b'], { id: 'second' }),
      authored(T, T + HOUR, ['a'], { id: 'first', label: 'Morning' }),
    ]);
    expect(result).to.deep.equal([
      {
        id: 'second', label: '', startMs: T + HOUR, endMs: T + 2 * HOUR, sessionIds: ['b'],
      },
      {
        id: 'first', label: 'Morning', startMs: T, endMs: T + HOUR, sessionIds: ['a'],
      },
    ]);
  });

  it('drops windows with a missing or reversed range, or no sessions', () => {
    const result = normalizeRecommendationSchedule([
      authored(null, T, ['a']),
      authored(T, '', ['a']),
      authored(T + HOUR, T, ['a']),
      authored(T, T, ['a']),
      authored(T, T + HOUR, []),
      authored(T, T + HOUR, [null, '', 'ok']),
    ]);
    expect(result.map((w) => w.sessionIds)).to.deep.equal([['ok']]);
  });
});

describe('recommendation-schedule/getActiveScheduledIds', () => {
  const schedule = normalizeRecommendationSchedule([
    authored(T, T + 2 * HOUR, ['a', 'b']),
    authored(T + HOUR, T + 3 * HOUR, ['b', 'c']),
  ]);

  it('returns null when no window is active', () => {
    expect(getActiveScheduledIds(schedule, T - 1)).to.equal(null);
    expect(getActiveScheduledIds(schedule, T + 3 * HOUR)).to.equal(null);
    expect(getActiveScheduledIds([], T)).to.equal(null);
    expect(getActiveScheduledIds(undefined, T)).to.equal(null);
  });

  it('treats the start as inclusive and the end as exclusive', () => {
    expect(getActiveScheduledIds(schedule, T)).to.deep.equal(['a', 'b']);
    expect(getActiveScheduledIds(schedule, T + 2 * HOUR)).to.deep.equal(['b', 'c']);
  });

  it('combines overlapping windows in authored order without duplicates', () => {
    expect(getActiveScheduledIds(schedule, T + 1.5 * HOUR)).to.deep.equal(['a', 'b', 'c']);
  });
});

describe('recommendation-schedule/getNextScheduleBoundary', () => {
  const schedule = normalizeRecommendationSchedule([
    authored(T + HOUR, T + 3 * HOUR, ['a']),
    authored(T, T + 2 * HOUR, ['b']),
  ]);

  it('returns the nearest future start or end across windows', () => {
    expect(getNextScheduleBoundary(schedule, T - 1)).to.equal(T);
    expect(getNextScheduleBoundary(schedule, T)).to.equal(T + HOUR);
    expect(getNextScheduleBoundary(schedule, T + 1.5 * HOUR)).to.equal(T + 2 * HOUR);
  });

  it('returns null once every window has ended', () => {
    expect(getNextScheduleBoundary(schedule, T + 3 * HOUR)).to.equal(null);
    expect(getNextScheduleBoundary(undefined, T)).to.equal(null);
  });
});

describe('recommendation-schedule/scheduleNextBoundary', () => {
  let clock;
  beforeEach(() => { clock = sinon.useFakeTimers({ now: T - HOUR }); });
  afterEach(() => clock.restore());

  const schedule = normalizeRecommendationSchedule([authored(T, T + HOUR, ['a'])]);
  // What the hook does on each render: next boundary from that render's clock reading.
  const arm = (onBoundary, getNow = Date.now) => scheduleNextBoundary(
    getNextScheduleBoundary(schedule, getNow()),
    getNow,
    onBoundary,
  );

  it('fires just after the next start, then the next end', () => {
    const onBoundary = sinon.spy();
    arm(onBoundary);
    clock.tick(HOUR);
    expect(onBoundary.called).to.be.false;
    clock.tick(50);
    expect(onBoundary.calledOnce).to.be.true;
    expect(getActiveScheduledIds(schedule, Date.now())).to.deep.equal(['a']);

    arm(onBoundary);
    clock.tick(HOUR);
    expect(onBoundary.calledTwice).to.be.true;
    expect(getActiveScheduledIds(schedule, Date.now())).to.equal(null);
  });

  it('fires right away when the rendered boundary passed before the effect ran', () => {
    const next = getNextScheduleBoundary(schedule, T - 10);
    clock.setSystemTime(T + 20);
    const onBoundary = sinon.spy();
    scheduleNextBoundary(next, Date.now, onBoundary);
    clock.tick(50);
    expect(onBoundary.calledOnce).to.be.true;
  });

  it('wakes up no later than the clamp for far-off windows (setTimeout overflows past ~24.8 days)', () => {
    const onBoundary = sinon.spy();
    scheduleNextBoundary(T + 60 * 24 * HOUR, Date.now, onBoundary);
    clock.tick(MAX_BOUNDARY_DELAY_MS);
    expect(onBoundary.calledOnce).to.be.true;
  });

  it('uses the supplied clock, so serverTime-shifted pages fire at the shifted boundary', () => {
    const onBoundary = sinon.spy();
    arm(onBoundary, () => Date.now() + HOUR - 1000);
    clock.tick(1050);
    expect(onBoundary.calledOnce).to.be.true;
  });

  it('can be cancelled, and schedules nothing once every window has ended', () => {
    const onBoundary = sinon.spy();
    arm(onBoundary)();
    clock.tick(HOUR + 50);
    expect(onBoundary.called).to.be.false;
    expect(scheduleNextBoundary(null, Date.now, onBoundary)).to.equal(null);
  });
});

describe('recommendation-schedule/getNextLocalMidnight', () => {
  const iso = (ms) => new Date(ms).toISOString();

  it('returns the next midnight in the given timezone', () => {
    const noonPst = Date.parse('2026-11-10T20:00:00Z');
    expect(iso(getNextLocalMidnight(noonPst, 'America/Los_Angeles'))).to.equal('2026-11-11T08:00:00.000Z');
    expect(iso(getNextLocalMidnight(noonPst, 'Asia/Tokyo'))).to.equal('2026-11-11T15:00:00.000Z');
  });

  it('uses the offset in effect at that midnight on DST-change days', () => {
    // LA falls back at 02:00 on 2026-11-01, so midnight that morning is still PDT (UTC-7).
    expect(iso(getNextLocalMidnight(Date.parse('2026-10-31T20:00:00Z'), 'America/Los_Angeles')))
      .to.equal('2026-11-01T07:00:00.000Z');
    // ...and the next one is PST (UTC-8).
    expect(iso(getNextLocalMidnight(Date.parse('2026-11-01T20:00:00Z'), 'America/Los_Angeles')))
      .to.equal('2026-11-02T08:00:00.000Z');
  });

  it('is always after now, even exactly at midnight', () => {
    const midnight = Date.parse('2026-11-11T08:00:00Z');
    expect(iso(getNextLocalMidnight(midnight, 'America/Los_Angeles'))).to.equal('2026-11-12T08:00:00.000Z');
  });
});

// Reported on #651: a window spanning midnight kept driving the previous day's tab after midnight.
describe('recommendation-schedule/getNextRecommendationWake', () => {
  const TZ = 'America/Los_Angeles';
  const eveningPst = Date.parse('2026-11-11T05:00:00Z'); // Nov 10, 21:00 PST
  const midnight = Date.parse('2026-11-11T08:00:00Z');
  const spanning = normalizeRecommendationSchedule([
    authored(eveningPst - HOUR, midnight + 3 * HOUR, ['a']),
  ]);

  it('wakes at local midnight inside a window that spans it', () => {
    expect(getNextRecommendationWake(spanning, eveningPst, TZ)).to.equal(midnight);
  });

  it('still wakes at a window start/end that comes before midnight', () => {
    const short = normalizeRecommendationSchedule([authored(eveningPst - HOUR, eveningPst + HOUR, ['a'])]);
    expect(getNextRecommendationWake(short, eveningPst, TZ)).to.equal(eveningPst + HOUR);
  });

  it('stops waking once every window has ended, and skips midnight without a timezone', () => {
    expect(getNextRecommendationWake(spanning, midnight + 3 * HOUR, TZ)).to.equal(null);
    expect(getNextRecommendationWake(spanning, eveningPst, undefined)).to.equal(midnight + 3 * HOUR);
  });
});
