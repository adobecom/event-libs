import { logError, logWarning } from '../../utils/lana-log.js';
import { activateLaunchYouTube } from './youtube-launch-seed.js';

let playerCount = 0;
const registeredIframes = new WeakSet();

export function createYouTubePlayerId(videoId) {
  const base = `player-${String(videoId ?? '').replace(/[^\w-]/g, '')}`;
  if (base !== 'player-' && !document.getElementById(base)) return base;

  let id;
  do {
    playerCount += 1;
    id = base === 'player-' ? `player-${playerCount}` : `${base}-${playerCount}`;
  } while (document.getElementById(id));
  return id;
}

export function buildYouTubeAnalyticsParams(videoType = 'vod') {
  return new URLSearchParams({
    enablejsapi: '1',
    rel: '0',
    videotype: videoType,
  });
}

// Launch can finish loading after the page completes (e.g. Broadcast), so wait up to ~30s for
// `_satellite.track`: alloy's first event (the signal trackAnalyticsEvent uses) or a poll.
const LAUNCH_POLL_MS = 500;
const LAUNCH_MAX_POLLS = 60;
let launchWarningLogged = false;

const hasLaunch = () => typeof window._satellite?.track === 'function';

// onReady(waited): waited is false when Launch was already there.
function whenLaunchReady(iframe, onReady, onMissing) {
  if (hasLaunch()) {
    onReady(false);
    return;
  }

  let polls = 0;
  let poll;
  const stop = () => {
    clearInterval(poll);
    window.removeEventListener('alloy_sendEvent', check);
  };
  function check() {
    if (!iframe.isConnected) {
      stop();
    } else if (hasLaunch()) {
      stop();
      onReady(true);
    }
  }
  window.addEventListener('alloy_sendEvent', check);
  poll = setInterval(() => {
    polls += 1;
    check();
    if (polls >= LAUNCH_MAX_POLLS && iframe.isConnected && !hasLaunch()) {
      stop();
      onMissing();
    }
  }, LAUNCH_POLL_MS);
}

export function registerYouTubeTracking(iframe, scope) {
  if (!iframe?.isConnected || registeredIframes.has(iframe)) return;
  registeredIframes.add(iframe);

  const track = (waited) => {
    try {
      window._satellite.track('trackYoutube');
      // When Launch loads after the iframe, its own scan finds it; a second scan would attach (and
      // count) the same video twice.
      activateLaunchYouTube({ rescan: !waited });
    } catch (err) {
      logError(scope, 'failed to register YouTube tracking', err);
    }
  };

  const warnMissing = () => {
    if (launchWarningLogged) return;
    launchWarningLogged = true;
    logWarning(scope, 'YouTube tracking unavailable: Launch is not ready');
  };

  const trackWhenReady = () => {
    if (document.readyState !== 'complete') return;
    document.removeEventListener('readystatechange', trackWhenReady);
    if (!iframe.isConnected) return;
    whenLaunchReady(iframe, track, warnMissing);
  };

  if (document.readyState === 'complete') trackWhenReady();
  else document.addEventListener('readystatechange', trackWhenReady);
}
