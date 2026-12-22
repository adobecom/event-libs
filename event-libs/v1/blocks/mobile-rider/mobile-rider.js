/* eslint-disable no-underscore-dangle */
import { createTag } from '../../utils/utils.js';
import { logError, logWarning } from '../../utils/lana-log.js';
import { loadMobileRiderScript, createLoadFallback } from '../../utils/mobile-rider-loader.js';

const DRAWER_CSS_URL = new URL('./drawer.css', import.meta.url).href;
const BLOCK_CSS_URL = new URL('./mobile-rider.css', import.meta.url).href;

const CONFIG = {
  ANALYTICS: { PROVIDER: 'adobe' },
  PLAYER: {
    DEFAULT_OPTIONS: { autoplay: true, controls: true, muted: true },
    CONTAINER_ID: 'mr-adobe',
    VIDEO_ID: 'idPlayer',
    VIDEO_CLASS: 'mobileRider_viewport',
  },
  ASL: { TOGGLE_CLASS: 'isASL' },
  STORE: { ATTACH_RETRIES: 20, ATTACH_INTERVAL_MS: 5 },
};

/** * UTILITIES */
const toBool = (v) => {
  if (typeof v !== 'string') return v;
  const s = v.trim().toLowerCase();
  if (s === 'true') return true;
  if (s === 'false') return false;
  return v;
};

function disposeCurrentPlayer() {
  if (!window.__mr_player) return;
  try { window.__mr_player.dispose?.(); } catch (e) { /* ignore */ }
  window.__mr_player = null;
}

class MobileRider {
  #embedRafId = null;

  #embedGeneration = 0;

  #streamEnded = false;

  #aslObserver = null;

  constructor(el) {
    this.el = el;
    this.isEmbedding = false;
    this.init();
  }

  #storeHas(id) {
    if (!this.store || !id) return false;
    try {
      return this.store.get(id) != null;
    } catch (e) {
      return false;
    }
  }

  #isStreamInactive(vid) {
    if (!this.store || !vid) return false;

    const key = this.#storeHas(this.mainID)
      ? this.mainID
      : (this.#storeHas(vid) ? vid : null);

    if (!key) return false;

    try {
      return this.store.get(key) === false;
    } catch (e) {
      return false;
    }
  }

  async init() {
    try {
      if (!document.getElementById('mobile-rider-css')) {
        createTag('link', { rel: 'stylesheet', href: BLOCK_CSS_URL, id: 'mobile-rider-css' }, '', { parent: document.head });
      }
      this.cfg = this.#parseCfg();
      const [scriptLoaded] = await Promise.all([
        loadMobileRiderScript().then(() => true, () => false),
        this.el.closest('.chrono-box') ? this.#loadStore() : null,
      ]);

      this.#setupDOM();
      const videos = this.cfg.concurrentenabled ? this.#parseConcurrent(this.cfg) : [this.cfg];
      this.allVideos = videos;

      // Kept for "Try again": selecting reads and clears the title in sessionStorage.
      this.initialVideo ??= await this.#selectInitialVideo(videos);
      const selected = this.initialVideo;
      if (this.cfg.concurrentenabled && this.store) this.mainID = videos[0].videoid;

      const videoId = selected.videoid || selected['video-id'];
      if (this.#isStreamInactive(videoId)) {
        this.root?.classList.add('is-hidden');
        return;
      }
      if (!scriptLoaded) {
        this.#showLoadFallback();
        return;
      }

      await this.injectPlayer(videoId, this.cfg.skinid, selected.aslid);

      if (this.cfg.concurrentenabled && videos.length > 1) {
        await this.#initDrawer(videos, selected.videoid);
      }
    } catch (e) { logError('mobile-rider', 'Failed to initialize', e); }
  }

  #setupDOM() {
    this.root = this.el.querySelector('.mobile-rider-player')
      || createTag('div', { class: 'mobile-rider-player' }, '', { parent: this.el });

    this.wrap = this.root.querySelector('.video-wrapper')
      || createTag('div', { class: 'video-wrapper' }, '', { parent: this.root });
  }

  // The loader already retried once (and logged); "Try again" reruns init without a reload.
  #showLoadFallback() {
    this.wrap.replaceChildren(createLoadFallback(async () => {
      await loadMobileRiderScript();
      await this.init();
      return this.wrap;
    }));
  }

  #cancelPendingEmbed() {
    if (this.#embedRafId != null) {
      cancelAnimationFrame(this.#embedRafId);
      this.#embedRafId = null;
    }
  }

  async injectPlayer(vid, skin, asl = null) {
    if (!this.wrap || this.isEmbedding) return;
    this.isEmbedding = true;
    this.#streamEnded = false;
    this.#cancelPendingEmbed();
    this.#disconnectASL();
    const generation = this.#embedGeneration + 1;
    this.#embedGeneration = generation;

    const finish = () => {
      setTimeout(() => { this.isEmbedding = false; }, 100);
    };

    try {
      // A block that isn't on the page (e.g. swapped out by chrono-box while the player script was
      // retried) must not dispose the player of the block that replaced it.
      const wasConnected = this.el.isConnected;
      if (wasConnected) disposeCurrentPlayer();

      this.wrap.innerHTML = '';

      const container = createTag('div', {
        class: 'mobile-rider-container',
        id: CONFIG.PLAYER.CONTAINER_ID,
        'data-videoid': vid,
      }, '', { parent: this.wrap });

      createTag('video', {
        id: CONFIG.PLAYER.VIDEO_ID,
        class: CONFIG.PLAYER.VIDEO_CLASS,
        controls: true,
        playsinline: '',
        poster: this.cfg.poster || this.cfg.thumbnail || '',
      }, '', { parent: container });

      this.#embedRafId = requestAnimationFrame(() => {
        this.#embedRafId = null;

        if (generation !== this.#embedGeneration || this.#streamEnded) {
          finish();
          return;
        }

        // Without this check the lookup by id would find another block's video.
        if (!container.isConnected) {
          finish();
          return;
        }
        if (!wasConnected) disposeCurrentPlayer();

        const videoInDoc = document.getElementById(CONFIG.PLAYER.VIDEO_ID);

        if (!videoInDoc || !window.mobilerider) {
          logWarning('mobile-rider', 'DOM or Library not ready');
          finish();
          return;
        }

        try {
          window.mobilerider.embed(videoInDoc.id, vid, skin, {
            ...CONFIG.PLAYER.DEFAULT_OPTIONS,
            ...this.#getOverrides(),
            analytics: { provider: CONFIG.ANALYTICS.PROVIDER },
            identifier1: vid,
            identifier2: asl || '',
            sessionId: vid,
          });
          if (asl) this.#initASL(container, vid);
          this.#maybeAttachEndListener(vid);
        } catch (e) {
          logError('mobile-rider', 'Embed Error', e);
        }

        finish();
      });
    } catch (e) {
      logError('mobile-rider', 'Inject Error', e);
      finish();
    }
  }

  #getOverrides() {
    return Object.keys(CONFIG.PLAYER.DEFAULT_OPTIONS).reduce((acc, k) => {
      if (k in this.cfg) acc[k] = toBool(this.cfg[k]);
      return acc;
    }, {});
  }

  #maybeAttachEndListener(vid) {
    const tryAttach = () => {
      const mainTracked = this.#storeHas(this.mainID);
      const vidTracked = this.#storeHas(vid);
      if ((mainTracked || vidTracked) && window.__mr_player?.on) {
        this.#attachEndListener(vid);
        return true;
      }
      return false;
    };

    if (tryAttach()) return;

    // Retry a bit: supports tests where instance.store is assigned after init()
    let attempts = 0;
    const tick = () => {
      attempts += 1;
      if (tryAttach()) return;
      if (attempts >= CONFIG.STORE.ATTACH_RETRIES) return;
      setTimeout(tick, CONFIG.STORE.ATTACH_INTERVAL_MS);
    };
    setTimeout(tick, 0);
  }

  #attachEndListener(vid) {
    if (new URLSearchParams(window.location.search).get('avoidStreamEndFlag') === 'true') return;
    // Avoid stacking listeners
    window.__mr_player?.off?.('streamend');
    window.__mr_player?.on?.('streamend', () => {
      this.#streamEnded = true;
      this.#cancelPendingEmbed();
      this.#disconnectASL();

      this.wrap?.querySelector('.mobile-rider-container')?.classList.add('is-hidden');

      if (this.drawer) {
        this.drawer.remove();
        this.drawer = null;
      }

      if (this.store) this.setStatus(vid, false);

      window.__mr_player?.dispose?.();
      window.__mr_player = null;
    });
  }

  async #selectInitialVideo(videos) {
    const urlIdxRaw = new URLSearchParams(window.location.search).get('video');
    const urlIdx = urlIdxRaw ? parseInt(urlIdxRaw, 10) : null;
    if (urlIdx && videos[urlIdx - 1]) return videos[urlIdx - 1];

    const sessionTitle = sessionStorage?.getItem('concurrentVideoTitle');
    if (sessionTitle) {
      const found = videos.find((v) => v.title?.trim() === sessionTitle.trim());
      if (found) {
        sessionStorage.removeItem('concurrentVideoTitle');
        return found;
      }
    }
    return videos[0];
  }

  async #initDrawer(videos, activeId) {
    if (!document.getElementById('mobile-rider-drawer-css')) {
      createTag('link', { rel: 'stylesheet', href: DRAWER_CSS_URL, id: 'mobile-rider-drawer-css' }, '', { parent: document.head });
    }
    const { default: createDrawer } = await import('./drawer.js');
    this.drawer = createDrawer(this.root, {
      items: videos,
      renderItem: (v) => this.#renderDrawerItem(v),
      onItemClick: (_el, v) => this.#activateVideo(v),
    });
    this.drawer?.setActiveById?.(activeId);
  }

  #activateVideo(v) {
    const idx = this.allVideos.indexOf(v) + 1;
    const url = new URL(window.location.href);
    if (idx === 1) url.searchParams.delete('video');
    else url.searchParams.set('video', String(idx));
    if (url.toString() !== window.location.href) window.history.replaceState({}, '', url.toString());
    this.injectPlayer(v.videoid, this.cfg.skinid, v.aslid);
  }

  #renderDrawerItem(v) {
    const item = createTag('div', { class: 'drawer-item', 'data-id': v.videoid, role: 'button', tabindex: '0' });
    if (v.thumbnail) {
      const thumb = createTag('div', { class: 'drawer-item-thumbnail' }, '', { parent: item });
      createTag('img', { src: v.thumbnail }, '', { parent: thumb });
    }
    const content = createTag('div', { class: 'drawer-item-content' }, '', { parent: item });
    createTag('div', { class: 'drawer-item-title' }, v.title || '', { parent: content });
    createTag('div', { class: 'drawer-item-description' }, v.description || '', { parent: content });
    return item;
  }

  #disconnectASL() {
    this.#aslObserver?.disconnect();
    this.#aslObserver = null;
  }

  // MR's own ASL button (inline onclick → window.__mr_player.toggleMedia()) disposes the player
  // and synchronously re-embeds an absolutely positioned one into the container, which collapses
  // to 0px without isASL. Watching the container catches every re-embed — late or re-rendered
  // buttons and programmatic toggles included. Start after the initial embed (also synchronous).
  #initASL(container, vid) {
    this.#disconnectASL();
    this.#aslObserver = new MutationObserver((records, observer) => {
      // The block was swapped out (e.g. by chrono-box) without a new injectPlayer().
      if (!container.isConnected) {
        observer.disconnect();
        return;
      }
      const reembedded = records.some((r) => [...r.addedNodes]
        .some((n) => n.id === CONFIG.PLAYER.VIDEO_ID));
      if (!reembedded) return;
      container.classList.add(CONFIG.ASL.TOGGLE_CLASS);
      // The toggle replaced window.__mr_player, so the end listener must move to the new player.
      if (!this.store) return;
      try {
        this.#maybeAttachEndListener(vid);
      } catch (e) {
        logError('mobile-rider', 'ASL end-listener error', e);
      }
    });
    this.#aslObserver.observe(container, { childList: true });
  }

  #parseCfg() {
    if (this.el.dataset.extractedVideoId) {
      return {
        videoid: this.el.dataset.extractedVideoId,
        skinid: this.el.dataset.extractedSkinId || '',
        autoplay: toBool(this.el.dataset.extractedAutoplay || 'true'),
        poster: this.el.dataset.extractedThumbnail || '',
        concurrentenabled: false,
      };
    }

    return [...this.el.querySelectorAll(':scope > div > div:first-child')].reduce((acc, div) => {
      const key = div.textContent.trim().toLowerCase().replace(/ /g, '-');
      acc[key] = toBool(div.nextElementSibling?.textContent?.trim() || '');
      return acc;
    }, {});
  }

  #parseConcurrent(meta) {
    const matches = Object.keys(meta)
      .filter((k) => k.startsWith('concurrentvideoid'))
      .map((k) => k.replace('concurrentvideoid', ''));

    return [...new Set(matches)].sort((a, b) => Number(a) - Number(b)).map((i) => ({
      videoid: meta[`concurrentvideoid${i}`],
      aslid: meta[`concurrentaslid${i}`],
      title: meta[`concurrenttitle${i}`],
      description: meta[`concurrentdescription${i}`],
      thumbnail: meta[`concurrentthumbnail${i}`],
    }));
  }

  async #loadStore() {
    try {
      const { mobileRiderStore } = await import(
        new URL('../../features/timing-framework/plugins/mobile-rider/plugin.js', import.meta.url).href
      );
      this.store = mobileRiderStore;
    } catch (e) { logError('mobile-rider', 'Store fail', e); }
  }

  setStatus(id, live) { this.#updateStatus(id, live); }

  #updateStatus(id, live) {
    if (!this.store) return;

    const key = this.#storeHas(this.mainID)
      ? this.mainID
      : (this.#storeHas(id) ? id : null);

    if (!key) return;

    try {
      if (this.store.get(key) === live) return;
      this.store.set(key, live);
    } catch (e) {
      logError('mobile-rider', 'Status update failed', e);
    }
  }
}

/**
 * URL/Anchor Helpers
 */
function extractVideoParamsFromHref(anchor) {
  try {
    const href = anchor.getAttribute('href');
    if (!href) return null;
    const url = new URL(href, window.location.href);

    const videoId = url.searchParams.get('videoId')
      || url.searchParams.get('id')
      || url.pathname.split('/').pop();

    if (!videoId || videoId.includes('.html')) return null;

    return {
      videoId,
      skinId: url.searchParams.get('skinId'),
      autoplay: url.searchParams.get('autoplay'),
      thumbnail: url.searchParams.get('thumbnail'),
    };
  } catch (e) { return null; }
}

function handleAnchorElement(anchor) {
  if (anchor.tagName !== 'A' || !anchor.classList.contains('link-block')) return anchor;

  const params = extractVideoParamsFromHref(anchor);
  if (!params || !params.videoId) return anchor;

  const mobileRiderDiv = createTag('div', { class: 'mobile-rider' });

  mobileRiderDiv.dataset.extractedVideoId = params.videoId;
  if (params.skinId) mobileRiderDiv.dataset.extractedSkinId = params.skinId;
  if (params.autoplay) mobileRiderDiv.dataset.extractedAutoplay = params.autoplay;
  if (params.thumbnail) mobileRiderDiv.dataset.extractedThumbnail = params.thumbnail;

  anchor.insertAdjacentElement('afterend', mobileRiderDiv);
  anchor.remove();

  return mobileRiderDiv;
}

export default (el) => {
  const processedEl = handleAnchorElement(el);
  return new MobileRider(processedEl);
};
