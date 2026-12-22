import { getMetadata, getEventConfig, LIBS, getCurrentTabId } from '../../utils/utils.js';
import { applyAreaTheme } from '../../utils/decorate.js';
import { logError, logWarning } from '../../utils/lana-log.js';
import { getServerTimeParam } from '../../utils/server-time-param.js';

/** @param {HTMLElement} host */
function ensureReparentSet(host) {
  if (!host._chronoBoxReparentedRoots) {
    host._chronoBoxReparentedRoots = new Set();
  }
  return host._chronoBoxReparentedRoots;
}

/** Record element nodes removed from the chrono-box subtree (e.g. Milo hoisting a section to `main`). */
function ingestReparentedRemovedNodes(host, records) {
  const roots = ensureReparentSet(host);
  records.forEach((record) => {
    record.removedNodes.forEach((node) => {
      if (node.nodeType === Node.ELEMENT_NODE) roots.add(node);
    });
  });
}

/**
 * Optional fragment teardown when content leaves this `.chrono-box` (teleport hooks, Milo misses).
 * @param {HTMLElement} chronoBoxEl
 * @param {() => void} teardown
 */
export function registerChronoBoxOutboundCleanup(chronoBoxEl, teardown) {
  if (!chronoBoxEl || typeof teardown !== 'function') return;
  if (!Array.isArray(chronoBoxEl._chronoBoxOutboundCleanup)) {
    chronoBoxEl._chronoBoxOutboundCleanup = [];
  }
  chronoBoxEl._chronoBoxOutboundCleanup.push(teardown);
}

/**
 * Observe reparents before `loadFragment` so Milo (sticky-section, tabs, etc.) can be cleaned on swap.
 * @param {HTMLElement} chronoBoxEl
 */
export function ensureChronoBoxReparentObserver(chronoBoxEl) {
  if (!chronoBoxEl) return;
  ensureReparentSet(chronoBoxEl);
  if (!chronoBoxEl._chronoBoxReparentObserver) {
    chronoBoxEl._chronoBoxReparentObserver = new MutationObserver((records) => {
      ingestReparentedRemovedNodes(chronoBoxEl, records);
    });
  }
  chronoBoxEl._chronoBoxReparentObserver.observe(chronoBoxEl, {
    childList: true,
    subtree: true,
  });
}

function disconnectReparentObserverAndRemoveOrphans(chronoBoxEl) {
  if (!chronoBoxEl) return;
  const obs = chronoBoxEl._chronoBoxReparentObserver;
  if (obs) {
    ingestReparentedRemovedNodes(chronoBoxEl, obs.takeRecords());
    obs.disconnect();
  }
  const roots = chronoBoxEl._chronoBoxReparentedRoots;
  if (!(roots instanceof Set)) return;
  roots.forEach((node) => {
    try {
      // Only detach nodes Milo moved outside the host; innerHTML handles the rest on swap.
      if (node?.isConnected && !chronoBoxEl.contains(node)) node.remove();
    } catch (error) {
      logError('chrono-box,reparent-cleanup', 'reparent cleanup failed', error);
    }
  });
  roots.clear();
}

/**
 * Before the next fragment: `before-swap` event, registered cleanups, reparent orphans, teleport markers.
 * @param {HTMLElement} chronoBoxEl
 */
export function cleanupChronoBoxOutboundNodes(chronoBoxEl) {
  if (!chronoBoxEl) return;

  const instanceId = chronoBoxEl.dataset?.chronoBoxInstance;

  try {
    if (instanceId) {
      chronoBoxEl.dispatchEvent(new CustomEvent('chrono-box:before-swap', {
        bubbles: true,
        detail: { root: chronoBoxEl, instanceId },
      }));
    }
  } catch (error) {
    logError('chrono-box,before-swap', 'before-swap event dispatch failed', error);
  }

  const fns = chronoBoxEl._chronoBoxOutboundCleanup;
  if (Array.isArray(fns)) {
    fns.forEach((fn) => {
      try {
        fn();
      } catch (error) {
        logError('chrono-box,outbound-cleanup', 'outbound cleanup callback failed', error);
      }
    });
    chronoBoxEl._chronoBoxOutboundCleanup = [];
  }

  disconnectReparentObserverAndRemoveOrphans(chronoBoxEl);

  if (instanceId) {
    document.querySelectorAll(`[data-chrono-box-teleport="${instanceId}"]`).forEach((node) => {
      node.remove();
    });
  }
}

function buildScheduleDoubleLinkedList(entries) {
  if (!entries.length) return null;

  const head = { ...entries[0], next: null, prev: null };
  let current = head;

  for (let i = 1; i < entries.length; i += 1) {
    current.next = { ...entries[i], next: null, prev: current };
    current = current.next;
  }

  return head;
}

function getSchedule(scheduleId) {
  const scheduleJSONString = getMetadata('schedules');
  let thisSchedule;

  try {
    thisSchedule = JSON.parse(scheduleJSONString)[scheduleId];
  } catch (error) {
    logError('chrono-box,schedule-parse', 'error parsing schedule', error);
  }

  if (!thisSchedule) {
    logWarning('chrono-box,schedule-lookup', 'schedule not found', scheduleId);
    return null;
  }

  return thisSchedule;
}

async function initPlugins(schedule) {
  const PLUGINS_MAP = {
    mobileRider: 'mobile-rider',
    metadata: 'metadata',
  };
  const hasPlugin = (plugin) => schedule.some((item) => item[plugin]);
  const pluginsNeeded = Object.keys(PLUGINS_MAP).filter(hasPlugin);

  const plugins = await Promise.all(pluginsNeeded.map((plugin) => {
    const pluginDir = PLUGINS_MAP[plugin];
    const pluginUrl = new URL(`../../features/timing-framework/plugins/${pluginDir}/plugin.js`, import.meta.url);
    return import(pluginUrl.href);
  }));

  // Before plugin init: the plugin stores stamp this same ID on their messages.
  const tabId = getCurrentTabId();

  const pluginsModules = new Map();
  await Promise.all(plugins.map(async (plugin, index) => {
    const pluginName = pluginsNeeded[index];
    pluginsModules.set(pluginName, await plugin.default(schedule));
  }));

  return { plugins: pluginsModules, tabId };
}

async function createBlobWorker(workerUrl) {
  const response = await fetch(workerUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch worker: ${response.status} ${response.statusText}`);
  }

  const workerCode = await response.text();
  const blob = new Blob([workerCode], { type: 'application/javascript' });
  return URL.createObjectURL(blob);
}

async function createWorker(workerUrl) {
  let worker;
  let blobUrl = null;

  try {
    worker = new Worker(workerUrl, { type: 'module' });
    return { worker, blobUrl };
  } catch (error) {
    // cross-origin: fall through to blob worker
  }

  try {
    blobUrl = await createBlobWorker(workerUrl);
    worker = new Worker(blobUrl);
    return { worker, blobUrl };
  } catch (error) {
    logError('chrono-box,worker-create', 'failed to create worker', error);
    throw new Error(`Failed to create worker: ${error.message}`);
  }
}

function describeWorkerError(event, context) {
  const details = {
    message: event?.message || 'unknown',
    file: event?.filename,
    line: event?.lineno,
    column: event?.colno,
    workerType: context.workerType,
    scheduleId: context.scheduleId,
    scheduleTitle: context.scheduleTitle,
    stack: event?.error?.stack,
  };
  return Object.entries(details)
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}=${value}`)
    .join(', ');
}

/**
 * Logs worker `error` and `messageerror` events with enough detail to trace them.
 * @param {Worker} worker
 * @param {{ workerType?: 'module' | 'blob', scheduleId?: string, scheduleTitle?: string }} context
 */
export function listenForWorkerErrors(worker, context = {}) {
  worker.addEventListener('error', (event) => {
    logError('chrono-box,worker-error', 'worker error', describeWorkerError(event, context));
  });
  worker.addEventListener('messageerror', (event) => {
    logError('chrono-box,worker-error', 'worker messageerror', describeWorkerError(event, context));
  });
}

async function setScheduleToScheduleWorker(schedule, plugins, tabId, logContext = {}) {
  const scheduleLinkedList = buildScheduleDoubleLinkedList(schedule);

  const currentScriptUrl = new URL(import.meta.url);
  const workerUrl = new URL('../../features/timing-framework/worker-traditional.js', currentScriptUrl).href;

  const { worker, blobUrl } = await createWorker(workerUrl);

  const params = new URLSearchParams(document.location.search);
  const testTiming = params.get('timing');
  const serverTime = getServerTimeParam(params);
  const avoidStreamEndFlag = params.get('avoidStreamEndFlag');

  const testing = (testTiming || serverTime || avoidStreamEndFlag) ? {
    toggleTime: testTiming,
    serverTime,
    avoidStreamEndFlag,
  } : null;

  const pluginStates = Object.fromEntries(
    Array.from(plugins.entries())
      .map(([n, p]) => [n, { type: n, data: p.getAll ? p.getAll() : p }]),
  );

  const messageData = {
    schedule: scheduleLinkedList,
    plugins: pluginStates,
    testing,
    tabId,
  };

  try {
    worker.postMessage(messageData);
  } catch (error) {
    logError('chrono-box,worker-message', 'error posting message to worker', error);
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
    }
    throw error;
  }

  if (blobUrl) {
    worker._blobUrl = blobUrl;
  }

  listenForWorkerErrors(worker, { ...logContext, workerType: blobUrl ? 'blob' : 'module' });

  return worker;
}

function requestAnimationFramePromise() {
  return new Promise((r) => {
    requestAnimationFrame(r);
  });
}

function findAnchorWithModalHash(hash) {
  return Array.from(document.querySelectorAll('a[data-modal-hash]')).find(
    (a) => a.getAttribute('data-modal-hash') === hash,
  );
}

function modalDialogForHashIsOpen(hash) {
  if (!hash || hash.length < 2) return false;
  let modalId;
  try {
    modalId = decodeURIComponent(hash.slice(1));
  } catch {
    modalId = hash.slice(1);
  }
  const existing = document.getElementById(modalId);
  return Boolean(existing?.classList.contains('dialog-modal'));
}

/**
 * Collapse duplicate `modal:open` in the same burst (Milo nested loadArea + chrono-box + extra worker ticks).
 * Keep the window short so closing the modal and a quick fragment retry can still reopen within a few hundred ms.
 */
let chronoBoxLastModalOpenDispatch = { hash: '', at: 0 };
const CHRONO_BOX_MODAL_OPEN_DEDUPE_MS = 350;

function dispatchModalOpenOnceForHash(hash) {
  if (!hash) return;
  if (modalDialogForHashIsOpen(hash)) return;

  const now = Date.now();
  const { hash: prev, at } = chronoBoxLastModalOpenDispatch;
  if (hash === prev && now - at < CHRONO_BOX_MODAL_OPEN_DEDUPE_MS) return;

  chronoBoxLastModalOpenDispatch = { hash, at: now };
  window.dispatchEvent(new CustomEvent('modal:open', { bubbles: true, detail: { hash } }));
}

export function revalidatePageTheme() {
  applyAreaTheme();
}

/**
 * Re-run Milo modal opening for the current URL hash after scheduled fragment content is in the DOM.
 * Milo listens on `window` for `modal:open` (see utils initModalEventListener). Optional rAF deferral
 * and bounded polling give RSVP / async blocks time to expose `a[data-modal-hash]`.
 * Only a fallback: skipped when Milo already decorated the link as `a.modal`.
 */
export async function openModalFromPageHashAfterFragment() {
  const hash = window.location.hash;
  if (!hash) return;

  await requestAnimationFramePromise();
  await requestAnimationFramePromise();

  const maxAttempts = 12;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const anchor = findAnchorWithModalHash(hash);
    if (anchor) {
      // Milo's modal block init already opens hash-matching `a.modal` links during the
      // fragment's loadArea; dispatching too would race it and stack a second dialog.
      if (!anchor.classList.contains('modal')) dispatchModalOpenOnceForHash(hash);
      return;
    }
    await requestAnimationFramePromise();
  }
  dispatchModalOpenOnceForHash(hash);
}

/**
 * Returns a function that swaps the box's content for one schedule message. Only the most recent
 * message's load may render, show the error state or log: a load superseded by a newer message
 * leaves the box alone, so its late failure can't wipe the newer content. Any settled load still
 * calls onSettled, so init resolves no later than it did before.
 * @param {HTMLElement} el
 * @param {{ loadFragment: Function, createTag: Function, getPrefix: () => string,
 *   onSettled: () => void }} deps
 */
export function createScheduleRenderer(el, {
  loadFragment, createTag, getPrefix, onSettled,
}) {
  let latestMessageId = 0;

  return (rawPath) => {
    latestMessageId += 1;
    const messageId = latestMessageId;
    const isCurrent = () => messageId === latestMessageId;
    const fragmentPath = typeof rawPath === 'string' ? rawPath.trim() : '';

    // min-height (not height) so new content can grow before Milo scrolls to the hash in loadArea.
    el.style.minHeight = `${el.clientHeight}px`;

    cleanupChronoBoxOutboundNodes(el);

    el.innerHTML = '';
    el.classList.remove('error');

    // href="" resolves to the current page; loadFragment would fetch and inject the full
    // document (including nested chrono-box blocks), causing unbounded recursion.
    if (!fragmentPath) {
      el.removeAttribute('style');
      revalidatePageTheme();
      onSettled();
      return;
    }

    const a = createTag('a', { href: `${fragmentPath.startsWith('/') ? getPrefix() : ''}${fragmentPath}` }, '', { parent: el });

    ensureChronoBoxReparentObserver(el);

    loadFragment(a)
      .then(async () => {
        if (!isCurrent()) {
          onSettled();
          return;
        }
        el.removeAttribute('style');
        revalidatePageTheme();
        try {
          await openModalFromPageHashAfterFragment();
        } catch (error) {
          logError('chrono-box,modal-hash', 'error opening modal from hash', error);
        }
        onSettled();
      })
      .catch((error) => {
        if (!isCurrent()) {
          onSettled();
          return;
        }
        logError('chrono-box,fragment-load', `error loading fragment ${fragmentPath}`, error);
        el.removeAttribute('style');
        el.innerHTML = '<div class="error-message">Unable to load content. Please refresh the page.</div>';
        el.classList.add('error');
        revalidatePageTheme();
        onSettled();
      });
  };
}

export default async function init(el) {
  const eventConfig = getEventConfig();
  const miloLibs = eventConfig?.miloConfig?.miloLibs ? eventConfig.miloConfig.miloLibs : LIBS;

  const [{ default: loadFragment }, { createTag, getLocale, getConfig }] = await Promise.all([
    import(`${miloLibs}/blocks/fragment/fragment.js`),
    import(`${miloLibs}/utils/utils.js`),
  ]);

  const rows = el.querySelectorAll(':scope > div');
  let scheduleId = null;
  let staticSchedule = null;

  rows.forEach((row) => {
    const cols = Array.from(row.children);
    if (cols.length >= 2) {
      const key = cols[0].textContent.trim().toLowerCase();
      const value = cols[1].textContent.trim();

      if (key === 'schedule-id') {
        scheduleId = value;
      } else if (key === 'schedule') {
        try {
          staticSchedule = JSON.parse(value);
        } catch (error) {
          logError('chrono-box,static-schedule-parse', 'error parsing static schedule', error);
        }
      }
    }
  });

  const scheduleById = scheduleId ? getSchedule(scheduleId) : null;
  const thisSchedule = staticSchedule || scheduleById;

  if (!thisSchedule) {
    el.remove();
    return Promise.resolve();
  }

  el.setAttribute('data-tf-schedule-json', JSON.stringify(thisSchedule));
  el.dataset.chronoBoxInstance = crypto.randomUUID();
  el.innerHTML = '';

  // Modal hash: clear URL hash so Milo sees a real hashchange when the link target already matches.
  el.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-modal-hash]');
    if (!link) return;

    const targetHash = link.dataset.modalHash;
    if (!targetHash || window.location.hash !== targetHash) return;

    const modalId = targetHash.slice(1);
    const existingModal = document.getElementById(modalId);
    if (existingModal?.classList.contains('dialog-modal')) return;

    e.preventDefault();
    const { pathname, search } = window.location;
    window.history.replaceState(null, '', `${pathname}${search}`);
    window.location.hash = targetHash;
  });

  const pluginsOutputs = await initPlugins(thisSchedule);
  let worker;

  try {
    worker = await setScheduleToScheduleWorker(
      thisSchedule,
      pluginsOutputs.plugins,
      pluginsOutputs.tabId,
      { scheduleId: el.dataset.scheduleId || scheduleId, scheduleTitle: el.dataset.scheduleTitle },
    );
  } catch (error) {
    logError('chrono-box,worker-init', 'error creating worker', error);
    el.innerHTML = '<div class="error-message">Unable to initialize timing system. Please refresh the page.</div>';
    el.classList.add('error');
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      if (worker._blobUrl) {
        URL.revokeObjectURL(worker._blobUrl);
        worker._blobUrl = null;
      }
      resolve();
    }, 3000);

    const renderScheduleItem = createScheduleRenderer(el, {
      loadFragment,
      createTag,
      getPrefix: () => getLocale(getConfig().locales).prefix,
      onSettled: resolve,
    });

    worker.onmessage = (event) => {
      clearTimeout(timeout);
      if (worker._blobUrl) {
        URL.revokeObjectURL(worker._blobUrl);
        worker._blobUrl = null;
      }
      renderScheduleItem(event.data?.pathToFragment);
    };
  });
}
