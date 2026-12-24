import { logError } from '../../utils/lana-log.js';

const detachWatchers = new Set();
let detachObserver = null;

export function onElementDetached(element, teardown) {
  const watcher = { element, teardown };
  detachWatchers.add(watcher);

  if (!detachObserver) {
    detachObserver = new MutationObserver(() => {
      detachWatchers.forEach((w) => {
        if (w.element.isConnected) return;
        detachWatchers.delete(w);
        try {
          w.teardown();
        } catch (error) {
          logError('element-detached', 'teardown failed', error);
        }
      });
      if (detachWatchers.size === 0) {
        detachObserver.disconnect();
        detachObserver = null;
      }
    });
    detachObserver.observe(document.body, { childList: true, subtree: true });
  }
  return watcher;
}
