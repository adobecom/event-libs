import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import {
  normalizeRecommendationSchedule, getActiveScheduledIds, getNextScheduleBoundary,
  scheduleNextBoundary, MAX_BOUNDARY_DELAY_MS,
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
