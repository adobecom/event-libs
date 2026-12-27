import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import {
  SEED_ID,
  seedYouTubeForLaunch,
  activateLaunchYouTube,
  LAUNCH_RESCAN_DELAY_MS,
} from '../../../../event-libs/v1/c2/utils/youtube-launch-seed.js';

const MODULE = '../../../../event-libs/v1/c2/utils/youtube-launch-seed.js?';
let counter = 0;

// The module keeps a "seeded" flag, so each test imports a fresh copy.
async function freshSeed() {
  counter += 1;
  return import(`${MODULE}${counter}`);
}

function setup({ eventCode = 'max2026', schedule = true, youtubeBlock = false } = {}) {
  document.head.innerHTML = eventCode ? `<meta name="event-code" content="${eventCode}">` : '';
  document.body.innerHTML = [
    schedule ? '<div class="chrono-box"></div>' : '',
    youtubeBlock ? '<div class="event-youtube"></div>' : '',
  ].join('');
}

describe('youtube-launch-seed', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    delete window.YT;
    delete window.initiateYTubeTracking;
  });

  it('exports the seed helpers', () => {
    expect(seedYouTubeForLaunch).to.be.a('function');
    expect(activateLaunchYouTube).to.be.a('function');
  });

  it('inserts a Launch-matching hidden iframe for max2026 pages with a schedule', async () => {
    setup();
    const mod = await freshSeed();
    mod.seedYouTubeForLaunch();
    const seed = document.getElementById(SEED_ID);
    expect(seed).to.exist;
    expect(seed.id.startsWith('player-')).to.be.true;
    expect(seed.getAttribute('src')).to.include('youtube.com');
    expect(seed.getAttribute('src')).to.include('enablejsapi=1');
    expect(seed.getAttribute('aria-hidden')).to.equal('true');
  });

  it('also detects an unprocessed schedule-maker link', async () => {
    setup({ schedule: false });
    document.body.innerHTML = '<a href="https://example.com/schedule-maker?schedule=abc">x</a>';
    const mod = await freshSeed();
    mod.seedYouTubeForLaunch();
    expect(document.getElementById(SEED_ID)).to.exist;
  });

  it('does not seed for other event codes', async () => {
    setup({ eventCode: 'other2026' });
    const mod = await freshSeed();
    mod.seedYouTubeForLaunch();
    expect(document.getElementById(SEED_ID)).to.not.exist;
  });

  it('does not seed without an event-code', async () => {
    setup({ eventCode: '' });
    const mod = await freshSeed();
    mod.seedYouTubeForLaunch();
    expect(document.getElementById(SEED_ID)).to.not.exist;
  });

  it('does not seed without a schedule', async () => {
    setup({ schedule: false });
    const mod = await freshSeed();
    mod.seedYouTubeForLaunch();
    expect(document.getElementById(SEED_ID)).to.not.exist;
  });

  it('does not seed when an event-youtube block already exists', async () => {
    setup({ youtubeBlock: true });
    const mod = await freshSeed();
    mod.seedYouTubeForLaunch();
    expect(document.getElementById(SEED_ID)).to.not.exist;
  });

  it('seeds only once, even after the seed was removed', async () => {
    setup();
    const mod = await freshSeed();
    mod.seedYouTubeForLaunch();
    mod.seedYouTubeForLaunch();
    expect(document.querySelectorAll(`#${SEED_ID}`).length).to.equal(1);
    document.getElementById(SEED_ID).remove();
    mod.seedYouTubeForLaunch();
    expect(document.getElementById(SEED_ID)).to.not.exist;
  });

  describe('activateLaunchYouTube', () => {
    it('removes the seed', async () => {
      setup();
      const mod = await freshSeed();
      mod.seedYouTubeForLaunch();
      mod.activateLaunchYouTube();
      expect(document.getElementById(SEED_ID)).to.not.exist;
    });

    describe('re-scan', () => {
      let clock;
      let iframe;

      beforeEach(() => {
        clock = sinon.useFakeTimers({ toFake: ['setTimeout'] });
        document.body.innerHTML = '<iframe id="player-abc"></iframe>';
        iframe = document.querySelector('iframe');
        window.YT = { Player: function Player() {}, get: () => undefined };
        window.initiateYTubeTracking = sinon.spy();
      });

      afterEach(() => clock.restore());

      const activate = () => {
        activateLaunchYouTube(iframe);
        clock.tick(LAUNCH_RESCAN_DELAY_MS);
      };

      it('asks Launch to re-scan when the iframe still has no player', () => {
        activateLaunchYouTube(iframe);
        expect(window.initiateYTubeTracking.called).to.be.false;
        clock.tick(LAUNCH_RESCAN_DELAY_MS);
        expect(window.initiateYTubeTracking.calledOnce).to.be.true;
      });

      it('does not re-scan when a player is attached: a second one would stop both', () => {
        window.YT.get = (id) => (id === iframe.id ? { getIframe: () => iframe } : undefined);
        activate();
        expect(window.initiateYTubeTracking.called).to.be.false;
      });

      it('keeps the player of other videos on the page when Launch re-scans them all', () => {
        document.body.insertAdjacentHTML('beforeend', '<iframe id="player-other"></iframe>');
        const other = { getIframe: () => document.getElementById('player-other') };
        const Player = sinon.spy();
        window.YT = { Player, get: (id) => (id === 'player-other' ? other : undefined) };
        const results = [];
        window.initiateYTubeTracking = () => {
          results.push(...[...document.querySelectorAll('iframe')].map(({ id }) => new window.YT.Player(id, {})));
        };
        activate();
        expect(Player.args.map(([id]) => id)).to.deep.equal(['player-abc']);
        expect(results[1]).to.equal(other);
        expect(window.YT.Player).to.equal(Player);
      });

      it('re-scans when the player with this ID belongs to a replaced iframe', () => {
        window.YT.get = () => ({ getIframe: () => document.createElement('iframe') });
        activate();
        expect(window.initiateYTubeTracking.calledOnce).to.be.true;
      });

      it('does not re-scan before the YouTube API is loaded', () => {
        delete window.YT;
        activate();
        expect(window.initiateYTubeTracking.called).to.be.false;
      });

      it('swallows errors thrown by initiateYTubeTracking', () => {
        window.initiateYTubeTracking = () => { throw new Error('boom'); };
        expect(activate).to.not.throw();
      });
    });
  });
});
