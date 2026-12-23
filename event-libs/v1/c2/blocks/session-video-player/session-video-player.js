import { createTag, getMetadata, LIBS } from '../../../utils/utils.js';
import { getEventStartMs, initTierOneEventConfig } from '../../../utils/tier-1-event-config.js';
import BlockMediator from '../../../deps/block-mediator.min.js';
import {
  VIDEO_LAYOUT_DECISION_KEY,
  VIDEO_PLAYABLE_KEY,
  VIDEO_CONTAINER_CLASS,
  VIDEO_PLAYLIST_CONTAINER_CLASS,
  closestSectionWithStyle,
  getVideoProgress as readVideoProgress,
  saveVideoProgress as saveSharedVideoProgress,
  onElementDetached,
  parseJsonMetadata as parseSharedJsonMetadata,
  findEmbeddableVideos,
  readAuthoredConfig,
  resolveSessionId,
  ensureStylesheet,
  watchPlaybackPhase,
  getPlaybackPhase,
  PLAYBACK_PHASE,
  buildSessionFromMetadata,
} from '../../utils/video-session.js';
import { getNowMs, withServerTime } from '../../../utils/session-state.js';
import { logError, logWarning } from '../../../utils/lana-log.js';
import { guardPlayerScroll } from '../../utils/player-scroll-guard.js';
import {
  createYouTubePlayerId, buildYouTubeAnalyticsParams, registerYouTubeTracking,
} from '../../utils/youtube-analytics.js';
import { getYouTubePlayer } from '../../utils/youtube-launch-seed.js';

const LOG_SCOPE = 'session-video-player';
const BLOCK_CSS_URL = new URL('./session-video-player.css', import.meta.url).href;
const MILO_IFRAME_CSS_URL = `${LIBS}/styles/iframe.css`;

const parseJsonMetadata = (name) => parseSharedJsonMetadata(name, LOG_SCOPE);

function ensureMiloIframeCss() {
  ensureStylesheet('milo-iframe-css', MILO_IFRAME_CSS_URL);
}

const VIDEO_PROVIDER_ORIGINS = {
  mpc: ['https://video.tv.adobe.com'],

  youtube: ['https://www.youtube.com', 'https://i.ytimg.com', 'https://www.google.com'],

  mobilerider: ['https://assets.mobilerider.com'],
};

function preconnectVideoProvider(provider) {
  (VIDEO_PROVIDER_ORIGINS[provider] || []).forEach((origin) => {
    const id = `preconnect-${origin.replace(/[^a-z0-9]/gi, '-')}`;
    if (document.getElementById(id)) return;
    createTag('link', {
      rel: 'preconnect', href: origin, crossorigin: '', id,
    }, '', { parent: document.head });
  });
}

const PROGRESS_TICK_SECONDS = 5;
const RESUME_RESTART_THRESHOLD_SECONDS = 30;

export const getVideoProgress = (sessionId) => readVideoProgress(sessionId, LOG_SCOPE);

export const saveVideoProgress = (sessionId, secondsWatched, length = null) => saveSharedVideoProgress(sessionId, secondsWatched, length, LOG_SCOPE);

function pickEmbeddableVideo(sessionTimes) {
  return findEmbeddableVideos(sessionTimes).find((video) => video.kind === 'onDemand') || null;
}

function buildVideoFromCatalog(session) {
  if (session?.mpcId) {
    return { provider: 'mpc', url: `${ADOBE_TV_ORIGIN}/v/${session.mpcId}?autoplay=true` };
  }
  if (session?.youTubeId) {
    return { provider: 'youtube', url: session.youTubeId };
  }
  return null;
}

const ADOBE_TV_ORIGIN = 'https://video.tv.adobe.com';
const MPC_MESSAGE_TYPE = 'mpcStatus';
const MPC_ACTION_TYPE = 'mpcAction';
const MPC_STATE_LOAD = 'load';
const MPC_STATE_PAUSE = 'pause';
const MPC_STATE_TICK = 'tick';
const MPC_STATE_COMPLETE = 'complete';

function extractYouTubeId(url) {
  const embedMatch = url.match(/youtube(?:-nocookie)?\.com\/embed\/([a-zA-Z0-9_-]{11})/);
  if (embedMatch) return embedMatch[1];
  const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (watchMatch) return watchMatch[1];
  const bareMatch = url.match(/^([a-zA-Z0-9_-]{11})$/);
  return bareMatch ? bareMatch[1] : null;
}

function buildMiloVideo(video) {
  ensureMiloIframeCss();
  const container = createTag('div', { class: 'milo-video' });
  if (video.provider === 'youtube') {
    const youtubeId = extractYouTubeId(video.url);
    const params = buildYouTubeAnalyticsParams();
    params.set('origin', window.location.origin);
    params.set('autoplay', '1');
    const src = youtubeId
      ? `https://www.youtube.com/embed/${youtubeId}?${params}`
      : video.url;
    createTag('iframe', {
      src,
      class: 'youtube',
      id: youtubeId ? createYouTubePlayerId(youtubeId) : '',
      webkitallowfullscreen: '',
      mozallowfullscreen: '',
      allowfullscreen: '',
      scrolling: 'no',
      allow: 'encrypted-media; accelerometer; gyroscope; picture-in-picture',
      title: getMetadata('title')?.trim() || getMetadata('en-title')?.trim() || 'YouTube video player',
    }, '', { parent: container });
    return container;
  }
  createTag('iframe', {
    src: withServerTime(video.url),
    class: 'adobetv',
    webkitallowfullscreen: '',
    mozallowfullscreen: '',
    allowfullscreen: '',
    scrolling: 'no',
    allow: 'encrypted-media',
    title: 'Adobe Video Publishing Cloud Player',
    loading: 'lazy',
  }, '', { parent: container });
  return container;
}

export function resumeMpcVideo(iframe, progress) {
  if (!progress?.length) return;
  if (progress.secondsWatched >= progress.length - RESUME_RESTART_THRESHOLD_SECONDS) return;
  try {
    iframe.contentWindow?.postMessage({
      type: MPC_ACTION_TYPE,
      action: 'play',
      currentTime: Math.floor(progress.secondsWatched),
    }, ADOBE_TV_ORIGIN);
  } catch (error) {

    logError(LOG_SCOPE, 'could not resume mpc playback', error);
  }
}

export function convertIsoDurationToSeconds(iso) {
  if (!iso || typeof iso !== 'string') return 0;
  const match = iso.match(/P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?/);
  if (!match) return 0;
  const [, , , , hours = '0', minutes = '0', seconds = '0'] = match;
  return (parseInt(hours, 10) * 3600) + (parseInt(minutes, 10) * 60) + parseInt(seconds, 10);
}

const mpcDurationByVideoId = new Map();
const inflightDurationRequests = new Map();
const MPC_DURATION_TIMEOUT_MS = 8000;

async function fetchMpcVideoDuration(mpcVideoId) {
  if (!mpcVideoId) return null;
  if (mpcDurationByVideoId.has(mpcVideoId)) return mpcDurationByVideoId.get(mpcVideoId);
  if (inflightDurationRequests.has(mpcVideoId)) return inflightDurationRequests.get(mpcVideoId);

  const request = (async () => {
    try {

      const response = await fetch(
        `${ADOBE_TV_ORIGIN}/v/${mpcVideoId}?format=json-ld`,
        { signal: AbortSignal.timeout(MPC_DURATION_TIMEOUT_MS) },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      const seconds = convertIsoDurationToSeconds(payload?.jsonLinkedData?.duration || '') || null;
      mpcDurationByVideoId.set(mpcVideoId, seconds);
      return seconds;
    } catch (error) {
      logError(LOG_SCOPE, `could not fetch mpc video duration for "${mpcVideoId}"`, error);
      return null;
    } finally {
      inflightDurationRequests.delete(mpcVideoId);
    }
  })();

  inflightDurationRequests.set(mpcVideoId, request);
  return request;
}

function notifyProgressChanged(sessionId) {
  window.dispatchEvent(new CustomEvent('session-video-player:progress', { detail: { sessionId } }));
}

function notifyStateChanged(sessionId, state) {
  window.dispatchEvent(new CustomEvent('session-video-player:state', { detail: { sessionId, state } }));
}

function ensureMpcLength(sessionId, mpcVideoId, currentTime, length) {
  if (length != null) return;
  if (getVideoProgress(sessionId)?.length != null) return;
  fetchMpcVideoDuration(mpcVideoId)
    .then((fetchedLength) => {
      if (fetchedLength == null) return;
      const latest = getVideoProgress(sessionId);
      saveVideoProgress(sessionId, latest?.secondsWatched ?? currentTime, fetchedLength);
      notifyProgressChanged(sessionId);
    })
    .catch((error) => logError(LOG_SCOPE, 'could not backfill mpc duration', error));
}

function watchMpcPlayback(sessionId, iframe) {

  let lastSavedTickSecond = null;

  const saveTickProgress = ({ mpcVideoId, currentTime, length }) => {
    const tickSecond = Math.floor(currentTime);
    const isNewSecond = tickSecond !== lastSavedTickSecond;
    if (!isNewSecond || tickSecond % PROGRESS_TICK_SECONDS !== 0) return;
    lastSavedTickSecond = tickSecond;
    saveVideoProgress(sessionId, currentTime, length);
    notifyProgressChanged(sessionId);
    ensureMpcLength(sessionId, mpcVideoId, currentTime, length);
  };

  const handleComplete = ({ length }) => {

    const finalLength = length ?? getVideoProgress(sessionId)?.length ?? null;
    if (finalLength != null) {
      saveVideoProgress(sessionId, finalLength, finalLength);
      notifyProgressChanged(sessionId);
    }
    notifyStateChanged(sessionId, 'ended');
  };

  const handlers = {
    [MPC_STATE_LOAD]: (payload) => {
      resumeMpcVideo(iframe, getVideoProgress(sessionId));
      ensureMpcLength(sessionId, payload.mpcVideoId, payload.currentTime, payload.length);
    },
    [MPC_STATE_PAUSE]: (payload) => {
      saveVideoProgress(sessionId, payload.currentTime, payload.length);
      notifyProgressChanged(sessionId);
      notifyStateChanged(sessionId, 'pause');
      ensureMpcLength(sessionId, payload.mpcVideoId, payload.currentTime, payload.length);
    },
    [MPC_STATE_TICK]: (payload) => {
      saveTickProgress(payload);

      notifyStateChanged(sessionId, 'play');
    },
    [MPC_STATE_COMPLETE]: handleComplete,
  };

  const handleMessage = (event) => {
    if (event.origin !== ADOBE_TV_ORIGIN) return;
    if (event.data?.type !== MPC_MESSAGE_TYPE) return;

    const handler = handlers[event.data.state];
    if (!handler) return;

    try {
      handler({
        mpcVideoId: event.data.id,
        currentTime: event.data.currentTime,
        length: event.data.length,
      });
    } catch (error) {

      logError(LOG_SCOPE, `could not handle mpc "${event.data.state}" message`, error);
    }
  };

  window.addEventListener('message', handleMessage);
  onElementDetached(iframe, () => window.removeEventListener('message', handleMessage));
}

const YOUTUBE_IFRAME_API_URL = 'https://www.youtube.com/iframe_api';
const YOUTUBE_API_TIMEOUT_MS = 15000;
const YOUTUBE_POLL_MS = 100;
// Launch must load the API itself, or it misses the one-time ready callback and sends no media
// analytics. Load it ourselves only when Launch hasn't: sooner if Launch isn't on the page.
const YOUTUBE_API_WAIT_FOR_LAUNCH_MS = 5000;
const YOUTUBE_API_WAIT_NO_LAUNCH_MS = 3000;
// Longer than LAUNCH_RESCAN_DELAY_MS, so Launch always gets to attach first.
const LAUNCH_ATTACH_WAIT_MS = 2000;

let youTubeApiReady = null;

// Milo stubs `_satellite.track` up front, even if an ad blocker stops Launch; only Launch has buildInfo.
const isLaunchLoaded = () => Boolean(window._satellite?.buildInfo);

function requestYouTubeIframeApi(onError) {
  const alreadyRequested = [...document.scripts]
    .some((script) => script.src.includes('youtube.com/iframe_api'));
  if (alreadyRequested) return;
  const script = createTag('script', { src: YOUTUBE_IFRAME_API_URL }, '', { parent: document.head });
  script.addEventListener('error', onError, { once: true });
}

// Polls rather than using onYouTubeIframeAPIReady: Launch replaces that callback, and also calls it
// itself before the API exists.
function ensureYouTubeIframeApi() {
  if (window.YT?.Player) return Promise.resolve();
  if (youTubeApiReady) return youTubeApiReady;

  youTubeApiReady = new Promise((resolve, reject) => {
    const startedAt = Date.now();
    let requested = false;
    let pollId = null;
    const fail = (message) => {
      clearInterval(pollId);
      youTubeApiReady = null;
      reject(new Error(message));
    };

    pollId = setInterval(() => {
      const waited = Date.now() - startedAt;
      if (window.YT?.Player) {
        clearInterval(pollId);
        resolve();
      } else if (waited >= YOUTUBE_API_TIMEOUT_MS) {
        fail(`YouTube IFrame API did not load within ${YOUTUBE_API_TIMEOUT_MS}ms`);
      } else if (!requested && waited >= (isLaunchLoaded()
        ? YOUTUBE_API_WAIT_FOR_LAUNCH_MS : YOUTUBE_API_WAIT_NO_LAUNCH_MS)) {
        requested = true;
        requestYouTubeIframeApi(() => fail('YouTube IFrame API script failed to load'));
      }
    }, YOUTUBE_POLL_MS);
  });

  return youTubeApiReady;
}

// Resolves with Launch's player, or null when Launch isn't going to attach one.
function waitForLaunchPlayer(iframe) {
  return new Promise((resolve) => {
    let completeAt = null;
    const check = () => {
      const player = getYouTubePlayer(iframe);
      if (player || !isLaunchLoaded() || !iframe.isConnected) {
        resolve(player);
        return;
      }
      if (completeAt === null && document.readyState === 'complete') completeAt = Date.now();
      if (completeAt !== null && Date.now() - completeAt >= LAUNCH_ATTACH_WAIT_MS) {
        resolve(null);
        return;
      }
      setTimeout(check, YOUTUBE_POLL_MS);
    };
    check();
  });
}

function resumeYouTubeVideo(player, sessionId) {
  const saved = getVideoProgress(sessionId);
  const duration = player?.getDuration?.();
  if (!saved?.length || !duration) return;
  if (saved.secondsWatched >= duration - RESUME_RESTART_THRESHOLD_SECONDS) return;
  try {
    player.seekTo(saved.secondsWatched, true);
  } catch (error) {
    logError(LOG_SCOPE, 'could not resume youtube playback', error);
  }
}

async function watchYouTubePlayback(sessionId, iframe) {
  try {
    await ensureYouTubeIframeApi();
  } catch (error) {

    logError(LOG_SCOPE, 'youtube playback tracking unavailable', error);
    return;
  }

  if (!iframe.id) return;
  const launchPlayer = await waitForLaunchPlayer(iframe);
  if (!iframe.isConnected) return;

  let progressIntervalId = null;
  const stopProgressPolling = () => {
    if (progressIntervalId == null) return;
    clearInterval(progressIntervalId);
    progressIntervalId = null;
  };

  const saveCurrentProgress = (player) => {
    const currentTime = player?.getCurrentTime?.();
    const duration = player?.getDuration?.();
    if (currentTime == null || duration == null) return;
    saveVideoProgress(sessionId, currentTime, duration);
    notifyProgressChanged(sessionId);
  };

  onElementDetached(iframe, stopProgressPolling);

  let started = false;
  const handleReady = (player) => {
    const duration = player?.getDuration?.();
    if (started || !duration) return;
    started = true;
    resumeYouTubeVideo(player, sessionId);
    saveVideoProgress(sessionId, getVideoProgress(sessionId)?.secondsWatched ?? 0, duration);
    notifyProgressChanged(sessionId);
  };

  const handleStateChange = (event) => {
    const { PlayerState } = window.YT;

    stopProgressPolling();

    if (event.data === PlayerState.PLAYING) {
      handleReady(event.target);

      progressIntervalId = setInterval(
        () => saveCurrentProgress(event.target),
        PROGRESS_TICK_SECONDS * 1000,
      );
      notifyStateChanged(sessionId, 'play');
      return;
    }
    if (event.data === PlayerState.PAUSED) {
      saveCurrentProgress(event.target);
      notifyStateChanged(sessionId, 'pause');
      return;
    }
    if (event.data === PlayerState.ENDED) {
      const duration = event.target?.getDuration?.();
      if (duration) {
        saveVideoProgress(sessionId, duration, duration);
        notifyProgressChanged(sessionId);
      }
      notifyStateChanged(sessionId, 'ended');
    }
  };

  // A video that is already playing when we connect never repeats its play event.
  const handleConnected = (player) => {
    const { PLAYING } = window.YT.PlayerState;
    if (player?.getPlayerState?.() !== PLAYING) handleReady(player);
    else if (progressIntervalId == null) handleStateChange({ data: PLAYING, target: player });
  };

  const events = {
    onReady: (event) => handleConnected(event.target),
    onStateChange: handleStateChange,
    onError: (event) => logError(LOG_SCOPE, `youtube player reported error code ${event.data}`),
  };

  try {
    if (launchPlayer) {
      Object.entries(events).forEach(([name, handler]) => {
        launchPlayer.addEventListener(name, handler);
      });
      // Its ready event may already have fired.
      handleConnected(launchPlayer);
    } else {
      // eslint-disable-next-line no-new -- the YT.Player manages itself via its event callbacks
      new window.YT.Player(iframe.id, { events });
    }
  } catch (error) {
    stopProgressPolling();
    logError(LOG_SCOPE, 'could not attach youtube player', error);
  }
}

function removeMobileRiderPlayer(el) {
  const rider = el.querySelector('.mobile-rider');
  if (!rider) return;
  try { window.__mr_player?.dispose?.(); } catch (e) { /* already disposed or mid-teardown */ }
  window.__mr_player = null;
  rider.remove();
}

async function loadMobileRiderPlayer(el, video) {
  const { default: initMobileRider } = await import('../mobile-rider/mobile-rider.js');
  el.querySelector('.milo-video')?.remove();
  const rider = createTag('div', { class: 'mobile-rider' }, '', { parent: el });
  rider.dataset.extractedVideoId = video.videoId;
  if (video.skinId) rider.dataset.extractedSkinId = video.skinId;
  rider.dataset.extractedAutoplay = 'true';
  initMobileRider(rider);
  removeLoaderWhenSized(el, rider);
  el.dataset.embedded = 'true';
}

function loadVideoPlayer(el, sessionId, video) {
  if (video.provider === 'mobilerider') {
    loadMobileRiderPlayer(el, video).catch((error) => {
      removeLoaderPlaceholder(el);
      logError(LOG_SCOPE, 'could not load MobileRider DVR player', error);
    });
    return;
  }

  const builtContainer = buildMiloVideo(video);
  const iframe = builtContainer.firstElementChild;

  // A prior phase may have mounted the MobileRider DVR player; always clear it before mounting the
  // iframe so a DVR_BUFFER → ON_DEMAND swap replaces the old player rather than stacking beside it.
  removeMobileRiderPlayer(el);

  const authoredMiloVideo = el.querySelector('.milo-video');
  if (authoredMiloVideo) {
    authoredMiloVideo.replaceChildren(iframe);
  } else {
    el.append(builtContainer);
  }

  if (video.provider === 'youtube') {
    watchYouTubePlayback(sessionId, iframe);
    if (iframe.id) registerYouTubeTracking(iframe, LOG_SCOPE);
  } else watchMpcPlayback(sessionId, iframe);

  removeLoaderPlaceholder(el);
  el.dataset.embedded = 'true';
}

function isInsidePlaylistContainer(el) {

  return Boolean(closestSectionWithStyle(el, VIDEO_PLAYLIST_CONTAINER_CLASS));
}

function isWinningInstance(el, hasPlaylist) {
  return isInsidePlaylistContainer(el) ? hasPlaylist : !hasPlaylist;
}

function hideLosingInstance(el) {
  if (closestSectionWithStyle(el, VIDEO_CONTAINER_CLASS)) return;
  el.classList.add('session-video-hidden');
}

// Upper bound on the reserved slot, so a decision or player that never arrives can't leave it spinning.
const LOADER_MAX_MS = 15000;
const loaderCleanups = new WeakMap();

function removeLoaderPlaceholder(el) {
  loaderCleanups.get(el)?.forEach((cleanup) => cleanup());
  loaderCleanups.delete(el);
  el.classList.remove('session-video-loading');
  el.querySelector('.session-video-player-loader')?.remove();
}

function showLoaderPlaceholder(el) {
  if (!closestSectionWithStyle(el, VIDEO_CONTAINER_CLASS)) return;
  if (el.querySelector('.session-video-player-loader')) return;
  el.classList.add('session-video-loading');
  createTag('div', { class: 'session-video-player-loader', 'aria-hidden': 'true' }, '', { parent: el });
  const timer = setTimeout(() => removeLoaderPlaceholder(el), LOADER_MAX_MS);
  loaderCleanups.set(el, [() => clearTimeout(timer)]);
}

// MobileRider builds its player after loading a remote script, so `target` is still empty here;
// keep the slot until the player takes up space, or the body jumps up and back down.
function removeLoaderWhenSized(el, target) {
  if (!loaderCleanups.has(el)) return;
  if (target.offsetHeight > 0) {
    removeLoaderPlaceholder(el);
    return;
  }
  const observer = new ResizeObserver(() => {
    if (target.offsetHeight > 0) removeLoaderPlaceholder(el);
  });
  observer.observe(target);
  loaderCleanups.get(el).push(() => observer.disconnect());
}

function awaitEmbedDecision(el) {
  const existingDecision = BlockMediator.get(VIDEO_LAYOUT_DECISION_KEY);
  if (existingDecision != null) {
    return Promise.resolve(isWinningInstance(el, existingDecision.hasPlaylist));
  }

  return new Promise((resolve) => {
    const unsubscribe = BlockMediator.subscribe(VIDEO_LAYOUT_DECISION_KEY, ({ newValue }) => {
      if (newValue == null) return;
      unsubscribe();
      resolve(isWinningInstance(el, Boolean(newValue.hasPlaylist)));
    });
  });
}

function resolveVideoForPhase(phase, sessionTimes, session) {
  if (phase === PLAYBACK_PHASE.ON_DEMAND) {
    return pickEmbeddableVideo(sessionTimes) || buildVideoFromCatalog(session);
  }
  if (phase === PLAYBACK_PHASE.DVR_BUFFER) {
    if (!session?.mrDvrVideoId) return null;
    return { provider: 'mobilerider', videoId: session.mrDvrVideoId, skinId: session.mrSkinId };
  }
  return null;
}

const PLAYABLE_PHASES = [PLAYBACK_PHASE.DVR_BUFFER, PLAYBACK_PHASE.ON_DEMAND];

// Predicts the first phase before the live-stream poll answers, so the slot is only reserved when a
// video will mount. A MobileRider stream counts as live (no player here) until its scheduled end.
function expectsVideoOnLoad(session, sessionTimes) {
  const nowMs = getNowMs();
  const endMs = Date.parse(session.endTimeUtc);
  const assumeLive = session.mrStreamId && !(Number.isFinite(endMs) && nowMs >= endMs);
  const phase = getPlaybackPhase(session, {
    nowMs,
    eventStartMs: getEventStartMs(),
    liveStreamActiveIds: new Set(assumeLive ? [session.mrStreamId] : []),
  });
  return PLAYABLE_PHASES.includes(phase) && Boolean(resolveVideoForPhase(phase, sessionTimes, session));
}

function buildRenderModel(el) {
  const config = readAuthoredConfig(el);
  const sessionId = resolveSessionId(config);
  if (!sessionId) {
    logWarning(LOG_SCOPE, 'no session-id (page metadata or authored) — nothing to render');
    return null;
  }

  const sessionTimes = parseJsonMetadata('session-times');
  const session = buildSessionFromMetadata(sessionTimes);

  initTierOneEventConfig();

  return { sessionId, sessionTimes, session };
}

function loadWhenDecided(el, sessionId, video) {
  preconnectVideoProvider(video.provider);

  (async () => {
    try {
      const isWinner = await awaitEmbedDecision(el);
      if (!isWinner) {
        // Lost the layout decision (video goes to the other container) — drop the reserved loader
        // so the main instance doesn't keep a spinner above the real player.
        removeLoaderPlaceholder(el);
        hideLosingInstance(el);
        return;
      }
      loadVideoPlayer(el, sessionId, video);
    } catch (error) {
      removeLoaderPlaceholder(el);
      logError(LOG_SCOPE, 'could not resolve the video layout decision', error);
    }
  })();
}

export default async function init(el) {
  ensureStylesheet('session-video-player-css', BLOCK_CSS_URL);
  guardPlayerScroll(el);

  const model = buildRenderModel(el);
  if (!model) {
    el.remove();
    return;
  }
  const { sessionId, session, sessionTimes } = model;

  // Reserve the main slot + show a loader immediately so the body doesn't jump when the video
  // mounts later (no-op for the playlist-container instance, or when no video is expected).
  if (expectsVideoOnLoad(session, sessionTimes)) showLoaderPlaceholder(el);

  let embeddedPhase = null;

  const onPhase = (phase) => {
    if (!el.isConnected) return;
    const video = PLAYABLE_PHASES.includes(phase)
      ? resolveVideoForPhase(phase, sessionTimes, session)
      : null;

    if (video && phase === embeddedPhase) {
      return;
    }

    if (video) {
      const isFirstEmbed = embeddedPhase === null;
      const previousPhase = embeddedPhase;
      embeddedPhase = phase;
      if (isFirstEmbed) {
        BlockMediator.set(VIDEO_PLAYABLE_KEY, { sessionId, phase });
        window.dispatchEvent(new CustomEvent('session-video-player:playable', { detail: { sessionId, phase } }));
        loadWhenDecided(el, sessionId, video);
      } else {
        if (previousPhase !== phase) {
          BlockMediator.set(VIDEO_PLAYABLE_KEY, { sessionId, phase });
          window.dispatchEvent(new CustomEvent('session-video-player:playable', { detail: { sessionId, phase } }));
        }
        const nowWinning = isWinningInstance(el, BlockMediator.get(VIDEO_LAYOUT_DECISION_KEY)?.hasPlaylist);
        if (nowWinning) {
          el.classList.remove('session-video-hidden');
          preconnectVideoProvider(video.provider);
          loadVideoPlayer(el, sessionId, video);
        } else {
          removeMobileRiderPlayer(el);
          el.querySelector('.milo-video')?.remove();
          delete el.dataset.embedded;
          hideLosingInstance(el);
        }
      }
      return;
    }
    removeLoaderPlaceholder(el);

    // Moved back to a non-playable phase (e.g. poll reports live) — tear down the stale player and
    // re-announce the phase so the playlist (if it had rendered for ON_DEMAND) can hide itself.
    if (embeddedPhase !== null && !PLAYABLE_PHASES.includes(phase)) {
      removeMobileRiderPlayer(el);
      el.querySelector('.milo-video')?.remove();
      delete el.dataset.embedded;
      embeddedPhase = null;
      BlockMediator.set(VIDEO_PLAYABLE_KEY, { sessionId, phase });
      window.dispatchEvent(new CustomEvent('session-video-player:playable', { detail: { sessionId, phase } }));
      return;
    }

    if (embeddedPhase === null && PLAYABLE_PHASES.includes(phase)) {
      logWarning(LOG_SCOPE, `session is in "${phase}" phase with no embeddable video — removing`);
      el.remove();
    }
  };

  const stopWatching = watchPlaybackPhase(session, onPhase, { eventStartMs: getEventStartMs() });
  onElementDetached(el, stopWatching);
}
