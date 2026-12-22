import { expect } from '@esm-bundle/chai';
import {
  sessionsForDay, groupByStartTime, groupByTrack, resolveTrackBadge, resolveSwimlanes,
  liveSessions, upcomingSessions, onDemandSessions, getRecommendedSessions,
  getOnDemandRecommendedSessions, getFilterValue, filterSessions, excludeOnDemandFormat,
  sortTrackSessions, getLiveRecommendedSessions, getOnDemandViewRecommendedSessions,
} from '../../../../../../event-libs/v1/c2/blocks/sessions-guide/utils/session-filters.js';
import { getSessionDayKey } from '../../../../../../event-libs/v1/c2/blocks/sessions-guide/utils/time.js';

const TZ = 'America/Los_Angeles';

function h(offsetHours) {
  return new Date(Date.now() + offsetHours * 3_600_000).toISOString();
}

const LIVE = {
  id: 'live', primaryTrack: 'Design',
  startTimeUtc: h(-0.5), endTimeUtc: h(1),
  mrStreamId: null,
};
const UPCOMING = {
  id: 'upcoming', primaryTrack: 'Video',
  startTimeUtc: h(1), endTimeUtc: h(2),
  mrStreamId: null,
};
const PAST = {
  id: 'past', primaryTrack: 'Design',
  startTimeUtc: h(-4), endTimeUtc: h(-3),
  mrStreamId: null,
};
const UPCOMING_2 = {
  id: 'upcoming-2', primaryTrack: 'Video',
  startTimeUtc: h(1), endTimeUtc: h(2),
  mrStreamId: null,
};
// Slot is in the future, so every time-window check would otherwise call it upcoming.
const ON_DEMAND_FORMAT = {
  id: 'ipod', primaryTrack: 'Design',
  startTimeUtc: h(1), endTimeUtc: h(2),
  mrStreamId: null,
  hasOnDemandFormat: true,
};
const ON_DEMAND_FORMAT_LIVE_SLOT = { ...ON_DEMAND_FORMAT, id: 'ipod-live-slot', startTimeUtc: h(-0.5) };
// Also online, livestreamed, inside its own slot and streaming — still On Demand alone.
const ON_DEMAND_FORMAT_ALSO_AIRING = {
  ...ON_DEMAND_FORMAT,
  id: 'ipod-also-airing',
  startTimeUtc: h(-0.5),
  isOnline: true,
  isLivestreamed: true,
  mrStreamId: 'stream-1',
};
const AIRING_STREAM_IDS = new Set(['stream-1']);

// Derive day keys directly from session times so tests pass in any system timezone
const LIVE_DAY = getSessionDayKey(LIVE, TZ);
const UPCOMING_DAY = getSessionDayKey(UPCOMING, TZ);
const NOW = Date.now();

describe('session-filters/sessionsForDay', () => {
  it('returns sessions matching the active day', () => {
    const result = sessionsForDay([LIVE, PAST], LIVE_DAY, TZ);
    expect(result.map((s) => s.id)).to.include('live');
  });

  it('excludes sessions on a different day', () => {
    // Use two days out — none of our sessions (at most h(1)) can fall there
    const twoDaysOut = new Intl.DateTimeFormat('en-CA', { timeZone: TZ })
      .format(new Date(Date.now() + 2 * 86_400_000));
    const result = sessionsForDay([LIVE, PAST], twoDaysOut, TZ);
    expect(result.length).to.equal(0);
  });
});

describe('session-filters/groupByStartTime', () => {
  it('groups sessions with the same start time together', () => {
    const groups = groupByStartTime([UPCOMING, UPCOMING_2]);
    expect(groups.length).to.equal(1);
    expect(groups[0].length).to.equal(2);
  });

  it('produces separate groups for different start times', () => {
    const groups = groupByStartTime([LIVE, UPCOMING]);
    expect(groups.length).to.equal(2);
  });

  it('returns empty array for no sessions', () => {
    expect(groupByStartTime([])).to.deep.equal([]);
  });

  it('returns groups sorted by start time ascending', () => {
    const groups = groupByStartTime([UPCOMING, LIVE]);
    expect(groups[0][0].id).to.equal('live');
    expect(groups[1][0].id).to.equal('upcoming');
  });
});

describe('session-filters/groupByTrack', () => {
  it('groups sessions by track', () => {
    const groups = groupByTrack([LIVE, UPCOMING, PAST, UPCOMING_2]);
    const map = Object.fromEntries(groups);
    expect(map.Design.length).to.equal(2);
    expect(map.Video.length).to.equal(2);
  });

  it('returns array of [track, sessions] tuples', () => {
    const groups = groupByTrack([LIVE]);
    expect(groups[0][0]).to.equal('Design');
    expect(groups[0][1]).to.deep.equal([LIVE]);
  });
});

describe('session-filters/sortTrackSessions (MWPW-215102)', () => {
  const KS = 'Keynotes & Sneaks';
  const at = (iso) => `2026-11-${iso}:00.000Z`;
  const card = (sessionCode, start, extra = {}) => ({
    id: sessionCode, sessionCode, primaryTrack: KS, startTimeUtc: start, endTimeUtc: start, ...extra,
  });
  const NOW_MS = Date.parse(at('12T00:00'));
  const ids = (list) => list.map((s) => s.id);

  // Real K&S row, in the catalog order it rendered in before this fix.
  const KS_ROW = [
    card('GS1', at('10T14:00'), { mrStreamId: 'gs1' }),
    card('GS1-3', at('10T14:15')),
    card('GS2-0', at('11T15:00'), { mrStreamId: 'gs2-0', dvrDelayHours: 772 }),
    card('GS1-2', at('10T14:10')),
    card('GS1-0', at('10T14:00'), { mrStreamId: 'gs1-0', dvrDelayHours: 772 }),
    card('GS1-1', at('10T14:05')),
    card('GS2', at('11T15:00'), { mrStreamId: 'gs2' }),
  ];

  it('orders the K&S row: Opening Keynote, Opening ASL, chapters, Inspiration Keynote, Inspiration ASL', () => {
    expect(ids(sortTrackSessions(KS_ROW, { nowMs: NOW_MS }))).to.deep.equal(
      ['GS1', 'GS1-0', 'GS1-1', 'GS1-2', 'GS1-3', 'GS2', 'GS2-0'],
    );
  });

  it('gives the same order whatever order the cards arrive in', () => {
    const expected = ids(sortTrackSessions(KS_ROW, { nowMs: NOW_MS }));
    expect(ids(sortTrackSessions([...KS_ROW].reverse(), { nowMs: NOW_MS }))).to.deep.equal(expected);
    expect(ids(sortTrackSessions(KS_ROW.slice(3), { nowMs: NOW_MS })))
      .to.deep.equal(expected.filter((id) => KS_ROW.slice(3).some((s) => s.id === id)));
  });

  it('compares session codes numerically when start times tie', () => {
    const row = [card('GS1-10', at('10T14:00')), card('GS1-9', at('10T14:00'))];
    expect(ids(sortTrackSessions(row))).to.deep.equal(['GS1-9', 'GS1-10']);
  });

  it('puts in-person on-demand sessions after the timed ones, earliest first among themselves', () => {
    const row = [
      card('S6232', at('10T18:30'), { hasOnDemandFormat: true }),
      card('OS700', at('11T16:00')),
      card('S6230', at('10T17:00'), { hasOnDemandFormat: true }),
      card('OS701', at('10T16:00')),
    ];
    expect(ids(sortTrackSessions(row, { nowMs: NOW_MS }))).to.deep.equal(['OS701', 'OS700', 'S6230', 'S6232']);
  });

  it('keeps in-person on-demand sessions last even once their recording is available', () => {
    const row = [card('S6709', at('10T10:00'), { hasOnDemandFormat: true }), card('OS700', at('11T16:00'))];
    expect(ids(sortTrackSessions(row, { nowMs: NOW_MS }))).to.deep.equal(['OS700', 'S6709']);
  });

  it('puts "available soon" sessions last until their DVR delay has passed', () => {
    const row = [card('OS710', at('10T10:00'), { dvrDelayHours: 48 }), card('OS700', at('11T16:00'))];
    expect(ids(sortTrackSessions(row, { nowMs: NOW_MS }))).to.deep.equal(['OS700', 'OS710']);
    const later = Date.parse(at('13T00:00'));
    expect(ids(sortTrackSessions(row, { nowMs: later }))).to.deep.equal(['OS710', 'OS700']);
  });

  it('never treats an MR session as "available soon", matching the card label', () => {
    const row = [card('GS2-0', at('11T15:00'), { mrStreamId: 'x', dvrDelayHours: 772 }), card('GS3', at('11T22:30'))];
    expect(ids(sortTrackSessions(row, { nowMs: NOW_MS }))).to.deep.equal(['GS2-0', 'GS3']);
  });

  it('sorts a session with no start time after the timed ones in its group', () => {
    const row = [card('TBD', ''), card('OS700', at('11T16:00'))];
    expect(ids(sortTrackSessions(row))).to.deep.equal(['OS700', 'TBD']);
  });

  it('does not mutate the input', () => {
    const row = [...KS_ROW];
    sortTrackSessions(row, { nowMs: NOW_MS });
    expect(ids(row)).to.deep.equal(ids(KS_ROW));
  });

  it('is applied to every lane by groupByTrack', () => {
    const video = [
      card('OS702', at('11T16:00'), { primaryTrack: 'Video' }),
      card('S6609', at('10T17:15'), { primaryTrack: 'Video', hasOnDemandFormat: true }),
      card('OS701', at('10T16:00'), { primaryTrack: 'Video' }),
    ];
    const lanes = Object.fromEntries(groupByTrack([...KS_ROW, ...video], [], { nowMs: NOW_MS }));
    expect(ids(lanes[KS])).to.deep.equal(['GS1', 'GS1-0', 'GS1-1', 'GS1-2', 'GS1-3', 'GS2', 'GS2-0']);
    expect(ids(lanes.Video)).to.deep.equal(['OS701', 'OS702', 'S6609']);
  });
});

describe('session-filters/liveSessions', () => {
  it('returns sessions that are currently live and eligible', () => {
    const result = liveSessions([LIVE, UPCOMING, PAST], new Set(), LIVE_DAY, TZ, NOW);
    expect(result.map((s) => s.id)).to.deep.equal(['live']);
  });

  it('never treats a session carrying the on-demand Format as live, even inside its own slot', () => {
    const day = getSessionDayKey(ON_DEMAND_FORMAT_LIVE_SLOT, TZ);
    const result = liveSessions([ON_DEMAND_FORMAT_LIVE_SLOT], new Set(), day, TZ, NOW);
    expect(result).to.deep.equal([]);
  });

  it('keeps it out of Live Now even when it also airs online with an active stream', () => {
    const day = getSessionDayKey(ON_DEMAND_FORMAT_ALSO_AIRING, TZ);
    const result = liveSessions([ON_DEMAND_FORMAT_ALSO_AIRING], AIRING_STREAM_IDS, day, TZ, NOW);
    expect(result).to.deep.equal([]);
  });
});

describe('session-filters/upcomingSessions', () => {
  it('returns sessions starting in the future for the active day', () => {
    const result = upcomingSessions([LIVE, UPCOMING, PAST], new Set(), UPCOMING_DAY, TZ, NOW);
    expect(result.map((s) => s.id)).to.deep.equal(['upcoming']);
  });

  it('excludes a session carrying the on-demand Format whose slot is still in the future', () => {
    const result = upcomingSessions([UPCOMING, ON_DEMAND_FORMAT], new Set(), UPCOMING_DAY, TZ, NOW);
    expect(result.map((s) => s.id)).to.deep.equal(['upcoming']);
  });

  it('excludes one that also airs online, stream active or not', () => {
    const futureAlsoAiring = { ...ON_DEMAND_FORMAT_ALSO_AIRING, startTimeUtc: h(1), endTimeUtc: h(2) };
    const sessions = [UPCOMING, futureAlsoAiring];
    expect(upcomingSessions(sessions, AIRING_STREAM_IDS, UPCOMING_DAY, TZ, NOW).map((s) => s.id))
      .to.deep.equal(['upcoming']);
    expect(upcomingSessions(sessions, new Set(), UPCOMING_DAY, TZ, NOW).map((s) => s.id))
      .to.deep.equal(['upcoming']);
  });
});

describe('session-filters/onDemandSessions', () => {
  it('returns sessions that have ended', () => {
    const result = onDemandSessions([LIVE, UPCOMING, PAST], new Set(), NOW);
    expect(result.map((s) => s.id)).to.deep.equal(['past']);
  });

  it('includes sessions carrying the on-demand Format regardless of their scheduled slot', () => {
    const result = onDemandSessions([UPCOMING, ON_DEMAND_FORMAT, ON_DEMAND_FORMAT_LIVE_SLOT], new Set(), NOW);
    expect(result.map((s) => s.id)).to.deep.equal(['ipod', 'ipod-live-slot']);
  });

  // DVR Timing (in hours) is no longer part of this gate (PM, 2026-08-26) — a session with
  // dvrDelayHours authored is treated exactly like one without it. The field is still
  // carried on the session for a later "Recording coming soon" display treatment, just not
  // read here. See docs/sessions-guide-implementation-notes.md.
  it('ignores dvrDelayHours entirely for an ended session', () => {
    const result = onDemandSessions([{ ...PAST, dvrDelayHours: 999 }], new Set(), NOW);
    expect(result.map((s) => s.id)).to.deep.equal(['past']);
  });

  it('ignores dvrDelayHours entirely for an on-demand-Format session', () => {
    const result = onDemandSessions([{ ...ON_DEMAND_FORMAT, dvrDelayHours: 999 }], new Set(), NOW);
    expect(result.map((s) => s.id)).to.deep.equal(['ipod']);
  });
});

describe('session-filters/excludeOnDemandFormat', () => {
  it('drops only the sessions carrying the on-demand Format', () => {
    const result = excludeOnDemandFormat([LIVE, ON_DEMAND_FORMAT, UPCOMING]);
    expect(result.map((s) => s.id)).to.deep.equal(['live', 'upcoming']);
  });
});

describe('session-filters/getRecommendedSessions', () => {
  it('returns sessions matching recommendedIds for the active day', () => {
    const result = getRecommendedSessions([LIVE, UPCOMING, PAST], ['live', 'past'], LIVE_DAY, TZ);
    expect(result.map((s) => s.id)).to.include('live');
  });

  it('never recommends a session carrying the on-demand Format in the live carousel', () => {
    const day = getSessionDayKey(ON_DEMAND_FORMAT, TZ);
    const result = getRecommendedSessions([ON_DEMAND_FORMAT], ['ipod'], day, TZ);
    expect(result).to.deep.equal([]);
  });

  // Being hand-picked doesn't buy a way back in, authored path or random fallback.
  it('never recommends one that also airs online, authored or filled in', () => {
    const day = getSessionDayKey(ON_DEMAND_FORMAT_ALSO_AIRING, TZ);
    expect(getRecommendedSessions([ON_DEMAND_FORMAT_ALSO_AIRING], ['ipod-also-airing'], day, TZ))
      .to.deep.equal([]);
    expect(getRecommendedSessions([ON_DEMAND_FORMAT_ALSO_AIRING], [], day, TZ)).to.deep.equal([]);
  });

  it('excludes recommended ids not on the active day', () => {
    const otherDay = { ...LIVE, id: 'other-day', startTimeUtc: h(-48), endTimeUtc: h(-47) };
    const result = getRecommendedSessions([LIVE, otherDay], ['other-day', 'live'], LIVE_DAY, TZ);
    expect(result.map((s) => s.id)).to.deep.equal(['live']);
  });

  // MWPW-211558: an authored list of 9 for one day rendered only the first 3.
  it('returns every authored recommendation for the active day, uncapped', () => {
    const sameDay = Array.from({ length: 9 }, (_, i) => ({ ...LIVE, id: `s-${i}` }));
    const ids = sameDay.map((s) => s.id).reverse();
    const result = getRecommendedSessions(sameDay, ids, LIVE_DAY, TZ);
    expect(result.map((s) => s.id)).to.deep.equal(ids);
  });

  it('caps the unauthored fallback at 3', () => {
    const sameDay = Array.from({ length: 9 }, (_, i) => ({ ...LIVE, id: `s-${i}` }));
    expect(getRecommendedSessions(sameDay, [], LIVE_DAY, TZ)).to.have.length(3);
    expect(getRecommendedSessions(sameDay, undefined, LIVE_DAY, TZ)).to.have.length(3);
  });

  it('fallback is deterministic for the same day', () => {
    const sessions = [LIVE, UPCOMING, PAST, UPCOMING_2];
    const r1 = getRecommendedSessions(sessions, [], LIVE_DAY, TZ).map((s) => s.id);
    const r2 = getRecommendedSessions(sessions, [], LIVE_DAY, TZ).map((s) => s.id);
    expect(r1).to.deep.equal(r2);
  });

  it('returns recommended sessions in authored order, not catalog order', () => {
    // Catalog order here is [LIVE, UPCOMING_2] (as passed in); recommendedIds authors
    // the opposite order, which the result must follow.
    const upcoming2SameDay = { ...UPCOMING_2, startTimeUtc: LIVE.startTimeUtc, endTimeUtc: LIVE.endTimeUtc };
    const result = getRecommendedSessions([LIVE, upcoming2SameDay], ['upcoming-2', 'live'], LIVE_DAY, TZ);
    expect(result.map((s) => s.id)).to.deep.equal(['upcoming-2', 'live']);
  });
});

describe('session-filters/getOnDemandRecommendedSessions', () => {
  it('returns sessions matching recommendedIds in authored order', () => {
    const result = getOnDemandRecommendedSessions([LIVE, UPCOMING, PAST], ['past', 'live']);
    expect(result.map((s) => s.id)).to.deep.equal(['past', 'live']);
  });

  it('is not scoped to any single day', () => {
    // LIVE and PAST are on different days by construction (h(-0.5) vs h(-4)); both
    // must still appear since this function has no day filter at all.
    const result = getOnDemandRecommendedSessions([LIVE, PAST], ['live', 'past']);
    expect(result.map((s) => s.id)).to.have.members(['live', 'past']);
  });

  it('ignores recommendedIds with no matching session', () => {
    const result = getOnDemandRecommendedSessions([LIVE], ['nonexistent', 'live']);
    expect(result.map((s) => s.id)).to.deep.equal(['live']);
  });

  it('returns every authored recommendation, uncapped', () => {
    const many = Array.from({ length: 15 }, (_, i) => ({ ...PAST, id: `s-${i}` }));
    const ids = many.map((s) => s.id);
    const result = getOnDemandRecommendedSessions(many, ids);
    expect(result.map((s) => s.id)).to.deep.equal(ids);
  });

  it('returns an empty array when no recommendedIds are provided', () => {
    expect(getOnDemandRecommendedSessions([LIVE, UPCOMING], [])).to.deep.equal([]);
  });
});

// MWPW-214345: scheduled windows. scheduledIds are the ids of the windows active now.
describe('session-filters/getLiveRecommendedSessions', () => {
  const OTHER_DAY = {
    ...UPCOMING, id: 'other-day', startTimeUtc: h(48), endTimeUtc: h(49),
  };
  const catalog = [LIVE, UPCOMING, PAST, OTHER_DAY, ON_DEMAND_FORMAT];
  const base = {
    recommendedIds: ['live'], activeDay: LIVE_DAY, userTz: TZ, isCurrentDay: true,
  };

  it('matches the default per-day list when no window is active (existing configs)', () => {
    const result = getLiveRecommendedSessions(catalog, { ...base, scheduledIds: null });
    expect(result).to.deep.equal(getRecommendedSessions(catalog, ['live'], LIVE_DAY, TZ));
  });

  it('shows the active windows in authored order on any air day, instead of the default list', () => {
    const result = getLiveRecommendedSessions(catalog, { ...base, scheduledIds: ['other-day', 'past'] });
    expect(result.map((s) => s.id)).to.deep.equal(['other-day', 'past']);
  });

  it('keeps the on-demand Format out of the live carousel', () => {
    const result = getLiveRecommendedSessions(catalog, { ...base, scheduledIds: ['ipod', 'other-day'] });
    expect(result.map((s) => s.id)).to.deep.equal(['other-day']);
  });

  it('keeps the default list on a day tab other than the current one', () => {
    const result = getLiveRecommendedSessions(catalog, {
      ...base, scheduledIds: ['other-day'], isCurrentDay: false,
    });
    expect(result.map((s) => s.id)).to.deep.equal(['live']);
  });

  it('falls back to the default list when the active windows match nothing in the catalog', () => {
    const result = getLiveRecommendedSessions(catalog, { ...base, scheduledIds: ['missing'] });
    expect(result.map((s) => s.id)).to.deep.equal(['live']);
  });
});

describe('session-filters/getOnDemandViewRecommendedSessions', () => {
  it('uses the active windows, limited to sessions already on demand', () => {
    const result = getOnDemandViewRecommendedSessions([PAST, LIVE], {
      recommendedIds: ['live'], scheduledIds: ['upcoming', 'past'],
    });
    expect(result.map((s) => s.id)).to.deep.equal(['past']);
  });

  it('falls back to the default list when no window is active or none of its sessions are on demand', () => {
    const opts = { recommendedIds: ['live', 'past'] };
    expect(getOnDemandViewRecommendedSessions([PAST, LIVE], { ...opts, scheduledIds: null })
      .map((s) => s.id)).to.deep.equal(['live', 'past']);
    expect(getOnDemandViewRecommendedSessions([PAST, LIVE], { ...opts, scheduledIds: ['upcoming'] })
      .map((s) => s.id)).to.deep.equal(['live', 'past']);
  });
});

describe('session-filters/getFilterValue', () => {
  it('reads a legacy flat field when there is no matching customAttributeValues entry', () => {
    const s = { track: 'Design', customAttributeValues: {} };
    expect(getFilterValue(s, 'track')).to.equal('Design');
  });

  it('prefers customAttributeValues over a same-named flat field when both exist', () => {
    const s = { track: 'Design', customAttributeValues: { track: ['Video'] } };
    expect(getFilterValue(s, 'track')).to.deep.equal(['Video']);
  });

  it('resolves an authored attributeId with no flat-field counterpart (e.g. Region)', () => {
    const s = { customAttributeValues: { 'attr-region': ['AMER'] } };
    expect(getFilterValue(s, 'attr-region')).to.deep.equal(['AMER']);
  });

  it('returns undefined when neither source has the category', () => {
    const s = { customAttributeValues: {} };
    expect(getFilterValue(s, 'nonexistent')).to.be.undefined;
  });
});

describe('session-filters/filterSessions', () => {
  const sessions = [
    { id: 'a', track: 'Design', type: 'Keynote' },
    { id: 'b', track: 'Video', type: 'Lab', customAttributeValues: { 'attr-audience': ['Developer'] } },
    { id: 'c', track: 'Video', type: 'Keynote', customAttributeValues: { 'attr-audience': ['Marketer'] } },
  ];

  it('filters by a legacy flat-field category (track)', () => {
    const result = filterSessions(sessions, { track: new Set(['Video']) });
    expect(result.map((s) => s.id)).to.deep.equal(['b', 'c']);
  });

  it('filters by an authored attributeId category resolved via customAttributeValues', () => {
    const result = filterSessions(sessions, { 'attr-audience': new Set(['Developer']) });
    expect(result.map((s) => s.id)).to.deep.equal(['b']);
  });

  it('ANDs across categories, ORs within a category — mixing legacy and attributeId categories', () => {
    const result = filterSessions(sessions, {
      track: new Set(['Video']),
      'attr-audience': new Set(['Marketer']),
    });
    expect(result.map((s) => s.id)).to.deep.equal(['c']);
  });

  it('ignores a category with an empty value Set', () => {
    const result = filterSessions(sessions, { track: new Set() });
    expect(result.map((s) => s.id)).to.deep.equal(['a', 'b', 'c']);
  });

  it('returns everything unfiltered when activeFilters is empty/absent', () => {
    expect(filterSessions(sessions, {}).length).to.equal(3);
    expect(filterSessions(sessions, null).length).to.equal(3);
  });

  it('matches searchQuery against sessionCode, case-insensitively', () => {
    const withCodes = [
      { id: 'a', sessionCode: 'S001', title: 'Foo' },
      { id: 'b', sessionCode: 'S002', title: 'Bar' },
    ];
    expect(filterSessions(withCodes, null, 's001').map((s) => s.id)).to.deep.equal(['a']);
    expect(filterSessions(withCodes, null, 'S002').map((s) => s.id)).to.deep.equal(['b']);
  });

  it('searches the description text, not its HTML tags', () => {
    const withHtml = [
      { id: 'a', title: 'Foo', description: '<p>Learn <strong>lettering</strong></p>' },
      { id: 'b', title: 'Bar', description: 'Plain copy' },
    ];
    expect(filterSessions(withHtml, null, 'lettering').map((s) => s.id)).to.deep.equal(['a']);
    expect(filterSessions(withHtml, null, 'strong').map((s) => s.id)).to.deep.equal([]);
  });
});

// Override, when present, always wins swimlane placement and the badge regardless of
// whether a primary track also exists; Additional Event Site Tracks only ever supports
// one value.
describe('session-filters/resolveTrackBadge', () => {
  it('1. Primary, no additional, no override — primary lane, primary badge icon', () => {
    const badge = resolveTrackBadge({ id: 's-1', primaryTrack: 'Mainstage', trackOverride: '', additionalTracks: [] });
    expect(badge.label).to.equal('Mainstage');
    // No built-in defaults — an unconfigured track gets no icon and the universal
    // black fallback color, not any curated slug/color.
    expect(badge.icon).to.equal(null);
    expect(badge.color).to.equal('#000000');
    expect(badge.isOverride).to.be.false;
    expect(badge.swimlanes).to.deep.equal(['Mainstage']);
    expect(badge.stackedTracks).to.be.null;
    expect(badge.count).to.equal(0);
  });

  it('2. Primary, additional, no override — primary + additional lane, primary badge + "+1"', () => {
    const badge = resolveTrackBadge({
      id: 's-1', primaryTrack: 'Design', trackOverride: '', additionalTracks: ['Video'],
    });
    expect(badge.isOverride).to.be.false;
    expect(badge.swimlanes).to.deep.equal(['Design', 'Video']);
    expect(badge.stackedTracks).to.deep.equal(['Design', 'Video']);
    expect(badge.count).to.equal(1);
  });

  it('3/6. No primary, no additional, override only — override-text lane, override badge icon', () => {
    const badge = resolveTrackBadge({
      id: 's-1', primaryTrack: '', trackOverride: 'custom label', additionalTracks: [],
    });
    expect(badge.isOverride).to.be.true;
    expect(badge.label).to.equal('custom label');
    // No built-in defaults — an unconfigured override also gets no icon and the
    // universal black fallback color.
    expect(badge.icon).to.equal(null);
    expect(badge.color).to.equal('#000000');
    expect(badge.swimlanes).to.deep.equal(['custom label']);
    expect(badge.stackedTracks).to.be.null;
    expect(badge.count).to.equal(0);
  });

  it('4. Primary, no additional, override — override lane (not primary lane), override badge icon', () => {
    const badge = resolveTrackBadge({
      id: 's-1', primaryTrack: 'Design', trackOverride: 'custom label', additionalTracks: [],
    });
    expect(badge.isOverride).to.be.true;
    expect(badge.label).to.equal('custom label');
    // Override wins placement outright — the primary track never appears in swimlanes.
    expect(badge.swimlanes).to.deep.equal(['custom label']);
  });

  it('5. No primary, additional, override — override lane + additional lane, override icon + "+1"', () => {
    const badge = resolveTrackBadge({
      id: 's-1', primaryTrack: '', trackOverride: 'custom label', additionalTracks: ['Video'],
    });
    expect(badge.isOverride).to.be.true;
    expect(badge.swimlanes).to.deep.equal(['custom label', 'Video']);
    expect(badge.count).to.equal(1);
    // Override + additional stack the same way primary + additional does (2026-09-03) --
    // supersedes 16.2's original "override text is never itself stacked" call.
    expect(badge.stackedTracks).to.deep.equal(['custom label', 'Video']);
  });

  it('Primary, additional, and override all present — override lane + additional lane, override badge icon', () => {
    const badge = resolveTrackBadge({
      id: 's-1', primaryTrack: 'Design', trackOverride: 'custom label', additionalTracks: ['Video'],
    });
    expect(badge.isOverride).to.be.true;
    expect(badge.label).to.equal('custom label');
    // Override wins placement outright even with both a primary track and an additional
    // one present — the primary track still never appears in swimlanes.
    expect(badge.swimlanes).to.deep.equal(['custom label', 'Video']);
    expect(badge.count).to.equal(1);
    expect(badge.stackedTracks).to.deep.equal(['custom label', 'Video']);
  });

  it('only ever applies one additional track even if more are somehow present', () => {
    const badge = resolveTrackBadge({
      id: 's-1', primaryTrack: 'Design', trackOverride: '', additionalTracks: ['Video', 'Business', 'Photography'],
    });
    expect(badge.swimlanes).to.deep.equal(['Design', 'Video']);
    expect(badge.count).to.equal(1);
  });

  it('returns null when there is no primary track and no override', () => {
    expect(resolveTrackBadge({ id: 's-1', primaryTrack: '', trackOverride: '', additionalTracks: [] })).to.be.null;
  });

  // A session with no primary track and no override gets no badge, but an additional track
  // still places it in that lane -- badge and lane are separate questions.
  it('gives no badge with neither a primary track nor an override, even with an additional', () => {
    const session = { id: 's-1', primaryTrack: '', trackOverride: '', additionalTracks: ['Video'] };
    expect(resolveTrackBadge(session)).to.be.null;
    expect(resolveSwimlanes(session)).to.deep.equal(['Video']);
  });

  it('places a badge-less session in its additional track lane', () => {
    const session = { id: 's-1', primaryTrack: '', trackOverride: '', additionalTracks: ['Video'] };
    const lanes = groupByTrack([session]);
    expect(lanes.map(([track]) => track)).to.deep.equal(['Video']);
    expect(lanes[0][1]).to.deep.equal([session]);
  });

  it('leaves a session with no track of any kind out of every lane', () => {
    const session = { id: 's-1', primaryTrack: '', trackOverride: '', additionalTracks: [] };
    expect(resolveSwimlanes(session)).to.deep.equal([]);
    expect(groupByTrack([session])).to.deep.equal([]);
  });

  it('still caps additional tracks at one, since the field was meant to be single-valued', () => {
    const session = { id: 's-1', primaryTrack: '', trackOverride: '', additionalTracks: ['Video', 'Design'] };
    expect(resolveSwimlanes(session)).to.deep.equal(['Video']);
  });
});

describe('session-filters/groupByTrack — Digital Agenda track badge model', () => {
  it('groups sessions by their primary track', () => {
    const a = { id: 'a', primaryTrack: 'Design', trackOverride: '', additionalTracks: [] };
    const b = { id: 'b', primaryTrack: 'Video', trackOverride: '', additionalTracks: [] };
    const c = { id: 'c', primaryTrack: 'Design', trackOverride: '', additionalTracks: [] };
    const result = groupByTrack([a, b, c]);
    expect(result.map(([track]) => track)).to.have.members(['Design', 'Video']);
    expect(result.find(([track]) => track === 'Design')[1].map((s) => s.id)).to.deep.equal(['a', 'c']);
  });

  it('excludes sessions with no primary track and no override — no "Other" bucket', () => {
    const noTrack = { id: 'no-track', primaryTrack: '', trackOverride: '', additionalTracks: [] };
    const withTrack = { id: 'with-track', primaryTrack: 'Design', trackOverride: '', additionalTracks: [] };
    const result = groupByTrack([noTrack, withTrack]);
    expect(result.map(([track]) => track)).to.deep.equal(['Design']);
  });

  it('places a session with additional tracks into every one of its swimlanes', () => {
    const s = { id: 's-1', primaryTrack: 'Design', trackOverride: '', additionalTracks: ['Video'] };
    const result = groupByTrack([s]);
    expect(result.map(([track]) => track)).to.have.members(['Design', 'Video']);
    result.forEach(([, sessions]) => expect(sessions.map((x) => x.id)).to.deep.equal(['s-1']));
  });

  it('orders swimlanes per the authored swimlaneOrder ([{track,displayName,enabled}], not a plain string array), unlisted tracks appended after', () => {
    const a = { id: 'a', primaryTrack: 'Design', trackOverride: '', additionalTracks: [] };
    const b = { id: 'b', primaryTrack: 'Video', trackOverride: '', additionalTracks: [] };
    const c = { id: 'c', primaryTrack: 'Business', trackOverride: '', additionalTracks: [] };
    const swimlaneOrder = [
      { track: 'Video', displayName: 'Video', enabled: true },
      { track: 'Business', displayName: 'Business', enabled: true },
    ];
    const result = groupByTrack([a, b, c], swimlaneOrder);
    expect(result.map(([track]) => track)).to.deep.equal(['Video', 'Business', 'Design']);
  });

  it('falls back to first-seen order when no swimlaneOrder is authored', () => {
    const a = { id: 'a', primaryTrack: 'Design', trackOverride: '', additionalTracks: [] };
    const b = { id: 'b', primaryTrack: 'Video', trackOverride: '', additionalTracks: [] };
    const result = groupByTrack([a, b]);
    expect(result.map(([track]) => track)).to.deep.equal(['Design', 'Video']);
  });

  it('drops a swimlane entirely when its swimlaneOrder entry is disabled', () => {
    const a = { id: 'a', primaryTrack: 'Design', trackOverride: '', additionalTracks: [] };
    const b = { id: 'b', primaryTrack: 'Video', trackOverride: '', additionalTracks: [] };
    const swimlaneOrder = [{ track: 'Video', displayName: 'Video', enabled: false }];
    const result = groupByTrack([a, b], swimlaneOrder);
    expect(result.map(([track]) => track)).to.deep.equal(['Design']);
  });

  it('returns the authored displayName as the 3rd tuple element, without changing the grouping key', () => {
    const a = { id: 'a', primaryTrack: 'Design', trackOverride: '', additionalTracks: [] };
    const swimlaneOrder = [{ track: 'Design', displayName: 'Creativity', enabled: true }];
    const result = groupByTrack([a], swimlaneOrder);
    expect(result[0][0]).to.equal('Design');
    expect(result[0][2]).to.equal('Creativity');
  });

  it('defaults the label to the raw swimlane name when no swimlaneOrder entry exists for it', () => {
    const a = { id: 'a', primaryTrack: 'Design', trackOverride: '', additionalTracks: [] };
    expect(groupByTrack([a])[0][2]).to.equal('Design');
  });

  it('treats an override-lane name identically to a track name in swimlaneOrder', () => {
    const overridden = { id: 'o', primaryTrack: '', trackOverride: 'Community Spotlight', additionalTracks: [] };
    const tracked = { id: 't', primaryTrack: 'Design', trackOverride: '', additionalTracks: [] };
    const swimlaneOrder = [
      { track: 'Community Spotlight', displayName: 'Community', enabled: true },
      { track: 'Design', displayName: 'Design', enabled: true },
    ];
    const result = groupByTrack([overridden, tracked], swimlaneOrder);
    expect(result.map(([track]) => track)).to.deep.equal(['Community Spotlight', 'Design']);
    expect(result[0][2]).to.equal('Community');
  });
});
