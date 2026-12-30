import { LIBS, safeUrl } from './utils.js';
import {
  buildWatchUrl, deriveSessionState, getNowMs, getWatchDestination, shouldAvoidStreamEnd,
} from './session-state.js';
import { openSessionGuideDetail } from './session-store.js';
import { getHomepagePath, getBroadcastPath } from './tier-1-event-config.js';
import { maxDefault } from './max-defaults.js';
import { MAX_EVENT_PAGES } from './constances.js';
import { registerStreamIds, subscribe } from '../services/sessions/poller.js';

function normalizePath(path) {
  return (path || '').replace(/\/$/, '');
}

function resolveHomepageAction(dataset, nowMs) {
  const homepagePath = getHomepagePath() || window.location.pathname;
  const anchorId = dataset.homepageAnchorId;

  if (normalizePath(window.location.pathname) === normalizePath(homepagePath)) {
    return anchorId ? { type: 'scroll', anchorId } : { type: 'none' };
  }

  const url = safeUrl(buildWatchUrl(
    anchorId ? `${homepagePath}#${anchorId}` : homepagePath, undefined, nowMs,
  ));
  return url ? { type: 'navigate', url } : { type: 'none' };
}

const liveStreamActiveIds = new Set();
let mrPollStarted = false;

function startMobileRiderPolling() {
  if (mrPollStarted) return;
  mrPollStarted = true;

  const streamIds = [...document.querySelectorAll('.event-card[data-mr-stream-id]')]
    .map((card) => card.dataset.mrStreamId);
  if (!streamIds.length) return;

  const streamIdSet = new Set(streamIds);
  subscribe(({ active }) => {
    liveStreamActiveIds.clear();
    active.filter((id) => streamIdSet.has(id)).forEach((id) => liveStreamActiveIds.add(id));
  });
  registerStreamIds(streamIds);
}

export function getLiveStreamActiveIds() {
  return liveStreamActiveIds;
}

export function resolveCardAction(dataset, nowMs = getNowMs(), activeStreamIds = liveStreamActiveIds) {
  const { sessionId, sessionUrl, mrStreamId } = dataset;
  const state = deriveSessionState(
    {
      startTimeUtc: dataset.startTimeUtc,
      endTimeUtc: dataset.endTimeUtc,
      mrStreamId: shouldAvoidStreamEnd() ? undefined : mrStreamId,
    },
    activeStreamIds,
    nowMs,
  );

  if (state === 'upcoming') {
    return sessionId ? { type: 'session-guide', sessionId } : { type: 'none' };
  }

  if (state === 'live' && dataset.watchDestination === 'homepage') {
    return resolveHomepageAction(dataset, nowMs);
  }

  if (state === 'live' && dataset.watchDestination === 'broadcast') {
    const path = getBroadcastPath() || maxDefault('broadcastPath', MAX_EVENT_PAGES.broadcast);
    const url = safeUrl(buildWatchUrl(path, undefined, nowMs));
    return url ? { type: 'navigate', url } : { type: 'none' };
  }

  const url = safeUrl(getWatchDestination({
    sessionPageUrl: sessionUrl,
    isLivestreamed: dataset.isLivestreamed === 'true',
    isOnline: dataset.isOnline === 'true',
  }, state, nowMs));
  return url ? { type: 'navigate', url } : { type: 'none' };
}

async function runAction(action) {
  if (action.type === 'session-guide') {
    openSessionGuideDetail(action.sessionId);
  } else if (action.type === 'scroll') {
    const { scrollToHashedElement } = await import(`${LIBS}/utils/utils.js`);
    scrollToHashedElement(`#${action.anchorId}`);
  } else if (action.type === 'navigate') {
    window.location.assign(action.url);
  }
}

export default function attachSessionRouting(el) {
  if (!el.dataset.sessionId) return;

  if (el.dataset.mrStreamId && !shouldAvoidStreamEnd()) startMobileRiderPolling();

  el.setAttribute('role', 'link');
  el.tabIndex = 0;
  el.style.cursor = 'pointer';

  const activate = () => runAction(resolveCardAction(el.dataset));

  el.addEventListener('click', (e) => {
    e.preventDefault();
    activate();
  });

  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.target.closest('a')) {
      e.preventDefault();
      activate();
    }
  });
}
