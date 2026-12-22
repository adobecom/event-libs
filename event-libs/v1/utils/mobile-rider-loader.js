// MobileRider player script loading and the "couldn't load" fallback, shared by the C1/C2
// mobile-rider blocks and the auto-block import in decorate.js (MWPW-217276).
import { createTag, getEventConfig } from './utils.js';
import { logError, logWarning } from './lana-log.js';

const LOG_SCOPE = 'mobile-rider,script-load';

export const MR_SCRIPT_URLS = {
  DEV: '//assets.mobilerider.com/p/player-adobe-integration/player.min.js',
  PROD: '//assets.mobilerider.com/p/adobe/player.min.js',
};

// PROVISIONAL copy pending UX review (MWPW-217276). This is the only place it lives.
export const LOAD_FALLBACK_COPY = {
  message: 'The video player couldn\'t load.',
  retry: 'Try again',
  retrying: 'Loading the video player…',
};

export const RETRY_DELAY_MS = 1500;
// Fill the live region after insertion so screen readers announce it.
const ANNOUNCE_DELAY_MS = 100;

const DEFAULT_SETTINGS = { scriptUrl: null, retryDelayMs: RETRY_DELAY_MS };
const settings = { ...DEFAULT_SETTINGS };
let scriptPromise = null;
let outcomeLogged = false;

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Test hook: override the script URL and/or retry delay. */
export function configureMobileRiderLoader(options = {}) {
  Object.assign(settings, options);
}

/** Test hook: restore defaults and forget the shared attempt and logged outcome. */
export function resetMobileRiderLoader() {
  Object.assign(settings, DEFAULT_SETTINGS);
  scriptPromise = null;
  outcomeLogged = false;
}

export function getMobileRiderScriptUrl() {
  if (settings.scriptUrl) return settings.scriptUrl;
  const env = getEventConfig()?.miloConfig?.env?.name || 'prod';
  return env === 'prod' ? MR_SCRIPT_URLS.PROD : MR_SCRIPT_URLS.DEV;
}

/** Calls attempt(0); if it rejects, waits delayMs and returns attempt(1). */
export async function retryOnce(attempt, delayMs = RETRY_DELAY_MS) {
  try {
    return await attempt(0);
  } catch (e) {
    await wait(delayMs);
    return attempt(1);
  }
}

function injectScript(src) {
  return new Promise((resolve, reject) => {
    const script = createTag('script', { src, async: true }, '', { parent: document.head });
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error(`Script Load Fail (online: ${navigator.onLine})`));
    };
  });
}

function logOutcomeOnce(log, message, error) {
  if (outcomeLogged) return;
  outcomeLogged = true;
  log(LOG_SCOPE, message, error);
}

/**
 * Loads the MobileRider player script, retrying once after a short delay. Players on the page
 * share one attempt. Logs once per page when an attempt failed; a clean first load logs nothing.
 */
export function loadMobileRiderScript() {
  if (window.mobilerider) return Promise.resolve();
  if (!scriptPromise) {
    let src;
    let firstError = null;
    scriptPromise = retryOnce(async (attemptIndex) => {
      if (attemptIndex > 0 && window.mobilerider) return;
      src = getMobileRiderScriptUrl();
      try {
        await injectScript(src);
      } catch (e) {
        firstError ??= e;
        throw e;
      }
    }, settings.retryDelayMs).then(() => {
      if (firstError) logOutcomeOnce(logWarning, `Player script loaded on retry: ${src}`, firstError);
    }, (e) => {
      scriptPromise = null;
      logOutcomeOnce(logError, `Player script failed to load after retry: ${src}`, e);
      throw e;
    });
  }
  return scriptPromise;
}

/**
 * Builds the "couldn't load" fallback. "Try again" awaits onRetry(): when it resolves the
 * fallback is removed and, if it had focus, focus moves to the returned element; when it
 * rejects the message is shown (and announced) again.
 */
export function createLoadFallback(onRetry) {
  const fallback = createTag('div', { class: 'mobile-rider-load-fallback' });
  const status = createTag('p', {
    class: 'mobile-rider-load-fallback-message',
    role: 'status',
    'aria-live': 'polite',
  }, '', { parent: fallback });
  const button = createTag('button', {
    type: 'button',
    class: 'mobile-rider-load-fallback-retry',
  }, LOAD_FALLBACK_COPY.retry, { parent: fallback });

  setTimeout(() => { status.textContent = LOAD_FALLBACK_COPY.message; }, ANNOUNCE_DELAY_MS);

  let busy = false;
  button.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    const hadFocus = fallback.contains(document.activeElement);
    status.textContent = LOAD_FALLBACK_COPY.retrying;
    try {
      const focusTarget = await onRetry();
      // Don't pull focus back if the user moved on while the player was loading.
      const active = document.activeElement;
      const canMoveFocus = hadFocus
        && (!active || active === document.body || fallback.contains(active));
      fallback.remove();
      if (canMoveFocus && focusTarget instanceof HTMLElement && focusTarget.isConnected) {
        if (focusTarget.tabIndex < 0) focusTarget.setAttribute('tabindex', '-1');
        focusTarget.focus({ preventScroll: true });
      }
    } catch (e) {
      status.textContent = LOAD_FALLBACK_COPY.message;
    } finally {
      busy = false;
    }
  });

  return fallback;
}
