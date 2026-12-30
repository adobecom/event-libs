import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setViewport } from '@web/test-runner-commands';
import init, {
  getVideoProgress,
  computeProgressPercent,
  computeDrawerCapPx,
  computeDragCapPx,
  measureStickyHeaderBottom,
  findSessionTitle,
  findRenderedPlayer,
  clampedTitleBottom,
  resolveTopicPlaylist,
  resolveCurrentSessionTopics,
  resolvePlaylistTitle,
  applyExpandedHeightCap,
  _internals,
} from '../../../../../event-libs/v1/c2/blocks/session-video-playlist/session-video-playlist.js';
import {
  sessions, sessionsStatus, favorited, pendingActions, liveStreamActiveIds,
} from '../../../../../event-libs/v1/utils/session-store.js';
import { PLAYBACK_PHASE } from '../../../../../event-libs/v1/c2/utils/video-session.js';
import { normalizeSessions } from '../../../../../event-libs/v1/services/sessions/sessions-api.js';
import BlockMediator from '../../../../../event-libs/v1/deps/block-mediator.min.js';

const PROGRESS_STORAGE_KEY = 'session-video-playlist:progress';
const AUTOPLAY_STORAGE_KEY = 'session-video-playlist:play-all';
const ADOBE_TV_ORIGIN = 'https://video.tv.adobe.com';
const HOUR_MS = 3_600_000;

function setMeta(name, content) {
  const attr = name.includes('og:') ? 'property' : 'name';
  const meta = document.createElement('meta');
  meta.setAttribute(attr, name);
  meta.setAttribute('content', content);
  document.head.append(meta);
}

function sessionTimesMeta({ endTimeMillis = Date.now() - HOUR_MS, videos } = {}) {
  return JSON.stringify([{
    endTimeMillis,
    videos: videos ?? [{ provider: 'mpc', url: `${ADOBE_TV_ORIGIN}/v/1`, kind: 'onDemand' }],
  }]);
}

/** The `Playlist on session page` custom attribute, in the real page-metadata shape. */
function playlistAttribute(slug = 'social-media', label = 'Social Media and Marketing') {
  return JSON.stringify([{
    name: 'Playlist on session page',
    attributeId: 'c39d240a',
    inputType: 'multi-select',
    values: [{ valueId: '34c6', label, value: slug }],
  }]);
}

/** A normalized catalog session, matching what sessions-api.js produces. */
function catalogSession(overrides = {}) {
  return {
    id: 'other-1',
    rfSessionId: 'rf-other-1',
    title: 'Another Session',
    startTimeUtc: new Date(Date.now() - 2 * HOUR_MS).toISOString(),
    endTimeUtc: new Date(Date.now() - HOUR_MS).toISOString(),
    duration: 45,
    // Any one provider id is enough to count as having a video (see hasVideoSource).
    mpcId: '3458940',
    youTubeId: '',
    mrDvrVideoId: '',
    videoDuration: '',
    playlistAssignment: ['social-media'],
    sessionPageUrl: '/sessions/another-session',
    thumbnailUrl: 'https://example.com/thumb.png',
    // null means "no delay authored"; a real 0 means "from the event's start".
    dvrDelayHours: null,
    ...overrides,
  };
}

function buildPage() {
  const main = document.createElement('main');

  const videoSection = document.createElement('div');
  videoSection.className = 'section session-video-container';
  const fullWidthPlayer = document.createElement('div');
  fullWidthPlayer.className = 'session-video-player';
  videoSection.append(fullWidthPlayer);

  const playlistSection = document.createElement('div');
  playlistSection.className = 'section session-video-playlist-container';
  const heading = document.createElement('h1');
  heading.textContent = 'Current Session Title';
  const playlistPlayer = document.createElement('div');
  playlistPlayer.className = 'session-video-player';
  const playlist = document.createElement('div');
  playlist.className = 'session-video-playlist';
  const sibling = document.createElement('div');
  sibling.className = 'event-featured-products';
  playlistSection.append(heading, playlistPlayer, playlist, sibling);

  main.append(videoSection, playlistSection);
  document.body.append(main);
  return {
    videoSection, fullWidthPlayer, playlistSection, playlistPlayer, playlist, sibling,
  };
}

function addConfigRow(el, key, value) {
  const row = document.createElement('div');
  const keyCell = document.createElement('div');
  keyCell.textContent = key;
  const valueCell = document.createElement('div');
  valueCell.textContent = value;
  row.append(keyCell, valueCell);
  el.append(row);
}

const flush = () => new Promise((resolve) => { setTimeout(resolve, 0); });

// The playlist now renders ONLY when the player signals it has an ON_DEMAND video (it mirrors the
// player and never renders alone, and never alongside a DVR replay). Tests that expect a render
// must init, then fire the player's playable signal (ON_DEMAND) for the current session, then flush.
const firePlayable = (sessionId = 'cur', phase = PLAYBACK_PHASE.ON_DEMAND) => window.dispatchEvent(
  new CustomEvent('session-video-player:playable', { detail: { sessionId, phase } }),
);
async function initAndPlay(playlist, sessionId = 'cur') {
  await init(playlist);
  await flush();
  firePlayable(sessionId);
  await flush();
}

describe('session-video-playlist', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    localStorage.clear();
    sessions.value = [];
    sessionsStatus.value = 'idle';
    favorited.value = new Set();
    pendingActions.value = new Set();
    liveStreamActiveIds.value = new Set();
    window.lana = { log: sinon.stub() };
    // Now that the playlist renders real rows in far more tests (it's gated on the player's
    // playable signal via initAndPlay), any stray autoplay `ended` event could call the real
    // _internals.navigate → a full page reload that detaches the WTR frame and wipes the run.
    // Stub the navigation seam globally; the auto-advance test reads this same stub to assert.
    sinon.stub(_internals, 'navigate');
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('computeProgressPercent', () => {
    it('is 0 without saved progress', () => {
      expect(computeProgressPercent(null)).to.equal(0);
    });

    it('is 100 when flagged completed, regardless of the numbers', () => {
      expect(computeProgressPercent({ completed: true, secondsWatched: 1, length: 100 }))
        .to.equal(100);
    });

    it('is 0 when the length is unknown', () => {
      expect(computeProgressPercent({ secondsWatched: 50, length: null })).to.equal(0);
    });

    it('is the watched fraction, clamped to 0-100', () => {
      expect(computeProgressPercent({ secondsWatched: 25, length: 100 })).to.equal(25);
      expect(computeProgressPercent({ secondsWatched: 500, length: 100 })).to.equal(100);
      expect(computeProgressPercent({ secondsWatched: -5, length: 100 })).to.equal(0);
    });
  });

  describe('clampedTitleBottom', () => {
    it('uses the title\'s real bottom when it fits inside the line cap', () => {
      expect(clampedTitleBottom(100, 40, 20, 2)).to.equal(140);
    });

    it('clamps to exactly lineCap lines when the title wraps past it', () => {
      expect(clampedTitleBottom(100, 200, 20, 2)).to.equal(140);
    });
  });

  describe('computeDrawerCapPx', () => {
    it('falls back to 70% of the viewport when the title is unmeasured', () => {
      expect(computeDrawerCapPx(1000, null, { floor: 75 })).to.equal(700);
    });

    it('never returns less than the floor', () => {
      expect(computeDrawerCapPx(100, null, { floor: 300 })).to.equal(300);
    });

    it('avoids covering the title', () => {
      expect(computeDrawerCapPx(1000, 200, { gap: 16 })).to.equal(784);
    });

    it('takes whichever of title/player is more restrictive', () => {
      expect(computeDrawerCapPx(1000, 200, { gap: 0, playerBottom: 400 })).to.equal(600);
    });

    it('still avoids the player when the title is unmeasured (MWPW-212790)', () => {
      expect(computeDrawerCapPx(1180, null, {
        floor: 95, gap: 16, topGap: 100, playerBottom: 472, minExpanded: 150,
      })).to.equal(692);
      expect(computeDrawerCapPx(600, null, {
        floor: 95, gap: 16, playerBottom: 500, minExpanded: 150,
      })).to.equal(150);
    });

    it('respects minExpanded even when both constraints would squeeze smaller', () => {
      expect(computeDrawerCapPx(1000, 980, { gap: 16, minExpanded: 150 })).to.equal(150);
    });

    it('never exceeds the viewport when the title is scrolled above it (negative bottom)', () => {
      // Scrolled down: title's getBoundingClientRect top/bottom go negative, so titleCap
      // would balloon past the viewport — the drawer must stay within viewport - gap.
      expect(computeDrawerCapPx(1000, -300, { gap: 16, topGap: 100 })).to.equal(900);
    });
  });

  describe('computeDragCapPx', () => {
    it('stops the drag at the bottom of the sticky GNAV', () => {
      expect(computeDragCapPx(560, 80)).to.equal(480);
    });

    it('allows the full viewport when there is no header or it is scrolled away', () => {
      expect(computeDragCapPx(560, 0)).to.equal(560);
      expect(computeDragCapPx(560, -40)).to.equal(560);
      expect(computeDragCapPx(560, undefined)).to.equal(560);
    });
  });

  describe('measureStickyHeaderBottom', () => {
    let header;

    afterEach(() => header?.remove());

    it('returns 0 when the page has no GNAV', () => {
      expect(measureStickyHeaderBottom()).to.equal(0);
    });

    it('returns the bottom edge of the GNAV', () => {
      header = document.createElement('header');
      header.className = 'global-navigation';
      header.style.cssText = 'position: fixed; top: 0; left: 0; height: 80px; width: 100px;';
      document.body.append(header);
      expect(measureStickyHeaderBottom()).to.equal(80);
    });

    it('returns 0 when the GNAV is above the viewport', () => {
      header = document.createElement('header');
      header.className = 'global-navigation';
      header.style.cssText = 'position: fixed; top: -200px; left: 0; height: 80px; width: 100px;';
      document.body.append(header);
      expect(measureStickyHeaderBottom()).to.equal(0);
    });
  });

  // MWPW-212790: the drawer measures these each time, inside the playlist's original section.
  describe('findSessionTitle / findRenderedPlayer', () => {
    let section;

    beforeEach(() => {
      section = document.createElement('div');
      section.className = 'section';
      document.body.append(section);
    });
    afterEach(() => section.remove());

    it('returns null without a section or a rendered heading', () => {
      expect(findSessionTitle(null)).to.equal(null);
      expect(findRenderedPlayer(null)).to.equal(null);
      section.innerHTML = '<h2 style="display: none">Session resources</h2>';
      expect(findSessionTitle(section)).to.equal(null);
    });

    it('skips a hidden heading that comes first in the section', () => {
      section.innerHTML = `
        <h2 class="hidden" style="display: none">Session resources</h2>
        <h2 class="featured">Featured products</h2>`;
      expect(findSessionTitle(section)).to.equal(section.querySelector('.featured'));
    });

    it('prefers the session <h1> once it has rendered, even after other headings', () => {
      section.innerHTML = `
        <h2 class="hidden" style="display: none">Session resources</h2>
        <h2>Featured products</h2>`;
      const title = document.createElement('h1');
      title.textContent = 'Session title';
      section.prepend(title);
      expect(findSessionTitle(section)).to.equal(title);
    });

    it('skips an empty placeholder player and returns the rendered one', () => {
      section.innerHTML = `
        <div class="session-video-player placeholder"><div></div></div>
        <div class="session-video-player real" style="height: 200px"></div>`;
      expect(findRenderedPlayer(section)).to.equal(section.querySelector('.real'));
    });

    it('returns null when no player has rendered yet', () => {
      section.innerHTML = '<div class="session-video-player"></div>';
      expect(findRenderedPlayer(section)).to.equal(null);
    });
  });

  describe('resolveCurrentSessionTopics', () => {
    it('returns the attribute slugs', () => {
      expect(resolveCurrentSessionTopics(JSON.parse(playlistAttribute())))
        .to.deep.equal(['social-media']);
    });

    it('returns an empty list when the attribute is absent or metadata is null', () => {
      expect(resolveCurrentSessionTopics(null)).to.deep.equal([]);
      expect(resolveCurrentSessionTopics([{ name: 'Track', values: [{ value: 'x' }] }]))
        .to.deep.equal([]);
    });
  });

  describe('resolvePlaylistTitle', () => {
    it('prefers the attribute label over an authored title', () => {
      expect(resolvePlaylistTitle(JSON.parse(playlistAttribute()), 'Authored'))
        .to.equal('Social Media and Marketing');
    });

    it('falls back to the authored title when no label is available', () => {
      expect(resolvePlaylistTitle(null, 'Authored')).to.equal('Authored');
    });

    it('falls back to "More like this" when neither is available', () => {
      expect(resolvePlaylistTitle(null, '')).to.equal('More like this');
    });
  });

  describe('resolveTopicPlaylist', () => {
    const topics = ['social-media'];

    it('returns nothing when the current session has no topics', () => {
      expect(resolveTopicPlaylist('cur', [], [catalogSession()], 1)).to.deep.equal([]);
    });

    it('excludes the current session from its own playlist', () => {
      const rows = resolveTopicPlaylist('other-1', topics, [catalogSession()], 1);
      expect(rows).to.deep.equal([]);
    });

    it('excludes sessions with no video source', () => {
      const rows = resolveTopicPlaylist('cur', topics, [catalogSession({ mpcId: '', youTubeId: '', mrDvrVideoId: '' })], 1);
      expect(rows).to.deep.equal([]);
    });

    it('excludes sessions whose playlistAssignment does not intersect', () => {
      const rows = resolveTopicPlaylist('cur', topics, [catalogSession({ playlistAssignment: ['other-topic'] })], 1);
      expect(rows).to.deep.equal([]);
    });

    it('returns nothing when fewer than minSessions qualify', () => {
      expect(resolveTopicPlaylist('cur', topics, [catalogSession()], 4)).to.deep.equal([]);
    });

    it('returns qualifying rows once the minimum is met', () => {
      const list = [
        catalogSession({ id: 'a' }),
        catalogSession({ id: 'b' }),
      ];
      expect(resolveTopicPlaylist('cur', topics, list, 2).map((s) => s.id))
        .to.deep.equal(['a', 'b']);
    });

    it('sorts ascending by start time', () => {
      const older = catalogSession({ id: 'older', startTimeUtc: new Date(Date.now() - 5 * HOUR_MS).toISOString() });
      const newer = catalogSession({ id: 'newer', startTimeUtc: new Date(Date.now() - 2 * HOUR_MS).toISOString() });
      expect(resolveTopicPlaylist('cur', topics, [newer, older], 2).map((s) => s.id))
        .to.deep.equal(['older', 'newer']);
    });

    it('sorts sessions with no start time (IPOD) after scheduled ones', () => {
      const scheduled = catalogSession({ id: 'scheduled' });
      const ipod = catalogSession({ id: 'ipod', startTimeUtc: '', endTimeUtc: '', hasOnDemandFormat: true, dvrDelayHours: 1 });
      const eventStartMs = Date.now() - 5 * HOUR_MS;
      expect(resolveTopicPlaylist('cur', topics, [ipod, scheduled], 2, eventStartMs).map((s) => s.id))
        .to.deep.equal(['scheduled', 'ipod']);
    });

    // dvrDelayHours is removed from the catalog once the on-demand asset is actually
    // available — its absence is a ready-now signal, not "gate forever".
    it('includes an IPOD session with no authored DVR delay once the event has started', () => {
      const ipod = catalogSession({ id: 'ipod', startTimeUtc: '', endTimeUtc: '', hasOnDemandFormat: true, dvrDelayHours: null });
      const eventStartMs = Date.now() - HOUR_MS;
      expect(resolveTopicPlaylist('cur', topics, [ipod], 1, eventStartMs).map((s) => s.id))
        .to.deep.equal(['ipod']);
    });

    // A real 0 is not the same as "unset": it means available from the event's start, so
    // it still has to be measured against eventStartMs rather than passing unconditionally.
    it('includes an IPOD session with a 0h DVR delay once the event has started', () => {
      const ipod = catalogSession({ id: 'ipod', startTimeUtc: '', endTimeUtc: '', hasOnDemandFormat: true, dvrDelayHours: 0 });
      const eventStartMs = Date.now() - HOUR_MS;
      expect(resolveTopicPlaylist('cur', topics, [ipod], 1, eventStartMs).map((s) => s.id))
        .to.deep.equal(['ipod']);
    });

    it('excludes an IPOD session with a 0h DVR delay before the event starts', () => {
      const ipod = catalogSession({ id: 'ipod', startTimeUtc: '', endTimeUtc: '', hasOnDemandFormat: true, dvrDelayHours: 0 });
      const eventStartMs = Date.now() + HOUR_MS;
      expect(resolveTopicPlaylist('cur', topics, [ipod], 1, eventStartMs)).to.deep.equal([]);
    });

    it('excludes an IPOD session whose DVR delay has not elapsed', () => {
      const ipod = catalogSession({ id: 'ipod', startTimeUtc: '', endTimeUtc: '', hasOnDemandFormat: true, dvrDelayHours: 5 });
      const eventStartMs = Date.now() - HOUR_MS;
      expect(resolveTopicPlaylist('cur', topics, [ipod], 1, eventStartMs)).to.deep.equal([]);
    });

    it('includes an IPOD session once its DVR delay has elapsed', () => {
      const ipod = catalogSession({ id: 'ipod', startTimeUtc: '', endTimeUtc: '', hasOnDemandFormat: true, dvrDelayHours: 1 });
      const eventStartMs = Date.now() - 5 * HOUR_MS;
      expect(resolveTopicPlaylist('cur', topics, [ipod], 1, eventStartMs).map((s) => s.id))
        .to.deep.equal(['ipod']);
    });

    it('excludes an IPOD session when no event start time is known at all', () => {
      const ipod = catalogSession({ id: 'ipod', startTimeUtc: '', endTimeUtc: '', hasOnDemandFormat: true, dvrDelayHours: 5 });
      expect(resolveTopicPlaylist('cur', topics, [ipod], 1, null)).to.deep.equal([]);
    });

    // Its own sessionStart/sessionEnd window still gates it while running, regardless of
    // dvrDelayHours — DVR removal only signals readiness once the session has actually ended.
    it('excludes an IPOD session with its own schedule that is still running, even with no DVR delay', () => {
      const ipod = catalogSession({
        id: 'ipod',
        startTimeUtc: new Date(Date.now() - HOUR_MS).toISOString(),
        endTimeUtc: new Date(Date.now() + HOUR_MS).toISOString(),
        hasOnDemandFormat: true,
        dvrDelayHours: null,
      });
      expect(resolveTopicPlaylist('cur', topics, [ipod], 1)).to.deep.equal([]);
    });

    it('includes an IPOD session with its own schedule once sessionEnd has passed and DVR delay is unset', () => {
      const ipod = catalogSession({
        id: 'ipod',
        startTimeUtc: new Date(Date.now() - 2 * HOUR_MS).toISOString(),
        endTimeUtc: new Date(Date.now() - HOUR_MS).toISOString(),
        hasOnDemandFormat: true,
        dvrDelayHours: null,
      });
      expect(resolveTopicPlaylist('cur', topics, [ipod], 1).map((s) => s.id)).to.deep.equal(['ipod']);
    });

    it('excludes a scheduled session that has not ended yet', () => {
      const upcoming = catalogSession({
        id: 'upcoming',
        startTimeUtc: new Date(Date.now() + HOUR_MS).toISOString(),
        endTimeUtc: new Date(Date.now() + 2 * HOUR_MS).toISOString(),
      });
      expect(resolveTopicPlaylist('cur', topics, [upcoming], 1)).to.deep.equal([]);
    });
  });

  /**
   * MUST run before any other init()-driven suite: initTierOneEventConfig() latches on
   * its first successful read and exposes no reset, so whichever test configures it first
   * fixes the event start time for the rest of this file.
   */
  describe('event start time (Tier 1 Event Configurator)', () => {
    it('premieres IPOD rows against the authored eventStartDateTime, not page metadata', async () => {
      // Event started 10h ago per the configurator, so a 5h DVR delay has elapsed.
      setMeta('tier-1-event-config', JSON.stringify({
        eventStartDateTime: Date.now() - 10 * HOUR_MS,
      }));
      // Deliberately contradicts it: if this page-level value were still being used, the
      // 5h delay would NOT have elapsed and the row would be excluded.
      setMeta('local-start-time-millis', String(Date.now() - HOUR_MS));
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      setMeta('custom-attributes', playlistAttribute());

      const { playlist } = buildPage();
      addConfigRow(playlist, 'minimum-sessions', '2');
      sessions.value = [
        catalogSession({
          id: 'ipod-a', startTimeUtc: '', endTimeUtc: '', dvrDelayHours: 5,
        }),
        catalogSession({
          id: 'ipod-b', startTimeUtc: '', endTimeUtc: '', dvrDelayHours: 5,
        }),
      ];

      await initAndPlay(playlist);

      const renderedIds = [...playlist.querySelectorAll('.session-video-playlist-row')]
        .map((row) => row.dataset.itemId);
      expect(renderedIds).to.include('ipod-a');
      expect(renderedIds).to.include('ipod-b');
    });
  });

  describe('init() render gates', () => {
    it('removes the block when no session-id is available', async () => {
      const { playlist } = buildPage();
      setMeta('session-times', sessionTimesMeta());

      await init(playlist);

      expect(playlist.isConnected).to.be.false;
    });

    it('removes the block when no video has an embeddable provider', async () => {
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta({
        videos: [{ provider: 'vimeo', url: 'https://vimeo.com/1', kind: 'onDemand' }],
      }));

      await init(playlist);

      expect(playlist.isConnected).to.be.false;
    });

    it('waits (does not remove or render) while the session has not ended', async () => {
      const before = BlockMediator.get('videoLayoutDecision');
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta({ endTimeMillis: Date.now() + HOUR_MS }));

      await initAndPlay(playlist);

      // Not removed — the block stays to render once the session ends. And crucially it must NOT
      // announce a decision of its own while merely waiting (which would strand the player behind
      // a permanent full-width layout). BlockMediator is a module singleton with no reset, so we
      // assert the decision is UNCHANGED from before this init rather than a fixed value.
      expect(playlist.isConnected).to.be.true;
      expect(playlist.querySelector('.session-video-playlist-list')).to.not.exist;
      expect(BlockMediator.get('videoLayoutDecision')).to.deep.equal(before);
    });

    it('renders ONLY once the player signals playable, not merely because the catalog is ready', async () => {
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      setMeta('custom-attributes', playlistAttribute());
      addConfigRow(playlist, 'minimum-sessions', '2');
      sessions.value = [
        catalogSession({ id: 'a', title: 'Session A' }),
        catalogSession({ id: 'b', title: 'Session B' }),
      ];

      await init(playlist);
      await flush();
      // Catalog is ready with qualifying sessions, but the player hasn't become playable yet —
      // the playlist mirrors the player and must NOT render on its own.
      expect(playlist.querySelector('.session-video-playlist-list')).to.not.exist;

      // Only the player's playable signal renders it.
      firePlayable();
      await flush();
      expect(playlist.querySelector('.session-video-playlist-list')).to.exist;
      expect(BlockMediator.get('videoLayoutDecision')).to.deep.equal({ hasPlaylist: true });
    });

    it('renders when the player fires session-video-player:playable, even before the session\'s own end time', async () => {
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      // End time is in the FUTURE — the old clock gate would have blocked rendering, but the
      // player signal now drives it, so it renders regardless of the schedule.
      setMeta('session-times', sessionTimesMeta({ endTimeMillis: Date.now() + HOUR_MS }));
      setMeta('custom-attributes', playlistAttribute());
      addConfigRow(playlist, 'minimum-sessions', '2');
      sessions.value = [
        catalogSession({ id: 'a', title: 'Session A' }),
        catalogSession({ id: 'b', title: 'Session B' }),
      ];

      await initAndPlay(playlist);

      expect(playlist.querySelector('.session-video-playlist-list')).to.exist;
    });

    it('does NOT render during a DVR replay (DVR_BUFFER phase) — playlist is on-demand only', async () => {
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta({ endTimeMillis: Date.now() - HOUR_MS }));
      setMeta('custom-attributes', playlistAttribute());
      addConfigRow(playlist, 'minimum-sessions', '2');
      sessions.value = [
        catalogSession({ id: 'a', title: 'Session A' }),
        catalogSession({ id: 'b', title: 'Session B' }),
      ];

      await init(playlist);
      await flush();
      firePlayable('cur', PLAYBACK_PHASE.DVR_BUFFER);
      await flush();

      expect(playlist.querySelector('.session-video-playlist-list')).to.not.exist;
    });

    it('renders once the phase flips from DVR_BUFFER to ON_DEMAND', async () => {
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta({ endTimeMillis: Date.now() - HOUR_MS }));
      setMeta('custom-attributes', playlistAttribute());
      addConfigRow(playlist, 'minimum-sessions', '2');
      sessions.value = [
        catalogSession({ id: 'a', title: 'Session A' }),
        catalogSession({ id: 'b', title: 'Session B' }),
      ];

      await init(playlist);
      await flush();
      firePlayable('cur', PLAYBACK_PHASE.DVR_BUFFER);
      await flush();
      expect(playlist.querySelector('.session-video-playlist-list')).to.not.exist;

      firePlayable('cur', PLAYBACK_PHASE.ON_DEMAND);
      await flush();
      expect(playlist.querySelector('.session-video-playlist-list')).to.exist;
    });

    it('removes itself if the phase reverts from ON_DEMAND back to a non-on-demand phase', async () => {
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta({ endTimeMillis: Date.now() - HOUR_MS }));
      setMeta('custom-attributes', playlistAttribute());
      addConfigRow(playlist, 'minimum-sessions', '2');
      sessions.value = [
        catalogSession({ id: 'a', title: 'Session A' }),
        catalogSession({ id: 'b', title: 'Session B' }),
      ];

      await init(playlist);
      await flush();
      firePlayable('cur', PLAYBACK_PHASE.ON_DEMAND);
      await flush();
      expect(playlist.querySelector('.session-video-playlist-list')).to.exist;
      expect(playlist.isConnected).to.be.true;

      // Poll flips the session back to live → playlist must not linger.
      firePlayable('cur', PLAYBACK_PHASE.WATCH_LIVE);
      await flush();
      expect(playlist.isConnected).to.be.false;
    });

    it('removes the block when the catalog is already ready but empty', async () => {
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      sessionsStatus.value = 'ready';

      await initAndPlay(playlist);

      expect(playlist.isConnected).to.be.false;
    });

    it('removes the block when the catalog fetch has already errored', async () => {
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      sessionsStatus.value = 'error';

      await initAndPlay(playlist);

      expect(playlist.isConnected).to.be.false;
    });

    it('removes the block when the catalog errors AFTER the player signals playable', async () => {
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      sessionsStatus.value = 'loading';

      await initAndPlay(playlist);
      firePlayable();
      await flush();
      expect(playlist.isConnected).to.be.true;

      sessionsStatus.value = 'error';
      await flush();

      expect(playlist.isConnected).to.be.false;
    });

    it('removes the block when no topic attribute is authored', async () => {
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      sessions.value = [catalogSession()];

      await initAndPlay(playlist);

      expect(playlist.isConnected).to.be.false;
    });

    it('removes the block when too few sessions qualify', async () => {
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      setMeta('custom-attributes', playlistAttribute());
      sessions.value = [catalogSession()];

      await initAndPlay(playlist);

      expect(playlist.isConnected).to.be.false;
    });

    it('stays mounted and idle (does not render or remove) until the player becomes playable', async () => {
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      setMeta('custom-attributes', playlistAttribute());
      sessions.value = [catalogSession({ id: 'a' }), catalogSession({ id: 'b' })];
      addConfigRow(playlist, 'minimum-sessions', '2');

      await init(playlist);
      await flush();

      // No playable signal yet — the session may still reach a playable phase later (e.g.
      // DVR-buffer with no asset now → on-demand with an mpc id later), so we must NOT tear down.
      expect(playlist.isConnected).to.be.true;
      expect(playlist.querySelector('.session-video-playlist-list')).to.not.exist;
      // ...and while idle it stays hidden (no .is-rendered) so it never sits as an empty box.
      expect(playlist.classList.contains('is-rendered')).to.be.false;

      // A later playable signal still renders it — and reveals it.
      firePlayable();
      await flush();
      expect(playlist.querySelector('.session-video-playlist-list')).to.exist;
      expect(playlist.classList.contains('is-rendered')).to.be.true;
    });

    it('does not render on its own without a player signal', async () => {
      const { playlist } = buildPage();
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      setMeta('custom-attributes', playlistAttribute());
      sessions.value = [catalogSession({ id: 'a' }), catalogSession({ id: 'b' })];
      addConfigRow(playlist, 'minimum-sessions', '2');

      await init(playlist);
      await flush();

      // Still mounted, but nothing rendered and no layout decision announced yet.
      expect(playlist.isConnected).to.be.true;
      expect(playlist.querySelector('.session-video-playlist-list')).to.not.exist;
    });

    it('dispatches session-video-playlist:removed when it removes itself', async () => {
      const { playlist } = buildPage();
      setMeta('session-times', sessionTimesMeta());
      const onRemoved = sinon.stub();
      window.addEventListener('session-video-playlist:removed', onRemoved);

      await initAndPlay(playlist);
      window.removeEventListener('session-video-playlist:removed', onRemoved);

      expect(onRemoved.called).to.be.true;
    });
  });

  describe('layout decision side effects', () => {
    beforeEach(() => {
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
    });

    // The playlist no longer removes/collapses any Milo section — it only publishes its yes/no
    // layout decision, and each losing player instance hides itself. Removing a section retriggers
    // Milo's loadArea (grid-column re-loads a fragment from a leftover playlist-row link) and loops.
    it('announces hasPlaylist:true and does not collapse the video container when it renders', async () => {
      setMeta('custom-attributes', playlistAttribute());
      const { playlist, videoSection } = buildPage();
      sessions.value = [catalogSession({ id: 'a' }), catalogSession({ id: 'b' })];
      addConfigRow(playlist, 'minimum-sessions', '2');

      await initAndPlay(playlist);

      expect(BlockMediator.get('videoLayoutDecision')).to.deep.equal({ hasPlaylist: true });
      expect(videoSection.classList.contains('is-collapsing')).to.be.false;
      expect(videoSection.isConnected).to.be.true;
    });

    it('announces hasPlaylist:false without collapsing sibling sections when empty', async () => {
      const { playlist, playlistSection, sibling } = buildPage();
      // Terminal-but-empty catalog: nothing to show, so this block removes itself and
      // announces hasPlaylist:false.
      sessionsStatus.value = 'ready';

      await initAndPlay(playlist);

      expect(BlockMediator.get('videoLayoutDecision')).to.deep.equal({ hasPlaylist: false });
      expect(playlistSection.classList.contains('is-collapsing')).to.be.false;
      expect(sibling.classList.contains('is-collapsing')).to.be.false;
      expect(sibling.isConnected).to.be.true;
    });
  });

  describe('rendering', () => {
    let playlist;

    beforeEach(async () => {
      setMeta('session-id', 'cur');
      setMeta('session-code', 'OS552');
      setMeta('session-times', sessionTimesMeta());
      setMeta('custom-attributes', playlistAttribute());
      ({ playlist } = buildPage());
      addConfigRow(playlist, 'minimum-sessions', '2');
      sessions.value = [
        catalogSession({ id: 'a', title: 'Session A' }),
        catalogSession({ id: 'b', title: 'Session B & <b>' }),
      ];
      await initAndPlay(playlist);
    });

    it('shows session titles as text, exactly as written', () => {
      const titles = [...playlist.querySelectorAll('.session-video-playlist-row-title')]
        .map((title) => title.textContent);
      expect(titles).to.include.members(['Session A', 'Session B & <b>']);
    });

    it('renders one row per qualifying session plus the current one', () => {
      expect(playlist.querySelectorAll('.session-video-playlist-row')).to.have.lengthOf(3);
    });

    it('uses the attribute label as the playlist title', () => {
      expect(playlist.querySelector('.session-video-playlist-title').textContent)
        .to.equal('Social Media and Marketing');
    });

    it('shows the next session in the collapsed "Up next" peek', () => {
      expect(playlist.querySelector('.session-video-playlist-up-next-label').textContent)
        .to.equal('Up next');
      expect(playlist.querySelector('.session-video-playlist-up-next-title').textContent)
        .to.not.equal('');
    });

    it('marks the current session\'s row as now playing', () => {
      const playing = playlist.querySelector('.session-video-playlist-row.is-playing');
      expect(playing.dataset.itemId).to.equal('cur');
      expect(playing.getAttribute('aria-current')).to.equal('true');
    });

    it('links each row to its own session page', () => {
      const row = [...playlist.querySelectorAll('.session-video-playlist-row')]
        .find((r) => r.dataset.itemId === 'a');
      expect(row.querySelector('a.session-video-playlist-row-content').getAttribute('href'))
        .to.equal('/sessions/another-session');
    });

    it('gives the favorite button an accessible name per the Figma spec', () => {
      const row = [...playlist.querySelectorAll('.session-video-playlist-row')]
        .find((r) => r.dataset.itemId === 'a');
      expect(row.querySelector('.session-video-playlist-row-favorite').getAttribute('aria-label'))
        .to.equal('Favorite Session A');
    });

    it('names the current session from page metadata when it is not in the catalog (MWPW-211083)', () => {
      const row = [...playlist.querySelectorAll('.session-video-playlist-row')]
        .find((r) => r.dataset.itemId === 'cur');
      expect(row.getAttribute('daa-lh').startsWith('OS552|')).to.be.true;
    });

    it('names the session on each row as daa-lh (MWPW-211083)', () => {
      const row = [...playlist.querySelectorAll('.session-video-playlist-row')]
        .find((r) => r.dataset.itemId === 'a');
      expect(row.getAttribute('daa-lh')).to.include('Session A');
    });

    it('gives the play button its own accessible name', () => {
      const row = [...playlist.querySelectorAll('.session-video-playlist-row')]
        .find((r) => r.dataset.itemId === 'a');
      expect(row.querySelector('.session-video-playlist-row-play').getAttribute('aria-label'))
        .to.equal('Play Session A');
    });

    it('reflects a favorited session in the button state', () => {
      favorited.value = new Set(['a']);
      const row = [...playlist.querySelectorAll('.session-video-playlist-row')]
        .find((r) => r.dataset.itemId === 'a');
      const button = row.querySelector('.session-video-playlist-row-favorite');

      expect(button.getAttribute('aria-pressed')).to.equal('true');
      expect(button.getAttribute('aria-label')).to.equal('Unfavorite Session A');
    });

    /**
     * The favorited state is carried by the icon SHAPE, not a colour change — the solid
     * heart's path is a single closed fill, whereas the outline's is a two-subpath donut
     * (its second `M` cuts the hollow centre). Matching event-session-details' own button.
     */
    it('swaps the outline heart for a solid one when favorited', () => {
      const row = [...playlist.querySelectorAll('.session-video-playlist-row')]
        .find((r) => r.dataset.itemId === 'a');
      const button = row.querySelector('.session-video-playlist-row-favorite');
      const subpathCount = () => (button.querySelector('path').getAttribute('d').match(/M/g) || []).length;

      expect(subpathCount(), 'unfavorited heart should be a hollow outline').to.be.greaterThan(1);

      favorited.value = new Set(['a']);

      expect(subpathCount(), 'favorited heart should be a single solid shape').to.equal(1);
    });

    it('renders the row progress bar from saved progress', async () => {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({
        a: { secondsWatched: 50, length: 100, completed: false },
      }));
      const { playlist: fresh } = buildPage();
      addConfigRow(fresh, 'minimum-sessions', '2');
      await initAndPlay(fresh);

      const row = [...fresh.querySelectorAll('.session-video-playlist-row')]
        .find((r) => r.dataset.itemId === 'a');
      expect(row.querySelector('.session-video-playlist-row-progress-fill').style.width).to.equal('50%');
    });

    it('exposes the saved progress through getVideoProgress', () => {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({
        a: { secondsWatched: 10, length: 100, completed: false },
      }));
      expect(getVideoProgress('a')).to.include({ secondsWatched: 10 });
    });

    it('starts expanded on desktop widths', () => {
      // The suite runs in a desktop-width headless viewport.
      expect(playlist.classList.contains('is-expanded')).to.equal(window.innerWidth >= 1024);
    });

    it('toggles expansion via the chevron', () => {
      const toggle = playlist.querySelector('.session-video-playlist-toggle');
      const before = playlist.classList.contains('is-expanded');

      toggle.click();

      expect(playlist.classList.contains('is-expanded')).to.equal(!before);
      expect(toggle.getAttribute('aria-expanded')).to.equal(String(!before));
    });
  });

  describe('thumbnail sources', () => {
    async function renderThumbnails(catalog) {
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      setMeta('custom-attributes', playlistAttribute());
      setMeta('og:image', 'https://example.com/page.png');
      const { playlist } = buildPage();
      addConfigRow(playlist, 'minimum-sessions', '2');
      addConfigRow(playlist, 'default-thumbnail', 'https://example.com/default.png');
      sessions.value = normalizeSessions(catalog);
      await initAndPlay(playlist);
      return playlist;
    }

    function thumbnailSrc(playlist, id) {
      return playlist.querySelector(`[data-item-id="${id}"] .session-video-playlist-row-thumb`)
        ?.getAttribute('src');
    }

    it('prefers the video poster over the session thumbnail and authored default, including the current row', async () => {
      const poster = 'https://images-tv.adobe.com/mpcv3/poster-960x540.jpg';
      const playlist = await renderThumbnails([
        catalogSession({ id: 'cur', videoPosterUrl: poster }),
        catalogSession({ id: 'a', videoPosterUrl: ` ${poster} ` }),
        catalogSession({ id: 'b' }),
      ]);

      expect(thumbnailSrc(playlist, 'cur')).to.equal(poster);
      expect(thumbnailSrc(playlist, 'a')).to.equal(poster);
      expect(thumbnailSrc(playlist, 'b')).to.equal('https://example.com/thumb.png');
    });

    it('keeps session thumbnails when the video poster is missing or blank and keeps the page-image fallback', async () => {
      const playlist = await renderThumbnails(
        [undefined, null, '', ' \t '].map((videoPosterUrl, index) => catalogSession({
          id: `session-${index}`, videoPosterUrl,
        })),
      );

      [0, 1, 2, 3].forEach((index) => {
        expect(thumbnailSrc(playlist, `session-${index}`)).to.equal('https://example.com/thumb.png');
      });
      expect(thumbnailSrc(playlist, 'cur')).to.equal('https://example.com/page.png');
    });

    it('uses the authored default when neither a video poster nor a session thumbnail is provided', async () => {
      const playlist = await renderThumbnails([
        catalogSession({ id: 'a', thumbnailUrl: null }),
        catalogSession({ id: 'b', videoPosterUrl: ' ', thumbnailUrl: '' }),
      ]);

      expect(thumbnailSrc(playlist, 'a')).to.equal('https://example.com/default.png');
      expect(thumbnailSrc(playlist, 'b')).to.equal('https://example.com/default.png');
    });
  });

  describe('hide-progress-bar', () => {
    async function renderWithHideProgress(hideValue) {
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      setMeta('custom-attributes', playlistAttribute());
      const { playlist } = buildPage();
      addConfigRow(playlist, 'minimum-sessions', '2');
      if (hideValue != null) addConfigRow(playlist, 'hide-progress-bar', hideValue);
      sessions.value = [
        catalogSession({ id: 'a', title: 'Session A' }),
        catalogSession({ id: 'b', title: 'Session B' }),
      ];
      await initAndPlay(playlist);
      return playlist;
    }

    it('shows the progress bar and duration by default', async () => {
      const playlist = await renderWithHideProgress(null);
      expect(playlist.querySelector('.session-video-playlist-row-progress')).to.exist;
      expect(playlist.querySelector('.session-video-playlist-row-duration')).to.exist;
    });

    it('omits the progress bar and duration from every row when true', async () => {
      const playlist = await renderWithHideProgress('true');
      expect(playlist.querySelector('.session-video-playlist-row-progress')).to.not.exist;
      expect(playlist.querySelector('.session-video-playlist-row-progress-track')).to.not.exist;
      expect(playlist.querySelector('.session-video-playlist-row-duration')).to.not.exist;
      // Rows themselves still render — only the progress element is skipped.
      expect(playlist.querySelectorAll('.session-video-playlist-row')).to.have.lengthOf(3);
    });

    it('still shows the progress bar when the value is not exactly "true"', async () => {
      const playlist = await renderWithHideProgress('false');
      expect(playlist.querySelector('.session-video-playlist-row-progress')).to.exist;
    });

    it('parses the value case-insensitively', async () => {
      const playlist = await renderWithHideProgress('TRUE');
      expect(playlist.querySelector('.session-video-playlist-row-progress')).to.not.exist;
    });
  });

  describe('show more', () => {
    async function renderWithRows(count) {
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      setMeta('custom-attributes', playlistAttribute());
      const { playlist } = buildPage();
      addConfigRow(playlist, 'minimum-sessions', '1');
      addConfigRow(playlist, 'maximum-sessions', '10');
      sessions.value = Array.from({ length: count }, (unused, i) => catalogSession({
        id: `s${i}`,
        title: `Session ${i}`,
        startTimeUtc: new Date(Date.now() - (count - i) * HOUR_MS).toISOString(),
      }));
      await initAndPlay(playlist);
      return playlist;
    }

    it('is absent with four rows or fewer', async () => {
      const playlist = await renderWithRows(3);
      expect(playlist.querySelector('.session-video-playlist-show-more')).to.not.exist;
    });

    it('appears once there are more than four rows', async () => {
      const playlist = await renderWithRows(6);
      expect(playlist.querySelector('.session-video-playlist-show-more')).to.exist;
    });

    it('keeps playlist scrolling native instead of letting page-level Lenis consume input', async () => {
      const playlist = await renderWithRows(6);
      const wrapper = playlist.querySelector('.session-video-playlist-wrapper');

      expect(wrapper.hasAttribute('data-lenis-prevent')).to.be.true;
    });

    it('toggles label, aria-expanded and aria-label on click', async () => {
      const playlist = await renderWithRows(6);
      const button = playlist.querySelector('.session-video-playlist-show-more');

      button.click();

      expect(button.getAttribute('aria-expanded')).to.equal('true');
      expect(button.getAttribute('aria-label')).to.equal('Show less sessions');
      expect(button.querySelector('span').textContent).to.equal('Show less');
      expect(playlist.querySelector('.session-video-playlist-list').classList.contains('is-showing-more'))
        .to.be.true;
    });

    /**
     * `maximum-sessions` caps how many rows are VISIBLE at once, not how many exist — the
     * list scrolls to reach the rest rather than dropping them. 8 qualifying sessions plus
     * the current one is 9 rows, all built, regardless of a maximum-sessions of 3.
     */
    it('builds every qualifying row regardless of maximum-sessions', async () => {
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      setMeta('custom-attributes', playlistAttribute());
      const { playlist } = buildPage();
      addConfigRow(playlist, 'minimum-sessions', '1');
      addConfigRow(playlist, 'maximum-sessions', '3');
      sessions.value = Array.from({ length: 8 }, (unused, i) => catalogSession({ id: `s${i}` }));

      await initAndPlay(playlist);

      expect(playlist.querySelectorAll('.session-video-playlist-row')).to.have.lengthOf(9);
    });

    // The cap is a max-height, not a fixed height, so a list shorter than the cap sizes to
    // its own content — no scrollbar and no empty space below the last row.
    it('leaves the expanded list uncapped when there are fewer rows than the maximum', async () => {
      const playlist = await renderWithRows(6);
      addConfigRow(playlist, 'maximum-sessions', '20');
      const list = playlist.querySelector('.session-video-playlist-list');

      playlist.querySelector('.session-video-playlist-show-more').click();

      expect(list.style.maxHeight === '' || parseFloat(list.style.maxHeight) > list.scrollHeight)
        .to.be.true;
    });

    describe('scroll layout', () => {
      let originalViewport;

      beforeEach(() => {
        originalViewport = { width: window.innerWidth, height: window.innerHeight };
      });

      afterEach(async () => {
        await setViewport(originalViewport);
      });

      async function renderStyledRows(count) {
        const playlist = await renderWithRows(count);
        playlist.style.width = getComputedStyle(playlist).flexBasis;
        const stylesheet = document.getElementById('session-video-playlist-css');
        if (!stylesheet.sheet) {
          await new Promise((resolve, reject) => {
            stylesheet.addEventListener('load', resolve, { once: true });
            stylesheet.addEventListener('error', reject, { once: true });
          });
        }
        return playlist;
      }

      [1024, 1440, 1920].forEach((width) => {
        it(`scrolls expanded desktop rows without compressing them at ${width}px`, async () => {
          await setViewport({ width, height: 900 });
          const playlist = await renderStyledRows(12);
          const wrapper = playlist.querySelector('.session-video-playlist-wrapper');
          const firstRow = playlist.querySelector('.session-video-playlist-row');
          const rowHeight = firstRow.getBoundingClientRect().height;

          playlist.querySelector('.session-video-playlist-show-more').click();

          expect(firstRow.getBoundingClientRect().height).to.be.closeTo(rowHeight, 1);
          expect(wrapper.scrollHeight).to.be.greaterThan(wrapper.clientHeight);
          wrapper.scrollTop = wrapper.scrollHeight;
          expect(wrapper.scrollTop).to.be.greaterThan(0);
          const lastRow = playlist.querySelector('.session-video-playlist-row:last-child');
          expect(lastRow.getBoundingClientRect().bottom)
            .to.be.at.most(wrapper.getBoundingClientRect().bottom + 1);

          playlist.querySelector('.session-video-playlist-show-more').click();
          expect(wrapper.style.maxHeight).to.equal('');
          expect(wrapper.scrollHeight).to.equal(wrapper.clientHeight);
        });
      });

      it('does not add scrolling when expanded desktop rows fit', async () => {
        await setViewport({ width: 1440, height: 1600 });
        const playlist = await renderStyledRows(4);
        playlist.querySelector('.session-video-playlist-show-more').click();
        const wrapper = playlist.querySelector('.session-video-playlist-wrapper');

        expect(wrapper.scrollHeight).to.equal(wrapper.clientHeight);
      });
    });

  });

  /**
   * Exercised directly rather than through init(): the cap is desktop-only and the test
   * runner's viewport width isn't guaranteed to be >= 1024px, so driving the helper with a
   * controlled DOM is what makes the arithmetic assertable at all.
   */
  describe('applyExpandedHeightCap', () => {
    const ROW_HEIGHT = 40;

    function buildList({ rowCount, expanded }) {
      const list = document.createElement('div');
      list.className = `session-video-playlist-list${expanded ? ' is-showing-more' : ''}`;
      // Inline so the real block CSS (not loaded here) isn't needed for the measurement.
      list.style.cssText = 'display: flex; flex-direction: column; row-gap: 0; padding: 0;';
      Array.from({ length: rowCount }).forEach(() => {
        const row = document.createElement('div');
        row.className = 'session-video-playlist-row';
        row.style.cssText = `height: ${ROW_HEIGHT}px; flex: 0 0 auto;`;
        list.append(row);
      });
      document.body.append(list);
      return list;
    }

    // isDesktop is passed explicitly: the test runner's viewport is 800px wide, so the
    // desktop branch would never execute if it read window.innerWidth.
    it('caps the expanded list to maximum-sessions rows', () => {
      const list = buildList({ rowCount: 9, expanded: true });

      applyExpandedHeightCap(list, 5, true);

      expect(parseFloat(list.style.maxHeight)).to.equal(ROW_HEIGHT * 5);
    });

    it('caps to the full content height when rows and maximum match', () => {
      const list = buildList({ rowCount: 5, expanded: true });

      applyExpandedHeightCap(list, 5, true);

      // Equal to the content, so it renders at natural height with nothing to scroll.
      expect(parseFloat(list.style.maxHeight)).to.equal(list.scrollHeight);
    });

    it('sets a cap taller than the content when fewer rows than the maximum', () => {
      const list = buildList({ rowCount: 5, expanded: true });

      applyExpandedHeightCap(list, 20, true);

      // A max-height above the content height never truncates and never scrolls.
      expect(parseFloat(list.style.maxHeight)).to.be.greaterThan(list.scrollHeight);
    });

    it('clears the cap when the list is collapsed', () => {
      const list = buildList({ rowCount: 9, expanded: true });
      applyExpandedHeightCap(list, 5, true);
      expect(list.style.maxHeight).to.not.equal('');

      list.classList.remove('is-showing-more');
      applyExpandedHeightCap(list, 5, true);

      expect(list.style.maxHeight).to.equal('');
    });

    it('clears the cap on mobile, where the drawer owns the height', () => {
      const list = buildList({ rowCount: 9, expanded: true });
      applyExpandedHeightCap(list, 5, true);
      expect(list.style.maxHeight).to.not.equal('');

      applyExpandedHeightCap(list, 5, false);

      expect(list.style.maxHeight).to.equal('');
    });

    it('does nothing when the list has no rows to measure', () => {
      const list = buildList({ rowCount: 0, expanded: true });

      applyExpandedHeightCap(list, 5, true);

      expect(list.style.maxHeight).to.equal('');
    });
  });

  describe('play all', () => {
    let playlist;

    beforeEach(async () => {
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      setMeta('custom-attributes', playlistAttribute());
      ({ playlist } = buildPage());
      addConfigRow(playlist, 'minimum-sessions', '2');
      // No page URL, so this playlist never auto-advances (empty data-href → the handler
      // returns before assign). Only the auto-advance test's own playlist navigates, so a
      // stray ended+autoplay event can't reload the runner via this shared instance.
      sessions.value = [
        catalogSession({ id: 'a', sessionPageUrl: '' }),
        catalogSession({ id: 'b', sessionPageUrl: '' }),
      ];
      await initAndPlay(playlist);
    });

    it('persists the toggle to localStorage', () => {
      const checkbox = playlist.querySelector('.session-video-playlist-autoplay-toggle');

      checkbox.checked = true;
      checkbox.dispatchEvent(new Event('change'));

      expect(localStorage.getItem(AUTOPLAY_STORAGE_KEY)).to.equal('true');
    });

    it('reflects a previously stored preference on render', async () => {
      localStorage.setItem(AUTOPLAY_STORAGE_KEY, 'true');
      const { playlist: fresh } = buildPage();
      addConfigRow(fresh, 'minimum-sessions', '2');
      await initAndPlay(fresh);

      expect(fresh.querySelector('.session-video-playlist-autoplay-toggle').checked).to.be.true;
    });

    // Navigation is routed through the overridable `_internals.navigate` seam because
    // window.location.assign is non-configurable and firing it for real triggers a full
    // reload that severs the Web Test Runner reporting channel (wiping the whole file's
    // results). Stubbing the seam lets us assert the navigation without any real reload.
    it('records the next href and navigates when the current session ends and autoplay is on', async () => {
      // _internals.navigate is already stubbed globally in beforeEach (to prevent real reloads).
      const navigate = _internals.navigate;
      const nextUrl = '/drafts/hnv/sessions/a';
      const { playlist: selfLinked } = buildPage();
      addConfigRow(selfLinked, 'minimum-sessions', '2');
      sessions.value = [
        catalogSession({ id: 'a', sessionPageUrl: nextUrl }),
        catalogSession({ id: 'b', sessionPageUrl: '/drafts/hnv/sessions/b' }),
      ];
      await initAndPlay(selfLinked);

      localStorage.setItem(AUTOPLAY_STORAGE_KEY, 'true');
      window.dispatchEvent(new CustomEvent('session-video-player:state', {
        detail: { sessionId: 'cur', state: 'ended' },
      }));

      expect(selfLinked.dataset.autoAdvanceHref).to.equal(nextUrl);
      expect(navigate.calledWith(nextUrl)).to.equal(true);
    });

    it('does not advance when autoplay is off', () => {
      localStorage.setItem(AUTOPLAY_STORAGE_KEY, 'false');

      window.dispatchEvent(new CustomEvent('session-video-player:state', {
        detail: { sessionId: 'cur', state: 'ended' },
      }));

      expect(playlist.dataset.autoAdvanceHref).to.equal(undefined);
    });

    it('ignores ended events for a different session', () => {
      localStorage.setItem(AUTOPLAY_STORAGE_KEY, 'true');

      window.dispatchEvent(new CustomEvent('session-video-player:state', {
        detail: { sessionId: 'someone-else', state: 'ended' },
      }));

      expect(playlist.dataset.autoAdvanceHref).to.equal(undefined);
    });

    it('ignores non-ended states', () => {
      localStorage.setItem(AUTOPLAY_STORAGE_KEY, 'true');

      window.dispatchEvent(new CustomEvent('session-video-player:state', {
        detail: { sessionId: 'cur', state: 'pause' },
      }));

      expect(playlist.dataset.autoAdvanceHref).to.equal(undefined);
    });
  });

  describe('live progress updates', () => {
    it('updates a row\'s progress bar on a session-video-player:progress event', async () => {
      setMeta('session-id', 'cur');
      setMeta('session-times', sessionTimesMeta());
      setMeta('custom-attributes', playlistAttribute());
      const { playlist } = buildPage();
      addConfigRow(playlist, 'minimum-sessions', '2');
      sessions.value = [catalogSession({ id: 'a' }), catalogSession({ id: 'b' })];
      await initAndPlay(playlist);

      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({
        a: { secondsWatched: 75, length: 100, completed: false },
      }));
      window.dispatchEvent(new CustomEvent('session-video-player:progress', {
        detail: { sessionId: 'a' },
      }));

      const row = [...playlist.querySelectorAll('.session-video-playlist-row')]
        .find((r) => r.dataset.itemId === 'a');
      expect(row.querySelector('.session-video-playlist-row-progress-fill').style.width).to.equal('75%');
    });
  });
});
