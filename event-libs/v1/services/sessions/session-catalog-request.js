import { constructRequestOptions } from '../../utils/esp-controller.js';
import { getEventServiceEnv } from '../../utils/utils.js';
import { ENV_MAP, sessionCatalogHost } from '../../utils/constances.js';
import { logDebug } from '../../utils/lana-log.js';

// The CDN needs no headers, and without them the browser skips the CORS preflight. Environments with
// no CDN use the origin, which requires the API key.
// `no-cache` checks for a newer catalog on every page load; an unchanged one isn't downloaded again.
// The response has no caching rule, so browsers could otherwise reuse an old one for a day or more.
export async function getSessionCatalogRequestOptions() {
  const { name } = getEventServiceEnv();
  const hasCdn = sessionCatalogHost(name) !== ENV_MAP[name].serviceApiEndpoints.esp;
  const options = hasCdn ? { method: 'GET' } : await constructRequestOptions('GET', null, false, true);
  return { ...options, cache: 'no-cache' };
}

// Our own copy of the last catalog, for when the service is down. The browser's copy isn't enough: it
// drops it when a request times out or the service answers with an error.
const SAVED_CATALOGS = 'event-libs-session-catalog';
export const SAVED_CATALOG_TIMEOUT_MS = 3000;

async function saveCatalog(url, response) {
  const modified = response.headers.get('last-modified');
  const cache = await caches.open(SAVED_CATALOGS);
  const saved = await cache.match(url, { ignoreVary: true });
  if (!modified || saved?.headers.get('last-modified') !== modified) await cache.put(url, response);
}

// Returns the sessions that `toSessions` finds in the response, and saves a copy only if there are any:
// a broken answer must not replace a good copy. Storage can be full, blocked or missing; the page works
// without a saved copy.
export async function readCatalog(url, response, toSessions) {
  const notSaved = (error) => logDebug('sessions-api', 'could not save the session catalog', error);
  let copy;
  try {
    copy = response.clone();
  } catch (error) {
    notSaved(error);
  }
  const sessions = toSessions(await response.json());
  if (copy && sessions.length) saveCatalog(url, copy).catch(notSaved);
  return sessions;
}

export async function readSavedCatalog(url) {
  const read = async () => {
    const cache = await caches.open(SAVED_CATALOGS);
    return (await cache.match(url, { ignoreVary: true }))?.json();
  };
  const giveUp = new Promise((resolve) => { setTimeout(resolve, SAVED_CATALOG_TIMEOUT_MS); });
  try {
    return await Promise.race([read(), giveUp]) ?? null;
  } catch (error) {
    logDebug('sessions-api', 'could not read the saved session catalog', error);
    return null;
  }
}
