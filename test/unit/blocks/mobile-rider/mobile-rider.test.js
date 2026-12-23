/* eslint-disable no-underscore-dangle */
import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { sessions, favorited } from '../../../../event-libs/v1/utils/session-store.js';
import { setEventConfig } from '../../../../event-libs/v1/utils/utils.js';
import { initTierOneEventConfig } from '../../../../event-libs/v1/utils/tier-1-event-config.js';
import { setFederalRootOverride } from '../../../../event-libs/v1/features/icons/federal-icons.js';
import {
  configureMobileRiderLoader,
  resetMobileRiderLoader,
  LOAD_FALLBACK_COPY,
} from '../../../../event-libs/v1/utils/mobile-rider-loader.js';

async function waitFor(conditionFn, timeoutMs = 3000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (conditionFn()) return;
    await new Promise((r) => { setTimeout(r, 20); });
  }
  throw new Error('waitFor: condition not met within timeout');
}

const defaultHtml = `
<div class="mobile-rider">
  <div>
    <div>video-id</div>
    <div>test-video-123</div>
  </div>
  <div>
    <div>skin-id</div>
    <div>default-skin</div>
  </div>
  <div>
    <div>autoplay</div>
    <div>true</div>
  </div>
  <div>
    <div>controls</div>
    <div>true</div>
  </div>
  <div>
    <div>muted</div>
    <div>true</div>
  </div>
  <div>
    <div>asl-id</div>
    <div>test-asl-456</div>
  </div>
  <div>
    <div>concurrentenabled</div>
    <div>false</div>
  </div>
</div>
`;

// Runs the full behavior suite against a given mobile-rider.js implementation
// - the classic block and the C2 copy - so a regression in either (a broken
// drawer import, a broken ASL listener, etc.) is caught directly instead of
// relying on the other variant's coverage or an indirect routing test.
function runMobileRiderSuite(modulePath, variantLabel) {
  describe(`Mobile Rider Module (${variantLabel})`, () => {
    let init;
    let mockLana;
    let riderInstance = null;

    before(async () => {
      ({ default: init } = await import(modulePath));
      setEventConfig({}, { miloLibs: '/test/unit/features/icons/mocks/libs' });
      // The track icon this suite authors (see trackIcons below) now resolves against
      // federal's dedicated track-icon namespace, not the generic/Milo cascade — see
      // fetchFederalTrackIcon() in federal-icons.js.
      setFederalRootOverride('/test/unit/features/icons/mocks/federal');
      const meta = document.createElement('meta');
      meta.name = 'tier-1-event-config';
      meta.content = JSON.stringify({ trackIcons: { Education: { icon: 'video', color: '#F44336' } } });
      document.head.appendChild(meta);
      initTierOneEventConfig();
    });

    beforeEach(() => {
    mockLana = { log: sinon.stub() };
    globalThis.lana = mockLana;

    globalThis.mobilerider = { embed: sinon.stub() };

    globalThis.__mr_player = {
      dispose: sinon.stub(),
      off: sinon.stub(),
      on: sinon.stub(),
    };
  });

  afterEach(() => {
    sinon.restore();
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    delete globalThis.lana;
    delete globalThis.mobilerider;
    delete globalThis.__mr_player;
    riderInstance = null;
    sessions.value = [];
    favorited.value = new Set();
  });

  describe('init', () => {
    it('should initialize MobileRider with valid element', async () => {
      document.body.innerHTML = defaultHtml;
      const el = document.querySelector('.mobile-rider');
      expect(el).to.not.be.null;

      riderInstance = init(el);
      expect(riderInstance).to.not.be.null;
      expect(riderInstance.el).to.equal(el);

      await new Promise((resolve) => { setTimeout(resolve, 100); });

      const player = el.querySelector('.mobile-rider-player');
      expect(player).to.not.be.null;
      const wrapper = player.querySelector('.video-wrapper');
      expect(wrapper).to.not.be.null;
    });

    it('should handle initialization errors gracefully', async () => {
      document.body.innerHTML = defaultHtml;
      const el = document.querySelector('.mobile-rider');
      const result = init(el);
      expect(result).to.not.be.undefined;
    });

    it('should convert a link-block anchor to a mobile-rider div', () => {
      document.body.innerHTML = `
        <a class="link-block" href="https://example.com/player?videoId=abc123&skinId=skin1&autoplay=true">Watch</a>
      `;
      const anchor = document.querySelector('a');
      riderInstance = init(anchor);
      expect(document.querySelector('.mobile-rider')).to.not.be.null;
      expect(document.querySelector('a')).to.be.null;
    });

    it('should not replace non-link-block anchors', () => {
      document.body.innerHTML = '<a href="/page">Link</a>';
      const anchor = document.querySelector('a');
      const result = init(anchor);
      expect(result.el.tagName).to.equal('A');
    });
  });

  describe('MobileRider class methods', () => {
    let el;

    beforeEach(async () => {
      document.body.innerHTML = defaultHtml;
      el = document.querySelector('.mobile-rider');

      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 100); });

      expect(riderInstance).to.not.be.null;
    });

    describe('injectPlayer', () => {
      beforeEach(() => {
        sinon.stub(window, 'requestAnimationFrame').callsFake((cb) => setTimeout(cb, 0));

        globalThis.__mr_player = {
          dispose: sinon.stub(),
          off: sinon.stub(),
          on: sinon.stub(),
        };

        globalThis.mobilerider.embed = sinon.stub();

        const videoWrapper = document.createElement('div');
        videoWrapper.className = 'video-wrapper';
        el.appendChild(videoWrapper);
        riderInstance.wrap = videoWrapper;
        riderInstance.isEmbedding = false;
      });

      it('should create container with data-videoid', () => {
        riderInstance.injectPlayer('test-video', 'test-skin', 'test-asl');
        const container = riderInstance.wrap.querySelector('.mobile-rider-container');
        expect(container).to.not.be.null;
        expect(container.getAttribute('data-videoid')).to.equal('test-video');
      });

      it('should create video element with correct id and class', () => {
        riderInstance.injectPlayer('test-video', 'test-skin', 'test-asl');
        const video = riderInstance.wrap.querySelector('#idPlayer');
        expect(video).to.not.be.null;
        expect(video.classList.contains('mobileRider_viewport')).to.be.true;
      });

      it('should call mobilerider.embed after next frame', async () => {
        riderInstance.injectPlayer('test-video', 'test-skin', 'test-asl');
        await new Promise((resolve) => { setTimeout(resolve, 50); });
        expect(globalThis.mobilerider.embed.called).to.be.true;
      });

      it('should skip injection when already embedding', () => {
        riderInstance.isEmbedding = true;
        riderInstance.injectPlayer('test-video', 'test-skin');
        expect(riderInstance.wrap.querySelector('.mobile-rider-container')).to.be.null;
      });

      it('should attach end listener when mainID exists in store', async () => {
        riderInstance.mainID = 'main-video';
        riderInstance.store = { get: sinon.stub().returns(true) };
        riderInstance.injectPlayer('test-video', 'test-skin');
        // injectPlayer nulls __mr_player synchronously; restore before RAF fires
        const player = { off: sinon.stub(), on: sinon.stub() };
        globalThis.__mr_player = player;
        await new Promise((resolve) => { setTimeout(resolve, 50); });
        expect(player.off.calledWith('streamend')).to.be.true;
        expect(player.on.calledWith('streamend')).to.be.true;
      });

      it('should attach end listener when vid exists in store but mainID does not', async () => {
        riderInstance.mainID = 'main-video';
        riderInstance.store = {
          get: sinon.stub().callsFake((key) => (key === 'test-video' ? true : undefined)),
        };
        riderInstance.injectPlayer('test-video', 'test-skin');
        const player = { off: sinon.stub(), on: sinon.stub() };
        globalThis.__mr_player = player;
        await new Promise((resolve) => { setTimeout(resolve, 50); });
        expect(player.on.calledWith('streamend')).to.be.true;
      });

      it('should not attach end listener when neither mainID nor vid is in store', async () => {
        riderInstance.mainID = 'main-video';
        riderInstance.store = { get: sinon.stub().returns(undefined) };
        riderInstance.injectPlayer('test-video', 'test-skin');
        const player = { off: sinon.stub(), on: sinon.stub() };
        globalThis.__mr_player = player;
        await new Promise((resolve) => { setTimeout(resolve, 50); });
        expect(player.on.called).to.be.false;
      });

      it('should not attach end listener when store is null', async () => {
        riderInstance.store = null;
        riderInstance.injectPlayer('test-video', 'test-skin');
        const player = { off: sinon.stub(), on: sinon.stub() };
        globalThis.__mr_player = player;
        await new Promise((resolve) => { setTimeout(resolve, 50); });
        expect(player.on.called).to.be.false;
      });

      it('should not attach end listener when avoidStreamEndFlag=true', async () => {
        window.history.replaceState({}, '', '?avoidStreamEndFlag=true');
        riderInstance.mainID = 'main-video';
        riderInstance.store = { get: sinon.stub().returns(true) };
        riderInstance.injectPlayer('test-video', 'test-skin');
        const player = { off: sinon.stub(), on: sinon.stub() };
        globalThis.__mr_player = player;
        await new Promise((resolve) => { setTimeout(resolve, 50); });
        expect(player.on.calledWith('streamend')).to.be.false;
        window.history.replaceState({}, '', window.location.pathname);
      });

      it('should retry attaching end listener until window.__mr_player is ready', async () => {
        riderInstance.mainID = 'main-video';
        riderInstance.store = { get: sinon.stub().returns(true) };

        // Player absent when RAF fires — tryAttach must not silently drop the listener
        globalThis.__mr_player = null;
        riderInstance.injectPlayer('test-video', 'test-skin');
        await new Promise((resolve) => { setTimeout(resolve, 30); });

        const player = { off: sinon.stub(), on: sinon.stub() };
        globalThis.__mr_player = player;
        // Wait for retry tick (ATTACH_INTERVAL_MS = 5ms)
        await new Promise((resolve) => { setTimeout(resolve, 30); });

        expect(player.on.calledWith('streamend')).to.be.true;
      });
    });

    describe('setStatus', () => {
      // mainID preference only exists in the classic drawer copy's concurrent-video
      // tracking; C2 dropped concurrent-video support and always keys off the id passed in.
      (variantLabel === 'classic' ? it : it.skip)('should use mainID when it exists in store', () => {
        riderInstance.mainID = 'main-video';
        const mockStore = { get: sinon.stub().returns(false), set: sinon.stub() };
        riderInstance.store = mockStore;

        riderInstance.setStatus('test-video', true);

        expect(mockStore.set.calledWith('main-video', true)).to.be.true;
      });

      it('should use videoID when mainID does not exist in store', () => {
        riderInstance.mainID = 'main-video';
        const mockStore = {
          get: sinon.stub().callsFake((key) => {
            if (key === 'main-video') return undefined;
            if (key === 'test-video') return false;
            return undefined;
          }),
          set: sinon.stub(),
        };
        riderInstance.store = mockStore;

        riderInstance.setStatus('test-video', true);

        expect(mockStore.set.calledWith('test-video', true)).to.be.true;
      });

      it('should not call set when neither mainID nor videoID is in store', () => {
        riderInstance.mainID = 'main-video';
        const mockStore = { get: sinon.stub().returns(undefined), set: sinon.stub() };
        riderInstance.store = mockStore;

        riderInstance.setStatus('test-video', true);

        expect(mockStore.set.called).to.be.false;
      });

      it('should not call set when status is unchanged', () => {
        riderInstance.mainID = 'main-video';
        const mockStore = { get: sinon.stub().returns(true), set: sinon.stub() };
        riderInstance.store = mockStore;

        riderInstance.setStatus('test-video', true);

        expect(mockStore.set.called).to.be.false;
      });

      // Same mainID-preference caveat as the test above — classic-only.
      (variantLabel === 'classic' ? it : it.skip)('should update store when status changes from true to false', () => {
        riderInstance.mainID = 'main-video';
        const mockStore = { get: sinon.stub().returns(true), set: sinon.stub() };
        riderInstance.store = mockStore;

        riderInstance.setStatus('test-video', false);

        expect(mockStore.set.calledWith('main-video', false)).to.be.true;
      });

      it('should use videoID when mainID is null and videoID exists', () => {
        riderInstance.mainID = null;
        const mockStore = { get: sinon.stub().returns(false), set: sinon.stub() };
        riderInstance.store = mockStore;

        riderInstance.setStatus('test-video', true);

        expect(mockStore.set.calledWith('test-video', true)).to.be.true;
      });

      it('should not throw when store is missing', () => {
        expect(() => riderInstance.setStatus('test-video', true)).to.not.throw();
      });

      it('should not call set when id is null', () => {
        riderInstance.store = { get: sinon.stub(), set: sinon.stub() };

        riderInstance.setStatus(null, true);

        expect(riderInstance.store.set.called).to.be.false;
      });
    });

    describe('streamend callback', () => {
      beforeEach(() => {
        sinon.stub(window, 'requestAnimationFrame').callsFake((cb) => setTimeout(cb, 0));
        globalThis.mobilerider.embed = sinon.stub();
      });

      it('should update status on streamend', async () => {
        const mockStore = { get: sinon.stub().returns(true), set: sinon.stub() };
        riderInstance.store = mockStore;
        // Only the classic drawer copy still supports this; C2 dropped concurrent-video support.
        if (variantLabel === 'classic') riderInstance.drawer = { remove: sinon.stub() };

        const videoWrapper = document.createElement('div');
        videoWrapper.className = 'video-wrapper';
        el.appendChild(videoWrapper);
        riderInstance.wrap = videoWrapper;
        riderInstance.isEmbedding = false;

        riderInstance.injectPlayer('test-video', 'test-skin');

        const player = {
          off: sinon.stub(),
          on: sinon.stub(),
          dispose: sinon.stub(),
        };
        globalThis.__mr_player = player;
        await new Promise((resolve) => { setTimeout(resolve, 50); });

        // Extract and invoke the streamend handler
        const onCall = player.on.getCalls().find((c) => c.args[0] === 'streamend');
        expect(onCall).to.not.be.undefined;
        onCall.args[1]();

        if (variantLabel === 'classic') expect(riderInstance.drawer).to.be.null;
        expect(mockStore.set.called).to.be.true;

        // The classic copy still tears the player down on streamend; C2 deliberately
        // no longer does — it only flags the stream ended and updates status, leaving
        // the player instance in place so the final frame stays visible and an ASL
        // toggle or re-embed can still reuse it. injectPlayer() disposes the previous
        // player right before embedding a new one, which is the point that matters.
        if (variantLabel === 'classic') {
          expect(player.dispose.called).to.be.true;
          expect(globalThis.__mr_player).to.be.null;
        } else {
          expect(player.dispose.called).to.be.false;
          expect(globalThis.__mr_player).to.equal(player);
        }
      });

      // C2 stopped disposing on streamend, so the ONLY remaining teardown point is
      // injectPlayer()'s own cleanup. This proves a player that survived streamend is
      // still disposed when the next embed replaces it — i.e. the removed teardown
      // didn't leave players leaking for the life of the page.
      (variantLabel === 'C2' ? it : it.skip)('disposes the streamend-surviving player when the next embed starts', async () => {
        riderInstance.store = { get: sinon.stub().returns(true), set: sinon.stub() };

        const videoWrapper = document.createElement('div');
        videoWrapper.className = 'video-wrapper';
        el.appendChild(videoWrapper);
        riderInstance.wrap = videoWrapper;
        riderInstance.isEmbedding = false;

        riderInstance.injectPlayer('test-video', 'test-skin');
        const player = { off: sinon.stub(), on: sinon.stub(), dispose: sinon.stub() };
        globalThis.__mr_player = player;
        await new Promise((resolve) => { setTimeout(resolve, 50); });

        const onCall = player.on.getCalls().find((c) => c.args[0] === 'streamend');
        onCall.args[1]();
        expect(player.dispose.called, 'streamend must not dispose').to.be.false;

        // A new embed (e.g. the viewer switching video) must clean the old one up.
        riderInstance.isEmbedding = false;
        riderInstance.injectPlayer('next-video', 'test-skin');
        await new Promise((resolve) => { setTimeout(resolve, 50); });

        expect(player.dispose.called, 'next embed must dispose the old player').to.be.true;
      });

      it('should handle streamend when drawer is null', async () => {
        riderInstance.mainID = 'main-video';
        riderInstance.store = { get: sinon.stub().returns(true), set: sinon.stub() };
        riderInstance.drawer = null;

        const videoWrapper = document.createElement('div');
        videoWrapper.className = 'video-wrapper';
        el.appendChild(videoWrapper);
        riderInstance.wrap = videoWrapper;
        riderInstance.isEmbedding = false;

        riderInstance.injectPlayer('test-video', 'test-skin');
        const player = { off: sinon.stub(), on: sinon.stub(), dispose: sinon.stub() };
        globalThis.__mr_player = player;
        await new Promise((resolve) => { setTimeout(resolve, 50); });

        const onCall = player.on.getCalls().find((c) => c.args[0] === 'streamend');
        expect(() => onCall.args[1]()).to.not.throw();
      });

      it('should not re-embed after streamend when pending rAF has not run', async () => {
        globalThis.mobilerider.embed = sinon.stub();
        riderInstance.mainID = 'main-video';
        riderInstance.store = { get: sinon.stub().returns(true), set: sinon.stub() };

        const videoWrapper = document.createElement('div');
        videoWrapper.className = 'video-wrapper';
        el.appendChild(videoWrapper);
        riderInstance.wrap = videoWrapper;
        riderInstance.isEmbedding = false;

        riderInstance.injectPlayer('test-video', 'test-skin');
        globalThis.__mr_player = { off: sinon.stub(), on: sinon.stub(), dispose: sinon.stub() };
        await new Promise((resolve) => { setTimeout(resolve, 50); });

        const embedCountAfterFirst = globalThis.mobilerider.embed.callCount;
        const onCall = globalThis.__mr_player.on.getCalls().find((c) => c.args[0] === 'streamend');
        expect(onCall).to.not.be.undefined;

        let pendingRaf = null;
        window.requestAnimationFrame.restore();
        sinon.stub(window, 'requestAnimationFrame').callsFake((cb) => {
          pendingRaf = cb;
          return 2;
        });
        riderInstance.isEmbedding = false;
        riderInstance.injectPlayer('test-video', 'test-skin');

        onCall.args[1]();

        // Only the classic copy hides the container on streamend; C2 leaves it visible.
        // Either way, the behavior this test exists for is the re-embed guard below.
        const hiddenContainer = riderInstance.wrap.querySelector('.mobile-rider-container.is-hidden');
        if (variantLabel === 'classic') expect(hiddenContainer).to.not.be.null;
        else expect(hiddenContainer).to.be.null;

        pendingRaf?.();
        expect(globalThis.mobilerider.embed.callCount).to.equal(embedCountAfterFirst);
      });
    });

    describe('embed error handling', () => {
      beforeEach(() => {
        sinon.stub(window, 'requestAnimationFrame').callsFake((cb) => setTimeout(cb, 0));
      });

      it('should log Embed Error when embed throws', async () => {
        globalThis.mobilerider.embed = sinon.stub().throws(new Error('embed boom'));

        const videoWrapper = document.createElement('div');
        videoWrapper.className = 'video-wrapper';
        el.appendChild(videoWrapper);
        riderInstance.wrap = videoWrapper;
        riderInstance.isEmbedding = false;

        riderInstance.injectPlayer('test-video', 'test-skin');
        globalThis.__mr_player = null;
        await new Promise((resolve) => { setTimeout(resolve, 50); });

        expect(mockLana.log.calledWithMatch(/Embed Error/)).to.be.true;
      });

      it('should log Inject Error when wrap.innerHTML assignment throws', async () => {
        const badWrap = {};
        Object.defineProperty(badWrap, 'innerHTML', {
          set() { throw new Error('inject boom'); },
        });
        riderInstance.wrap = badWrap;
        riderInstance.isEmbedding = false;

        riderInstance.injectPlayer('test-video', 'test-skin');
        await new Promise((resolve) => { setTimeout(resolve, 50); });

        expect(mockLana.log.calledWithMatch(/Inject Error/)).to.be.true;
      });
    });

    describe('#storeHas error handling', () => {
      it('should return false when store.get throws', () => {
        riderInstance.store = {
          get: sinon.stub().throws(new Error('get boom')),
          set: sinon.stub(),
        };
        riderInstance.mainID = 'main-video';

        riderInstance.setStatus('test-video', true);

        expect(riderInstance.store.set.called).to.be.false;
      });
    });

    describe('#updateStatus error handling', () => {
      it('should log when store.set throws', () => {
        riderInstance.mainID = 'main-video';
        riderInstance.store = {
          get: sinon.stub().returns(false),
          set: sinon.stub().throws(new Error('set boom')),
        };

        riderInstance.setStatus('test-video', true);

        expect(mockLana.log.calledWithMatch(/Status update failed/)).to.be.true;
      });
    });

    describe('#selectInitialVideo', () => {
      // Concurrent-video selection (and #selectInitialVideo itself) only exists in the
      // classic drawer copy now — C2 dropped concurrent-video support entirely.
      (variantLabel === 'classic' ? it : it.skip)('should select video by ?video= query param', async () => {
        const concurrentHtml = `
          <div class="mobile-rider">
            <div><div>concurrentenabled</div><div>true</div></div>
            <div><div>concurrentvideoid1</div><div>video1</div></div>
            <div><div>concurrentvideoid2</div><div>video2</div></div>
            <div><div>concurrenttitle1</div><div>Title 1</div></div>
            <div><div>concurrenttitle2</div><div>Title 2</div></div>
          </div>
        `;

        const originalSearch = window.location.search;
        const url = new URL(window.location.href);
        url.searchParams.set('video', '2');
        window.history.replaceState({}, '', url.toString());

        document.body.innerHTML = concurrentHtml;
        const concEl = document.querySelector('.mobile-rider');
        const instance = init(concEl);
        await new Promise((resolve) => { setTimeout(resolve, 150); });

        // Restore original search
        window.history.replaceState({}, '', originalSearch ? `?${originalSearch}` : window.location.pathname);

        expect(instance.allVideos).to.have.lengthOf(2);
      });

      (variantLabel === 'classic' ? it : it.skip)('should select video by sessionStorage concurrentVideoTitle', async () => {
        sessionStorage.setItem('concurrentVideoTitle', 'Title 2');

        const concurrentHtml = `
          <div class="mobile-rider">
            <div><div>concurrentenabled</div><div>true</div></div>
            <div><div>concurrentvideoid1</div><div>video1</div></div>
            <div><div>concurrentvideoid2</div><div>video2</div></div>
            <div><div>concurrenttitle1</div><div>Title 1</div></div>
            <div><div>concurrenttitle2</div><div>Title 2</div></div>
          </div>
        `;

        document.body.innerHTML = concurrentHtml;
        const concEl = document.querySelector('.mobile-rider');
        const instance = init(concEl);
        await new Promise((resolve) => { setTimeout(resolve, 150); });

        expect(sessionStorage.getItem('concurrentVideoTitle')).to.be.null;
        expect(instance.allVideos).to.have.lengthOf(2);
      });
    });
  });

  describe('Configuration parsing', () => {
    it('should parse basic configuration correctly', () => {
      document.body.innerHTML = defaultHtml;
      const el = document.querySelector('.mobile-rider');
      const meta = Object.fromEntries(
        [...el.querySelectorAll(':scope > div > div:first-child')].map((div) => [
          div.textContent.trim().toLowerCase().replace(/ /g, '-'),
          div.nextElementSibling?.textContent?.trim() || '',
        ]),
      );
      expect(meta['video-id']).to.equal('test-video-123');
      expect(meta['skin-id']).to.equal('default-skin');
      expect(meta.autoplay).to.equal('true');
    });

    // Concurrent-video parsing/selection only exists in the classic drawer copy now.
    (variantLabel === 'classic' ? it : it.skip)('should parse concurrent configuration and set concurrentenabled', async () => {
      const concurrentHtml = `
        <div class="mobile-rider">
          <div><div>concurrentenabled</div><div>true</div></div>
          <div><div>concurrentvideoid1</div><div>video1</div></div>
          <div><div>concurrentvideoid2</div><div>video2</div></div>
          <div><div>concurrenttitle1</div><div>Title 1</div></div>
          <div><div>concurrenttitle2</div><div>Title 2</div></div>
        </div>
      `;

      document.body.innerHTML = concurrentHtml;
      const el = document.querySelector('.mobile-rider');
      const instance = init(el);

      await new Promise((resolve) => { setTimeout(resolve, 100); });

      expect(instance.cfg.concurrentenabled).to.be.true;
      expect(instance.allVideos).to.have.lengthOf(2);
      expect(instance.allVideos[0].videoid).to.equal('video1');
      expect(instance.allVideos[1].videoid).to.equal('video2');
    });

    it('should extract video params from link-block anchor href', () => {
      document.body.innerHTML = `
        <a class="link-block" href="https://example.com/player?videoId=abc123&skinId=skin1&autoplay=false&thumbnail=thumb.jpg">Watch</a>
      `;
      const anchor = document.querySelector('a');
      riderInstance = init(anchor);
      const mrDiv = document.querySelector('.mobile-rider');
      expect(mrDiv.dataset.extractedVideoId).to.equal('abc123');
      expect(mrDiv.dataset.extractedSkinId).to.equal('skin1');
      expect(mrDiv.dataset.extractedAutoplay).to.equal('false');
      expect(mrDiv.dataset.extractedThumbnail).to.equal('thumb.jpg');
    });

    it('should return original element for anchor without videoId', () => {
      document.body.innerHTML = '<a class="link-block" href="https://example.com/page.html">Link</a>';
      const anchor = document.querySelector('a');
      const result = init(anchor);
      expect(result.el.tagName).to.equal('A');
    });
  });

  describe('loadScript', () => {
    it('should early-return when window.mobilerider already exists', async () => {
      globalThis.mobilerider = { embed: sinon.stub() };

      document.body.innerHTML = defaultHtml;
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 150); });

      // No script tag created since mobilerider is already present
      const scriptTag = document.head.querySelector('script[src*="mobilerider"]');
      expect(scriptTag).to.be.null;
    });

    describe('when the player script fails to load', () => {
      const MISSING_URL = '/test/unit/blocks/mobile-rider/mocks/missing-player.js';
      const PLAYER_URL = '/test/unit/blocks/mobile-rider/mocks/player.js';
      let observer;
      let insertedScripts;
      const scriptLoadLogs = () => mockLana.log.args
        .map(([message]) => message)
        .filter((message) => message.startsWith('[mobile-rider,script-load]'));

      // Records each player <script> the loader inserts; onInsert can swap the URL for the retry.
      function watchScripts(onInsert = () => {}) {
        observer = new MutationObserver((mutations) => mutations.forEach(({ addedNodes }) => {
          addedNodes.forEach((node) => {
            if (node.nodeName !== 'SCRIPT' || !node.src.includes('/mobile-rider/mocks/')) return;
            insertedScripts.push(node.getAttribute('src'));
            onInsert();
          });
        }));
        observer.observe(document.head, { childList: true });
      }

      beforeEach(() => {
        delete globalThis.mobilerider;
        insertedScripts = [];
        resetMobileRiderLoader();
        configureMobileRiderLoader({ scriptUrl: MISSING_URL, retryDelayMs: 10 });
      });

      afterEach(() => {
        observer?.disconnect();
        observer = null;
        resetMobileRiderLoader();
      });

      it('retries once and loads the player when the retry succeeds', async () => {
        // The CDN is back by the time the loader retries.
        watchScripts(() => configureMobileRiderLoader({ scriptUrl: PLAYER_URL }));
        document.body.innerHTML = defaultHtml;
        const el = document.querySelector('.mobile-rider');
        riderInstance = init(el);

        await waitFor(() => el.querySelector('.mobile-rider-container'));
        expect(insertedScripts).to.deep.equal([MISSING_URL, PLAYER_URL]);
        expect(el.querySelector('.mobile-rider-load-fallback')).to.be.null;
        expect(scriptLoadLogs()).to.have.length(1);
        expect(scriptLoadLogs()[0]).to.include('Player script loaded on retry');
      });

      it('shows a fallback in each player after one shared retry fails and logs once', async () => {
        watchScripts();
        document.body.innerHTML = `${defaultHtml}${defaultHtml}`;
        const els = [...document.querySelectorAll('.mobile-rider')];
        els.forEach((el) => init(el));

        await waitFor(() => els.every((el) => el.querySelector('.video-wrapper .mobile-rider-load-fallback')));
        expect(insertedScripts, 'both players share one attempt and one retry').to.deep.equal([MISSING_URL, MISSING_URL]);

        const fallback = els[0].querySelector('.mobile-rider-load-fallback');
        const button = fallback.querySelector('button');
        expect(button.type).to.equal('button');
        expect(button.textContent).to.equal(LOAD_FALLBACK_COPY.retry);
        const status = fallback.querySelector('[role="status"]');
        await waitFor(() => status.textContent === LOAD_FALLBACK_COPY.message);

        expect(scriptLoadLogs()).to.have.length(1);
        expect(scriptLoadLogs()[0]).to.include(`Player script failed to load after retry: ${MISSING_URL}`);
        expect(mockLana.log.args.some(([m]) => m.includes('Failed to initialize'))).to.be.false;
      });

      it('loads the player from the fallback\'s "Try again" without a reload', async () => {
        document.body.innerHTML = defaultHtml;
        const el = document.querySelector('.mobile-rider');
        riderInstance = init(el);
        await waitFor(() => el.querySelector('.mobile-rider-load-fallback'));

        configureMobileRiderLoader({ scriptUrl: PLAYER_URL });
        const button = el.querySelector('.mobile-rider-load-fallback-retry');
        button.focus();
        button.click();

        await waitFor(() => el.querySelector('.mobile-rider-container'));
        expect(el.querySelector('.mobile-rider-load-fallback')).to.be.null;
        expect(globalThis.mobilerider).to.exist;
        const wrapper = el.querySelector('.video-wrapper');
        await waitFor(() => document.activeElement === wrapper);
      });

      it('leaves the replacement block\'s player alone when a swapped-out block finishes loading late', async () => {
        document.body.innerHTML = `<main>${defaultHtml}</main>`;
        const main = document.querySelector('main');
        const el = document.querySelector('.mobile-rider');
        riderInstance = init(el);
        await waitFor(() => el.querySelector('.mobile-rider-load-fallback'));

        // Animation frames don't fire in the background pages of a concurrent run.
        sinon.stub(window, 'requestAnimationFrame').callsFake((callback) => setTimeout(callback, 0));

        // Chrono-box swaps in another player before "Try again" finishes.
        configureMobileRiderLoader({ scriptUrl: PLAYER_URL });
        el.querySelector('.mobile-rider-load-fallback-retry').click();
        main.innerHTML = '<div class="mobile-rider-container" data-videoid="new"><video id="idPlayer"></video></div>';
        const newPlayer = globalThis.__mr_player;

        await waitFor(() => globalThis.mobilerider);
        const embed = sinon.spy(globalThis.mobilerider, 'embed');
        await waitFor(() => el.querySelector('.mobile-rider-container'));
        await new Promise((resolve) => { setTimeout(resolve, 50); });

        expect(embed.called).to.be.false;
        expect(newPlayer.dispose.called).to.be.false;
        expect(globalThis.__mr_player).to.equal(newPlayer);
      });

      // Concurrent videos are classic-only.
      (variantLabel === 'classic' ? it : it.skip)('keeps the selected concurrent video on "Try again"', async () => {
        sessionStorage.setItem('concurrentVideoTitle', 'Title 2');
        const row = (key, value) => `<div><div>${key}</div><div>${value}</div></div>`;
        document.body.innerHTML = `<div class="mobile-rider">${[
          ['concurrentenabled', 'true'], ['concurrentvideoid1', 'video1'], ['concurrenttitle1', 'Title 1'],
          ['concurrentvideoid2', 'video2'], ['concurrenttitle2', 'Title 2'],
        ].map(([key, value]) => row(key, value)).join('')}</div>`;
        const el = document.querySelector('.mobile-rider');
        riderInstance = init(el);
        await waitFor(() => el.querySelector('.mobile-rider-load-fallback'));

        configureMobileRiderLoader({ scriptUrl: PLAYER_URL });
        el.querySelector('.mobile-rider-load-fallback-retry').click();
        await waitFor(() => el.querySelector('.mobile-rider-container'));
        expect(el.querySelector('.mobile-rider-container').dataset.videoid).to.equal('video2');
      });

      it('hides an ended stream instead of offering to load it again', async () => {
        sessionStorage.setItem('chrono-box-tab-id', 'test-tab-id');
        const { mobileRiderStore } = await import(
          '../../../../event-libs/v1/features/timing-framework/plugins/mobile-rider/plugin.js'
        );
        mobileRiderStore.set('test-video-123', false);
        document.body.innerHTML = `<div class="chrono-box">${defaultHtml}</div>`;
        const el = document.querySelector('.mobile-rider');
        riderInstance = init(el);

        await waitFor(() => el.querySelector('.mobile-rider-player.is-hidden'));
        expect(el.querySelector('.mobile-rider-load-fallback')).to.be.null;
        expect(scriptLoadLogs()).to.have.length(1);
      });
    });
  });

  describe('#loadStore', () => {
    it('should attempt to load store when inside a chrono-box', async () => {
      document.body.innerHTML = `
        <div class="chrono-box">
          ${defaultHtml}
        </div>
      `;
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 300); });

      // The plugin file exists so the import succeeds;
      // verify init completed without errors
      expect(riderInstance.el).to.equal(el);
    });

    it('should not embed player when stream is already inactive in chrono-box', async () => {
      sessionStorage.setItem('chrono-box-tab-id', 'test-tab-id');

      const { mobileRiderStore } = await import(
        '../../../../event-libs/v1/features/timing-framework/plugins/mobile-rider/plugin.js'
      );
      mobileRiderStore.set('test-video-123', false);

      document.body.innerHTML = `
        <div class="chrono-box">
          ${defaultHtml}
        </div>
      `;
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 300); });

      expect(globalThis.mobilerider.embed.called).to.be.false;
      expect(el.querySelector('.mobile-rider-player.is-hidden')).to.not.be.null;
    });
  });

  describe('stylesheet injection', () => {
    it('should use id guard instead of href substring for mobile-rider.css', async () => {
      document.body.innerHTML = defaultHtml;
      document.head.innerHTML = '';
      const el = document.querySelector('.mobile-rider');
      init(el);
      await new Promise((resolve) => { setTimeout(resolve, 100); });
      const link = document.getElementById('mobile-rider-css');
      expect(link).to.not.be.null;
      expect(link.rel).to.equal('stylesheet');
    });

    it('should not inject mobile-rider.css twice', async () => {
      document.body.innerHTML = defaultHtml;
      document.head.innerHTML = '';
      const el = document.querySelector('.mobile-rider');
      init(el);
      await new Promise((resolve) => { setTimeout(resolve, 100); });
      // second init — should not add a duplicate
      document.body.innerHTML = defaultHtml;
      init(document.querySelector('.mobile-rider'));
      await new Promise((resolve) => { setTimeout(resolve, 100); });
      expect(document.querySelectorAll('#mobile-rider-css').length).to.equal(1);
    });
  });

  // MR's ASL button runs window.__mr_player.toggleMedia(), which disposes the player and
  // synchronously re-embeds a new one (div#idPlayer) into the container. The block must react to
  // that re-embed itself, not to a click on whichever button node existed early on.
  describe('#initASL re-embed observer', () => {
    let el;

    const settle = (ms = 0) => new Promise((resolve) => { setTimeout(resolve, ms); });
    const getContainer = () => riderInstance.wrap.querySelector('.mobile-rider-container');
    const reembed = (container, player) => {
      container.querySelector('#idPlayer')?.remove();
      globalThis.__mr_player = player;
      const wrapper = document.createElement('div');
      wrapper.id = 'idPlayer';
      container.appendChild(wrapper);
    };
    const injectAndEmbed = async (asl = 'asl-id', player = { off: sinon.stub(), on: sinon.stub() }) => {
      riderInstance.injectPlayer('vid', 'skin', asl);
      globalThis.__mr_player = player;
      await settle(50);
      return getContainer();
    };

    beforeEach(async () => {
      sinon.stub(window, 'requestAnimationFrame').callsFake((cb) => setTimeout(cb, 0));
      globalThis.mobilerider.embed = sinon.stub();

      document.body.innerHTML = defaultHtml;
      el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await settle(100);

      const videoWrapper = document.createElement('div');
      videoWrapper.className = 'video-wrapper';
      el.appendChild(videoWrapper);
      riderInstance.wrap = videoWrapper;
      riderInstance.isEmbedding = false;
    });

    it('does not add isASL before MR re-embeds the player', async () => {
      const container = await injectAndEmbed();
      const btn = document.createElement('button');
      btn.id = 'asl-button';
      container.appendChild(btn);
      await settle();

      expect(container.classList.contains('isASL')).to.be.false;
    });

    it('adds isASL when MR re-embeds the player, even with no ASL button to click', async () => {
      // Covers a late, re-rendered, or replaced button and programmatic toggleMedia() calls.
      const container = await injectAndEmbed();
      reembed(container, { off: sinon.stub(), on: sinon.stub() });
      await settle();

      expect(container.classList.contains('isASL')).to.be.true;
    });

    it('keeps isASL when toggling back and forth', async () => {
      const container = await injectAndEmbed();
      reembed(container, { off: sinon.stub(), on: sinon.stub() });
      await settle();
      reembed(container, { off: sinon.stub(), on: sinon.stub() });
      await settle();

      expect([...container.classList]).to.deep.equal(['mobile-rider-container', 'isASL']);
    });

    it('re-attaches the streamend listener to each new player', async () => {
      riderInstance.mainID = 'vid';
      riderInstance.store = { get: sinon.stub().returns(true) };
      const container = await injectAndEmbed();

      const player2 = { off: sinon.stub(), on: sinon.stub() };
      reembed(container, player2);
      await settle(50);
      expect(player2.on.calledWith('streamend')).to.be.true;

      const player3 = { off: sinon.stub(), on: sinon.stub() };
      reembed(container, player3);
      await settle(50);
      expect(player3.on.calledWith('streamend')).to.be.true;
    });

    it('streamend on ASL player updates store', async () => {
      riderInstance.mainID = 'vid';
      const mockStore = { get: sinon.stub().returns(true), set: sinon.stub() };
      riderInstance.store = mockStore;
      const container = await injectAndEmbed('asl-id', { off: sinon.stub(), on: sinon.stub(), dispose: sinon.stub() });

      const aslPlayer = { off: sinon.stub(), on: sinon.stub(), dispose: sinon.stub() };
      reembed(container, aslPlayer);
      await settle(50);

      const onCall = aslPlayer.on.getCalls().find((c) => c.args[0] === 'streamend');
      expect(onCall, 'streamend listener attached to ASL player').to.not.be.undefined;

      onCall.args[1]();
      expect(mockStore.set.calledWith('vid', false)).to.be.true;

      // Classic still disposes on streamend; C2 leaves the player in place and only
      // updates status (see #attachEndListener there).
      if (variantLabel === 'classic') {
        expect(aslPlayer.dispose.called).to.be.true;
        expect(globalThis.__mr_player).to.be.null;
      } else {
        expect(aslPlayer.dispose.called).to.be.false;
        expect(globalThis.__mr_player).to.equal(aslPlayer);
      }
    });

    // C2 leaves the player on the page after streamend, so its ASL button still works.
    (variantLabel === 'C2' ? it : it.skip)('keeps sizing ASL toggles made after streamend', async () => {
      riderInstance.mainID = 'vid';
      riderInstance.store = { get: sinon.stub().returns(true), set: sinon.stub() };
      const player = { off: sinon.stub(), on: sinon.stub(), dispose: sinon.stub() };
      const container = await injectAndEmbed('asl-id', player);

      const onCall = player.on.getCalls().find((c) => c.args[0] === 'streamend');
      onCall.args[1]();
      reembed(container, { off: sinon.stub(), on: sinon.stub() });
      await settle();

      expect(container.classList.contains('isASL')).to.be.true;
    });

    it('ignores re-embeds into a container that was swapped out of the page', async () => {
      riderInstance.store = { get: sinon.stub().returns(true) };
      const container = await injectAndEmbed();
      container.remove();

      const player2 = { off: sinon.stub(), on: sinon.stub() };
      reembed(container, player2);
      await settle(50);

      expect(container.classList.contains('isASL')).to.be.false;
      expect(player2.on.called).to.be.false;
    });

    it('stops watching the previous container when a new player is injected', async () => {
      const oldContainer = await injectAndEmbed();
      await settle(150); // injectPlayer() releases isEmbedding after 100ms
      const newContainer = await injectAndEmbed(null);

      reembed(oldContainer, { off: sinon.stub(), on: sinon.stub() });
      reembed(newContainer, { off: sinon.stub(), on: sinon.stub() });
      await settle();

      expect(oldContainer.classList.contains('isASL')).to.be.false;
      expect(newContainer.classList.contains('isASL')).to.be.false;
    });
  });

  // C2 dropped concurrent-video/drawer support entirely — classic-only.
  (variantLabel === 'classic' ? describe : describe.skip)('concurrent drawer interactions', () => {
    it('should render drawer items with thumbnails and handle activation', async () => {
      const concurrentHtml = `
        <div class="mobile-rider">
          <div><div>concurrentenabled</div><div>true</div></div>
          <div><div>skinid</div><div>test-skin</div></div>
          <div><div>concurrentvideoid1</div><div>video1</div></div>
          <div><div>concurrentvideoid2</div><div>video2</div></div>
          <div><div>concurrenttitle1</div><div>Title 1</div></div>
          <div><div>concurrenttitle2</div><div>Title 2</div></div>
          <div><div>concurrentthumbnail1</div><div>https://example.com/t1.jpg</div></div>
          <div><div>concurrentthumbnail2</div><div>https://example.com/t2.jpg</div></div>
        </div>
      `;

      document.body.innerHTML = concurrentHtml;
      const el = document.querySelector('.mobile-rider');
      const instance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 300); });

      // Verify drawer was created with thumbnail items
      const drawerItems = el.querySelectorAll('.drawer-item');
      expect(drawerItems.length).to.equal(2);

      const thumb = drawerItems[0].querySelector('.drawer-item-thumbnail img');
      expect(thumb).to.not.be.null;

      // Click second item to trigger #activateVideo
      if (drawerItems[1]) {
        drawerItems[1].click();
        await new Promise((resolve) => { setTimeout(resolve, 100); });
      }

      expect(instance).to.not.be.null;
    });
  });

  // MVP-scoped to the C2 copy only — classic mobile-rider doesn't get this bar.
  (variantLabel === 'C2' ? describe : describe.skip)('Live Stream Session Info Bar', () => {
    // Title/category/description are authored fallbacks — the store's own session fields
    // win once it resolves; only Favorite (via rfCode) strictly needs the store.
    function sessionInfoBarHtml({
      title = 'Watch Day 1 Keynote', aboutEnabled, category, description, viewAllDetailsLabel,
    } = {}) {
      const row = (key, val) => (val === undefined ? '' : `<div><div>${key}</div><div>${val}</div></div>`);
      return `
        <div class="mobile-rider">
          <div><div>video-id</div><div>test-video-123</div></div>
          <div><div>session-id</div><div>s-100</div></div>
          ${row('session-title', title)}
          ${row('show-info-bar', aboutEnabled)}
          ${row('session-category', category)}
          ${row('session-description', description)}
          ${row('view-all-details-label', viewAllDetailsLabel)}
        </div>
      `;
    }

    it('does not render an info bar when no session-id is authored', async () => {
      document.body.innerHTML = defaultHtml;
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      expect(el.querySelector('.mobile-rider-info-bar')).to.not.exist;
    });

    it('renders nothing at all when show-info-bar is not set — it gates the whole bar, not just the panel', async () => {
      document.body.innerHTML = sessionInfoBarHtml();
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      expect(el.querySelector('.mobile-rider-info-bar')).to.not.exist;
    });

    it('renders the toggle, category, and description when show-info-bar is true', async () => {
      document.body.innerHTML = sessionInfoBarHtml({
        aboutEnabled: 'true', category: 'Education', description: 'Lorem ipsum',
      });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      expect(el.querySelector('.mobile-rider-info-bar-toggle')).to.exist;
      expect(el.querySelector('.mobile-rider-info-bar-description').textContent).to.equal('Lorem ipsum');
      expect(el.querySelector('.mobile-rider-info-bar-category-label').textContent).to.equal('Education');
    });

    it('renders nothing when show-info-bar is false, even with category/description authored', async () => {
      document.body.innerHTML = sessionInfoBarHtml({
        aboutEnabled: 'false', category: 'Education', description: 'Lorem ipsum',
      });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      expect(el.querySelector('.mobile-rider-info-bar')).to.not.exist;
    });

    it('toggles aria-expanded, the accessible state label, and the is-expanded class on click', async () => {
      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true', description: 'Lorem ipsum' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      const bar = el.querySelector('.mobile-rider-info-bar');
      const toggle = el.querySelector('.mobile-rider-info-bar-toggle');
      const toggleLabel = el.querySelector('.mobile-rider-info-bar-toggle-label');
      expect(toggle.getAttribute('aria-expanded')).to.equal('false');
      expect(toggleLabel.textContent).to.equal('Show more session info');

      toggle.click();
      expect(toggle.getAttribute('aria-expanded')).to.equal('true');
      expect(toggleLabel.textContent).to.equal('Show less session info');
      expect(bar.classList.contains('is-expanded')).to.be.true;

      toggle.click();
      expect(toggle.getAttribute('aria-expanded')).to.equal('false');
      expect(toggleLabel.textContent).to.equal('Show more session info');
      expect(bar.classList.contains('is-expanded')).to.be.false;
    });

    it('gives the info bar a landmark role and ties the toggle to the panel it controls', async () => {
      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true', description: 'Lorem ipsum' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      const bar = el.querySelector('.mobile-rider-info-bar');
      const toggle = el.querySelector('.mobile-rider-info-bar-toggle');
      // The toggle now controls the description (the only thing it expands/collapses); category
      // and actions are always visible in the collapsed state.
      const controlled = el.querySelector('.mobile-rider-info-bar-description');
      expect(bar.getAttribute('role')).to.equal('region');
      expect(bar.getAttribute('aria-label')).to.equal('Session info');
      expect(toggle.getAttribute('daa-ll')).to.equal('Session-Info-Toggle');
      expect(toggle.getAttribute('aria-controls')).to.equal(controlled.id);
      expect(controlled.id).to.be.a('string').that.is.not.empty;
    });

    it('opens the Session Guide detail view for this session when View all details is clicked', async () => {
      document.body.innerHTML = sessionInfoBarHtml({
        aboutEnabled: 'true', description: 'Lorem ipsum', viewAllDetailsLabel: 'View all details',
      });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      const more = el.querySelector('.mobile-rider-info-bar-more');
      expect(more.getAttribute('daa-ll')).to.equal('View-All-Details');

      const { sessionGuideRequest } = await import('../../../../event-libs/v1/utils/session-store.js');
      more.click();
      expect(sessionGuideRequest.value).to.deep.equal({ sessionId: 's-100' });
    });

    it('does not render a Share button until the session resolves from the store', async () => {
      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      expect(el.querySelector('.mobile-rider-info-bar-share')).to.not.exist;

      sessions.value = [{ id: 's-100', rfCode: 'rf-100' }];
      const shareBtn = el.querySelector('.mobile-rider-info-bar-share');
      expect(shareBtn).to.exist;
      expect(shareBtn.getAttribute('daa-ll')).to.equal('Share');
    });

    // Same copy-to-clipboard behavior as session-broadcast's EndedState.js Share action:
    // clipboard-only (no navigator.share), sharing the session's own page URL.
    it('copies the session page URL to the clipboard when Share is clicked', async () => {
      sessions.value = [{ id: 's-100', rfCode: 'rf-100', sessionPageUrl: '/sessions/s-100' }];
      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      sinon.stub(navigator.clipboard, 'writeText').resolves();

      el.querySelector('.mobile-rider-info-bar-share').click();
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      expect(navigator.clipboard.writeText.calledOnce).to.be.true;
      expect(navigator.clipboard.writeText.firstCall.args[0]).to.include('/sessions/s-100');
    });

    it('renders the Share button immediately when the session is already resolved', async () => {
      sessions.value = [{ id: 's-100', rfCode: 'rf-100', sessionPageUrl: '/sessions/s-100' }];
      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      expect(el.querySelector('.mobile-rider-info-bar-share')).to.exist;
    });

    it('sets the Share button\'s accessible name from the session title once resolved', async () => {
      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      expect(el.querySelector('.mobile-rider-info-bar-share')).to.not.exist;

      sessions.value = [{ id: 's-100', rfCode: 'rf-100', title: 'Opening Keynote' }];
      const shareBtn = el.querySelector('.mobile-rider-info-bar-share');
      expect(shareBtn.getAttribute('aria-label')).to.equal('Share Opening Keynote');
    });

    // MWPW-210449: HTML descriptions go through the same sanitizer as Session Guide/Broadcast.
    it('renders an HTML description sanitized, dropping scripts and event handlers', async () => {
      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      sessions.value = [{
        id: 's-100',
        rfCode: 'rf-100',
        description: '<p>Intro</p><ul><li>One</li></ul><img src="x" onerror="window.__xss = 1"><script>window.__xss = 1</script>',
      }];
      // Counts, not elements: chai printing a DOM node on failure hangs the test runner.
      const desc = el.querySelector('.mobile-rider-info-bar-description');
      expect(desc.querySelector('p')?.textContent).to.equal('Intro');
      expect(desc.querySelector('li')?.textContent).to.equal('One');
      expect(desc.querySelectorAll('script').length).to.equal(0);
      expect(desc.querySelectorAll('[onerror]').length).to.equal(0);
      expect(desc.textContent.includes('<p>')).to.equal(false);
      expect(desc.classList.contains('is-plain-text')).to.equal(false);
      expect(desc.classList.contains('is-rich-text')).to.equal(true);
    });

    // MWPW-211615: normalizeSessions() always adds a tag-free descriptionText; the bar must
    // still render the HTML description rather than the flattened "- " bullet text.
    it('renders the HTML description over the tag-free descriptionText', async () => {
      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      sessions.value = [{
        id: 's-100',
        rfCode: 'rf-100',
        description: '<p>In this session, you\'ll:</p><ul><li>Walk away</li></ul>',
        descriptionText: 'In this session, you\'ll:\n- Walk away',
      }];
      const desc = el.querySelector('.mobile-rider-info-bar-description');
      expect(desc.querySelector('p')?.textContent).to.equal('In this session, you\'ll:');
      expect(desc.querySelectorAll('li').length).to.equal(1);
      expect(desc.textContent.includes('- Walk away')).to.equal(false);
      expect(desc.classList.contains('is-plain-text')).to.equal(false);
    });

    // MWPW-211615 follow-up: a truthy-but-empty HTML description must not blank the bar.
    it('falls back to the authored description when the HTML description has no visible text', async () => {
      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true', description: 'Authored fallback' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      sessions.value = [{
        id: 's-100', rfCode: 'rf-100', description: '<p>&nbsp;</p><p><br></p>', descriptionText: '',
      }];
      const desc = el.querySelector('.mobile-rider-info-bar-description');
      expect(desc.textContent).to.equal('Authored fallback');
      expect(desc.classList.contains('is-hidden')).to.equal(false);
    });

    it('hides the description when neither the session nor the authoring has visible text', async () => {
      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      sessions.value = [{
        id: 's-100', rfCode: 'rf-100', description: '<p></p><script>window.__xss = 1</script>',
      }];
      const desc = el.querySelector('.mobile-rider-info-bar-description');
      expect(desc.classList.contains('is-hidden')).to.equal(true);
      expect(desc.textContent.trim()).to.equal('');
    });

    // The abstract matches the Session Guide detail overlay's rich-text styling (.sg-detail__desc.is-rich-text).
    it('styles an HTML description like the Session Guide rich text', async () => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = '/event-libs/v1/c2/blocks/mobile-rider/mobile-rider.css';
      document.head.append(link);
      await new Promise((resolve) => { link.onload = resolve; link.onerror = resolve; });

      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });
      sessions.value = [{
        id: 's-100',
        rfCode: 'rf-100',
        description: '<p>One</p>\n\n<p>Two</p>\n\n<ul>\n\t<li>A</li>\n\t<li>B</li>\n</ul>\n',
      }];

      const desc = el.querySelector('.mobile-rider-info-bar-description');
      const fontSize = parseFloat(getComputedStyle(desc).fontSize);
      const firstP = desc.querySelector('p');
      const ul = desc.querySelector('ul');
      expect(desc.classList.contains('is-rich-text')).to.equal(true);
      expect(getComputedStyle(desc).whiteSpace).to.equal('normal');
      expect(parseFloat(getComputedStyle(firstP).marginBottom)).to.be.closeTo(fontSize * 0.75, 0.5);
      expect(parseFloat(getComputedStyle(firstP).marginTop)).to.equal(0);
      expect(parseFloat(getComputedStyle(ul).paddingInlineStart)).to.be.closeTo(fontSize * 1.25, 0.5);
      expect(parseFloat(getComputedStyle(ul).marginBottom)).to.equal(0);
    });

    it('does not mark a plain-text description as rich text', async () => {
      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });
      sessions.value = [{ id: 's-100', rfCode: 'rf-100', description: 'Line one\nLine two' }];

      const desc = el.querySelector('.mobile-rider-info-bar-description');
      expect(desc.classList.contains('is-plain-text')).to.equal(true);
      expect(desc.classList.contains('is-rich-text')).to.equal(false);
    });

    it('does not render a Favorite button until the session resolves from the store', async () => {
      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      expect(el.querySelector('.mobile-rider-info-bar-favorite')).to.not.exist;

      sessions.value = [{ id: 's-100', rfCode: 'rf-100' }];
      expect(el.querySelector('.mobile-rider-info-bar-favorite')).to.exist;
    });

    it('renders a Favorite button immediately when the session is already resolved, reflecting the favorited signal', async () => {
      sessions.value = [{ id: 's-100', rfCode: 'rf-100', title: 'Opening Keynote' }];
      document.body.innerHTML = sessionInfoBarHtml({ aboutEnabled: 'true' });
      const el = document.querySelector('.mobile-rider');
      riderInstance = init(el);
      await new Promise((resolve) => { setTimeout(resolve, 50); });

      const favoriteBtn = el.querySelector('.mobile-rider-info-bar-favorite');
      expect(favoriteBtn).to.exist;
      expect(favoriteBtn.getAttribute('aria-label')).to.equal('Add Opening Keynote to favorites');
      expect(favoriteBtn.getAttribute('daa-ll')).to.equal('Add-to-Favorites');

      favorited.value = new Set(['s-100']);
      expect(favoriteBtn.classList.contains('is-favorited')).to.be.true;
      expect(favoriteBtn.getAttribute('aria-label')).to.equal('Remove Opening Keynote from favorites');
      expect(favoriteBtn.getAttribute('daa-ll')).to.equal('Remove-from-Favorites');
    });
  });
  });
}

runMobileRiderSuite('../../../../event-libs/v1/blocks/mobile-rider/mobile-rider.js', 'classic');
runMobileRiderSuite('../../../../event-libs/v1/c2/blocks/mobile-rider/mobile-rider.js', 'C2');
