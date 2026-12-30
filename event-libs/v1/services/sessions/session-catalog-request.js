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

// Call it before reading the response's body. Storage can be full, blocked or missing; the page works
// without a saved copy.
export async function saveCatalog(url, response) {
  try {
    const copy = response.clone();
    const modified = copy.headers.get('last-modified');
    const cache = await caches.open(SAVED_CATALOGS);
    const saved = await cache.match(url, { ignoreVary: true });
    if (!modified || saved?.headers.get('last-modified') !== modified) await cache.put(url, copy);
  } catch (error) {
    logDebug('sessions-api', 'could not save the session catalog', error);
  }
}

export async function readSavedCatalog(url) {
  try {
    const cache = await caches.open(SAVED_CATALOGS);
    return await (await cache.match(url, { ignoreVary: true }))?.json() ?? null;
  } catch (error) {
    logDebug('sessions-api', 'could not read the saved session catalog', error);
    return null;
  }
}
