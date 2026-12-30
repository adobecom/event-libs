import {
  SUSI_OPTIONS, CONDITIONAL_REG, ENV_MAP, CAMPAIGN_ID_PATTERN, RSVP_TOKEN_PATTERN, NON_PROD_EXACT_HOSTS,
} from './constances.js';
import BlockMediator from '../deps/block-mediator.min.js';
import { logError } from './lana-log.js';

const ICONS_BASE_URL = new URL('../icons/', import.meta.url).href;

export function isNonProdHost(hostname = window.location.hostname) {
  return hostname.includes('.hlx.') || hostname.includes('.aem.') || hostname.includes('local')
    || NON_PROD_EXACT_HOSTS.includes(hostname);
}

export const LIBS = (() => {
  const { search } = window.location;
  if (!isNonProdHost()) return '/libs';
  const branch = new URLSearchParams(search).get('milolibs') || 'main';
  if (!/^[a-zA-Z0-9_-]+$/.test(branch)) throw new Error('Invalid branch name.');
  if (branch === 'local') return 'http://localhost:6456/libs';
  return branch.includes('--') ? `https://${branch}.aem.live/libs` : `https://${branch}--milo--adobecom.aem.live/libs`;
})();

export const [setEventConfig, updateEventConfig, getEventConfig] = (() => {
  let config = {};
  return [
    (ec, mc = {}) => {
      config = { ...ec};
      if (getEventServiceEnv()?.name) {
        config.eventServiceEnv = getEventServiceEnv();
      }
      if (mc) {
        config.miloConfig = mc;
      }
      const cmsType = ec.cmsType || 'DA';
      if (cmsType === 'SP') {
        const metadataLocation = '/events/default/';
        config.metadataLocation = metadataLocation;
      }

      const origin = mc.origin || window.location.origin;
      const pathname = mc.pathname || window.location.pathname;

      config.codeRoot = mc.codeRoot ? mc.codeRoot : origin;
      config.pathname = pathname;

      return config;
    },
    (ec, mc = {}) => {
      config = { ...ec };
      if (mc) {
        config.miloConfig = mc;
      }
      return config;
    },
    () => config,
  ];
})();

// Runtime env override (e.g. tier-1-event-configurator's env picker).
// Opt-in — defaults to null, so other getEventServiceEnv() callers are
// unaffected. Checked first, ahead of the query-param/meta-tag/prod chain.
let eventServiceEnvOverride = null;

export function setEventServiceEnvOverride(envName) {
  eventServiceEnvOverride = envName && ENV_MAP[envName] ? envName : null;
}

export function getEventServiceEnvOverride() {
  return eventServiceEnvOverride;
}

export function getEventServiceEnv() {
  if (eventServiceEnvOverride && ENV_MAP[eventServiceEnvOverride]) return ENV_MAP[eventServiceEnvOverride];

  const { search } = window.location;
  const usp = new URLSearchParams(search);
  const espEnv = usp.get('espenv') || usp.get('eccEnv');

  if (espEnv && ENV_MAP[espEnv]) return ENV_MAP[espEnv];

  const metadataEnv = getMetadata('event-service-env');
  if (metadataEnv && ENV_MAP[metadataEnv]) return ENV_MAP[metadataEnv];

  return ENV_MAP.prod;
}

/**
 * Resolves the appropriate image source URL based on CMS type configuration.
 * For SharePoint CMS, it will prefer sharepointUrl and handle URL parsing.
 * For other CMS types (e.g., DA), it will use imageUrl.
 * 
 * @param {Object} photo - Photo object containing image URLs
 * @param {string} photo.sharepointUrl - SharePoint URL for the image
 * @param {string} photo.imageUrl - Standard image URL
 * @returns {string} The resolved image URL based on CMS type
 */
export function getImageSource(photo) {
  if (!photo) return '';

  const { sharepointUrl, imageUrl } = photo;
  const eventConfig = getEventConfig();

  if (eventConfig.cmsType === 'SP') {
    // For SharePoint CMS, prefer sharepointUrl
    if (sharepointUrl?.startsWith('https://')) {
      try {
        const spUrlObj = new URL(sharepointUrl);
        return spUrlObj.pathname;
      } catch (e) {
        logError('utils,sharepoint-url', 'Error while parsing SharePoint URL', e);
        // Fallback to imageUrl if sharepointUrl is invalid
        return imageUrl;
      }
    }
    return sharepointUrl || imageUrl;
  }

  // For other CMS types (DA, etc.), use imageUrl
  return imageUrl;
}

// A string is parsed as HTML. Pass text from session data or metadata in an array ([text]) instead,
// which adds it as plain text.
export function createTag(tag, attributes, html, options = {}) {
  const el = document.createElement(tag);
  if (html) {
    if (html instanceof HTMLElement
      || html instanceof SVGElement
      || html instanceof DocumentFragment) {
      el.append(html);
    } else if (Array.isArray(html)) {
      el.append(...html);
    } else {
      el.insertAdjacentHTML('beforeend', html);
    }
  }
  if (attributes) {
    Object.entries(attributes).forEach(([key, val]) => {
      el.setAttribute(key, val);
    });
  }
  options.parent?.append(el);
  return el;
}

export function yieldToMain() {
  return new Promise((r) => {
    setTimeout(r, 0);
  });
}

export function b64ToUtf8(str) {
  return decodeURIComponent(escape(window.atob(str)));
}

export function parseEncodedConfig(encodedConfig) {
  try {
    return JSON.parse(b64ToUtf8(decodeURIComponent(encodedConfig)));
  } catch (e) {
    console.log(e);
  }
  return null;
}

export function getMetadata(name, doc = document) {
  const attr = name && name.includes('og:') ? 'property' : 'name';
  const meta = doc.head.querySelector(`meta[${attr}="${name}"]`);
  return meta && meta.content;
}

// Session copy reaches us with mixed line-break forms (CRLF, real or literal "\n"/"\t"). Unify
// them to "\n" so `white-space: pre-line` renders the breaks; tabs become spaces.
export function normalizeMultilineText(text) {
  if (!text) return '';
  return String(text)
    .replace(/\r\n?/g, '\n')
    .replace(/\\r\\n|\\n|\\r/g, '\n')
    .replace(/\\t|\t/g, ' ')
    .replace(/[ ]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const HTML_TAG = /<\/?[a-z][^>]*>/i;

export function hasHtmlMarkup(text) {
  return HTML_TAG.test(String(text ?? ''));
}

const PLAIN_TEXT_BLOCKS = 'p, div, li, ul, ol, dt, dd, blockquote, pre, tr, h1, h2, h3, h4, h5, h6';

// Flattens authored HTML to readable plain text (paragraph/list/`<br>` breaks kept as "\n") for
// places that can't render markup: one-line previews, search, and calendar files. DOMParser
// documents are inert, so this never runs scripts or loads images.
export function htmlToPlainText(html) {
  if (!html) return '';
  if (!hasHtmlMarkup(html)) return normalizeMultilineText(html);
  const { body } = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  body.querySelectorAll('script, style, template').forEach((el) => el.remove());
  // Source whitespace between tags isn't a line break; only the markup decides where breaks go.
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    node.data = node.data.replace(/\s+/g, ' ');
  }
  body.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  body.querySelectorAll('li').forEach((li) => li.prepend('- '));
  body.querySelectorAll(PLAIN_TEXT_BLOCKS).forEach((el) => el.append('\n'));
  const text = body.textContent
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n');
  return normalizeMultilineText(text);
}

export function setMetadata(name, value, doc = document) {
  const attr = name && name.includes('og:') ? 'property' : 'name';
  const meta = doc.head.querySelector(`meta[${attr}="${name}"]`);

  if (name === 'title') document.title = value;

  if (meta && meta.content !== value) {
    meta.content = value;
  } else {
    const newMeta = doc.createElement('meta');
    newMeta.setAttribute(attr, name);
    newMeta.content = value;
    doc.head.appendChild(newMeta);
  }
}

export function handlize(str) {
  return str.toLowerCase().trim().replaceAll(' ', '-');
}

export function flattenObject(obj, parentKey = '', result = {}) {
  Object.keys(obj).forEach((key) => {
    const value = obj[key];
    const newKey = parentKey ? `${parentKey}.${key}` : key;

    if (key === 'arbitrary' && Array.isArray(value)) {
      value.forEach((item) => {
        const itemKey = `${newKey}.${item.key}`;
        result[itemKey] = item.value;
      });
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      flattenObject(value, newKey, result);
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => {
        if (typeof item === 'object' && !Array.isArray(item) && key !== 'arbitrary') {
          flattenObject(item, `${newKey}[${index}]`, result);
        } else {
          result[`${newKey}[${index}]`] = item;
        }
      });
    } else {
      result[newKey] = value;
    }
  });

  return result;
}

export function createOptimizedPicture(
  src,
  alt = '',
  relative = true,
  eager = false,
  breakpoints = [{ media: '(min-width: 400px)', width: '2000' }, { width: '750' }],
) {
  let url;

  try {
    if (relative) {
      url = new URL(src);
    } else {
      url = new URL(src, window.location.href);
    }
  } catch (e) {
    logError('utils,optimized-picture', `Invalid URL in createOptimizedPicture: ${src}`, e);
    // Return a basic img element as fallback
    const img = document.createElement('img');
    img.setAttribute('src', src);
    img.setAttribute('alt', alt);
    return img;
  }

  const picture = document.createElement('picture');
  const { pathname, href } = url;
  const ext = pathname.substring(pathname.lastIndexOf('.') + 1);

  // webp
  breakpoints.forEach((br) => {
    const source = document.createElement('source');
    if (br.media) source.setAttribute('media', br.media);
    source.setAttribute('type', 'image/webp');
    source.setAttribute('srcset', `${relative ? pathname : href}?width=${br.width}&format=webply&optimize=medium`);
    picture.appendChild(source);
  });

  // fallback
  breakpoints.forEach((br, i) => {
    if (i < breakpoints.length - 1) {
      const source = document.createElement('source');
      if (br.media) source.setAttribute('media', br.media);
      source.setAttribute('srcset', `${relative ? pathname : href}?width=${br.width}&format=${ext}&optimize=medium`);
      picture.appendChild(source);
    } else {
      const img = document.createElement('img');
      img.setAttribute('src', `${relative ? pathname : href}?width=${br.width}&format=${ext}&optimize=medium`);
      img.setAttribute('loading', eager ? 'eager' : 'lazy');
      img.setAttribute('alt', alt);
      picture.appendChild(img);
    }
  });

  return picture;
}

export function getIcon(tag) {
  const img = document.createElement('img');
  img.className = `icon icon-${tag}`;
  img.src = `${ICONS_BASE_URL}${tag}.svg`;
  img.alt = tag;

  return img;
}

function toClassName(name) {
  return name && typeof name === 'string'
    ? name.toLowerCase().replace(/[^0-9a-z]/gi, '-')
    : '';
}

export function getFallbackLocale(locales, pathname = window.location.pathname) {
  if (!locales) {
    return { ietf: 'en-US', tk: 'hah7vzn.css', prefix: '' };
  }
  const split = pathname.split('/');
  const localeString = split[1];
  let locale = locales[localeString] || locales[''];
  const isUS = locale.ietf === 'en-US';
  locale.prefix = isUS ? '' : `/${localeString}`;
  locale.region = isUS ? 'us' : localeString.split('_')[0];
  return locale;
}

export function getSusiOptions(clientMiloConfig) {
  const { href, hash } = window.location;
  const susiOptions = {};

  if (hash.includes('#rsvp-form')) {
    susiOptions.redirect_uri = href;
  }

  const miloConfig = clientMiloConfig || getEventConfig()?.miloConfig;

  if (miloConfig?.env?.name) {
    const { env } = miloConfig;
    Object.keys(SUSI_OPTIONS).forEach((key) => {
      susiOptions[key] = SUSI_OPTIONS[key][env.name];
    });
  }

  return susiOptions;
}

const { fetchCampaignMap, resetCampaignMapCache } = (() => {
  let cache = null;
  let pending = null;
  return {
    resetCampaignMapCache: () => { cache = null; pending = null; },
    fetchCampaignMap: async () => {
      if (cache) return cache;
      if (pending) return pending;
      pending = (async () => {
        try {
          const { origin } = new URL(import.meta.url);
          const resp = await fetch(`${origin}/event-libs/assets/configs/campaign-map.json`);
          if (!resp.ok) throw new Error(`Failed to fetch campaign map: ${resp.status}`);
          cache = (await resp.json()).data;
          pending = null;
          return cache;
        } catch (e) {
          logError('utils,campaign-map', 'Error fetching campaign map', e);
          pending = null;
          return null;
        }
      })();
      return pending;
    },
  };
})();

export { resetCampaignMapCache };

const { waitForAdobeIMS, resetAdobeIMSWatcher } = (() => {
  const POLL_INTERVAL_MS = 100;
  const POLL_MAX_ATTEMPTS = 100;

  let installed = false;
  const pendingResolvers = new Set();

  const isAdobeIMSReady = () => !!(window.adobeIMS && typeof window.adobeIMS.getAccessToken === 'function');

  const notifyReady = () => {
    pendingResolvers.forEach((settle) => settle());
    pendingResolvers.clear();
  };

  const ensureWatcher = () => {
    if (installed) return;
    installed = true;

    try {
      let adobeIMSValue = window.adobeIMS;
      Object.defineProperty(window, 'adobeIMS', {
        configurable: true,
        get() { return adobeIMSValue; },
        set(value) {
          adobeIMSValue = value;
          if (isAdobeIMSReady()) notifyReady();
        },
      });
    } catch (e) {
      let attempts = 0;
      const poll = setInterval(() => {
        if (isAdobeIMSReady()) {
          clearInterval(poll);
          notifyReady();
        } else if (attempts >= POLL_MAX_ATTEMPTS) {
          clearInterval(poll);
        }
        attempts += 1;
      }, POLL_INTERVAL_MS);
    }
  };

  return {
    waitForAdobeIMS: (timeoutMs = POLL_MAX_ATTEMPTS * POLL_INTERVAL_MS) => {
      if (isAdobeIMSReady()) return Promise.resolve();

      ensureWatcher();

      return new Promise((resolve) => {
        let settled = false;
        let timeoutId;
        const settle = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutId);
          pendingResolvers.delete(settle);
          resolve();
        };

        pendingResolvers.add(settle);
        timeoutId = setTimeout(settle, timeoutMs);
      });
    },
    resetAdobeIMSWatcher: () => {
      installed = false;
      notifyReady();
    },
  };
})();

export { waitForAdobeIMS, resetAdobeIMSWatcher };

export function waitForImsInstance(timeout = 15000) {
  return new Promise((resolve, reject) => {
    let timer;
    const onReady = (e) => {
      window.removeEventListener('onImsLibInstance', onReady);
      clearTimeout(timer);
      if (e?.detail?.instance) resolve(e.detail.instance); else reject();
    };
    timer = setTimeout(() => {
      window.removeEventListener('onImsLibInstance', onReady);
      reject();
    }, timeout);
    window.addEventListener('onImsLibInstance', onReady);
    window.dispatchEvent(new CustomEvent('getImsLibInstance'));
  });
}

/**
 * Returns the campaign ID from the current URL search params if present and valid.
 * @param {URLSearchParams} [searchParams] - Optional search params (defaults to window.location.search).
 * @returns {string|null} Valid campaign ID or null.
 */
export function getValidCampaignIdFromUrl(searchParams) {
  const search = searchParams != null ? searchParams.toString() : window.location.search;
  const campaignId = new URLSearchParams(search).get('campaign');
  return campaignId && CAMPAIGN_ID_PATTERN.test(campaignId) ? campaignId : null;
}

/**
 * Returns the RSVP token from the current URL search params if present and
 * well-formed. Presence of a valid token here does not mean it is still usable
 * (unused/unexpired) — that is resolved server-side via validateRsvpToken().
 * @param {URLSearchParams} [searchParams] - Optional search params (defaults to window.location.search).
 * @returns {string|null} Well-formed RSVP token or null.
 */
export function getRsvpToken(searchParams) {
  const search = searchParams != null ? searchParams.toString() : window.location.search;
  const token = new URLSearchParams(search).get('rsvpToken');
  return token && RSVP_TOKEN_PATTERN.test(token) ? token : null;
}

/**
 * Single source of truth for whether a guest/no-profile visitor must be forced
 * through Adobe ID sign-in. Shared by the RSVP button click-interceptor
 * (decorate.js) and the RSVP form (events-form.js) so the two never drift out
 * of sync. An RSVP token — valid or not — always bypasses sign-in; an invalid
 * token surfaces its own error once the form loads and never falls back to SUSI.
 * @param {Object} profile - BlockMediator 'imsProfile' value.
 * @param {boolean} allowGuestReg - Whether allow-guest-registration metadata is 'true'.
 * @returns {boolean} True if sign-in must be forced.
 */
export function shouldForceGuestSignIn(profile, allowGuestReg) {
  return Boolean(profile === null || profile?.noProfile || profile?.account_type === 'guest')
    && !allowGuestReg
    && !profile?.rsvpToken;
}

/**
 * Returns the campaign ID from the URL, applying any routing rules from
 * /event-libs/assets/configs/campaign-map.json. Use at RSVP submit time
 * where the routed ID must be sent to the API.
 * @returns {Promise<string|null>} Routed campaign ID or null.
 */
export async function resolveRoutedCampaignId(searchParams) {
  const campaignId = getValidCampaignIdFromUrl(searchParams);
  if (!campaignId) return null;

  const map = await fetchCampaignMap();
  if (Array.isArray(map)) {
    const match = map.find((r) => r.old === campaignId);
    if (match?.new && CAMPAIGN_ID_PATTERN.test(match.new)) return match.new;
  }

  return campaignId;
}

export function readBlockConfig(block) {
  return [...block.querySelectorAll(':scope>div')].reduce((config, row) => {
    if (row.children) {
      const cols = [...row.children];
      if (cols[1]) {
        const valueEl = cols[1];
        const name = toClassName(cols[0].textContent);
        if (valueEl.querySelector('a')) {
          const aArr = [...valueEl.querySelectorAll('a')];
          if (aArr.length === 1) {
            config[name] = aArr[0].href;
          } else {
            config[name] = aArr.map((a) => a.href);
          }
        } else if (valueEl.querySelector('p')) {
          const pArr = [...valueEl.querySelectorAll('p')];
          if (pArr.length === 1) {
            config[name] = pArr[0].innerHTML;
          } else {
            config[name] = pArr.map((p) => p.innerHTML);
          }
        } else config[name] = row.children[1].innerHTML;
      }
    }

    return config;
  }, {});
}

/**
 * Parses a regular metadata path without array processing.
 * @param {string} path - The metadata path to parse
 * @param {Object} extraData - Optional extra data
 * @returns {*} The parsed value
 */
function parseRegularPath(path, extraData = {}) {
  // Split the path into segments using both . and : as delimiters
  const segments = path.split(/[.:]/).filter(Boolean);
  const delimiters = path.match(/[.:]/g) || [];

  // Get the base metadata value
  let currentValue = getMetadata(segments[0]);

  // If no metadata found, try extraData
  if (!currentValue) {
    return extraData[path] || '';
  }

  // Try to parse as JSON if it looks like JSON
  try {
    if (currentValue.startsWith('{') || currentValue.startsWith('[')) {
      currentValue = JSON.parse(currentValue);
    }
  } catch (e) {
    logError('utils,metadata-path', `Error while parsing metadata for ${path}`, e);
    return extraData[path] || '';
  }

  // Process remaining segments
  for (let i = 1; i < segments.length; i += 1) {
    const delimiter = delimiters[i - 1];
    const segment = segments[i];

    if (delimiter === ':') {
      // Array indexing
      const index = parseInt(segment, 10);
      if (Array.isArray(currentValue) && index >= 0 && index < currentValue.length) {
        currentValue = currentValue[index];
      } else {
        return extraData[path] || '';
      }
    } else if (currentValue && typeof currentValue === 'object') {
      // Object property access
      currentValue = currentValue[segment];
    } else {
      return extraData[path] || '';
    }
  }

  return currentValue || extraData[path] || '';
}

const TAB_ID_KEY = 'chrono-box-tab-id';
let pageTabId = null;

function createTabId() {
  if (typeof crypto?.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Per-tab ID shared by chrono-box (sent to the worker) and the timing plugin stores
 * (stamped on BroadcastChannel messages). Never throws: if the sessionStorage key is
 * missing it re-persists this page's ID (so it still matches the worker's), and if
 * sessionStorage is unavailable the ID lives in memory for the life of the page.
 * @returns {string}
 */
export function getCurrentTabId() {
  try {
    const storedTabId = sessionStorage.getItem(TAB_ID_KEY);
    if (storedTabId) {
      pageTabId = storedTabId;
      return storedTabId;
    }
  } catch {
    // sessionStorage unavailable (privacy mode, SecurityError): fall back to memory.
  }

  if (!pageTabId) pageTabId = createTabId();
  try {
    sessionStorage.setItem(TAB_ID_KEY, pageTabId);
  } catch {
    // Keep the in-memory ID only.
  }
  return pageTabId;
}

/**
 * Parses a metadata path that may include BlockMediator store references
 * @param {string} path - The metadata path to parse
 * @param {Object} extraData - Optional extra data to fall back to if metadata is not found
 * @returns {*} The parsed value from metadata or BlockMediator store
 */
function parseMetadataPathWithBlockMediator(path, extraData = {}) {
  if (!path) return '';

  // Check for BlockMediator store references (@BM.storeName.property)
  if (path.startsWith('@BM.')) {
    const storePath = path.substring(4); // Remove '@BM.'
    const pathParts = storePath.split('.');
    const storeName = pathParts[0];

    const storeValue = BlockMediator.get(storeName);
    if (storeValue === undefined) return '';

    // Navigate through the store value using the remaining path parts
    let currentValue = storeValue;
    for (let i = 1; i < pathParts.length; i += 1) {
      if (currentValue && typeof currentValue === 'object') {
        currentValue = currentValue[pathParts[i]];
      } else {
        return '';
      }
    }

    return currentValue || '';
  }

  // Fall back to regular metadata path parsing
  return parseRegularPath(path, extraData);
}

/**
 * Evaluates a single condition (with optional equality check)
 * @param {string} condition - The condition to evaluate
 * @param {Object} extraData - Optional extra data to fall back to if metadata is not found
 * @returns {boolean} Whether the condition is true
 */
function evaluateCondition(condition, extraData = {}) {
  const trimmedCondition = condition.trim();

  // Check for inequality operator (condition!=value)
  if (trimmedCondition.includes('!=')) {
    const [conditionPath, expected] = trimmedCondition.split('!=');
    const conditionValue = trimmedCondition.startsWith('@BM.')
      ? parseMetadataPathWithBlockMediator(conditionPath.trim(), extraData)
      : parseRegularPath(conditionPath.trim(), extraData);
    let expectedValue = expected.trim();

    // Remove quotes if present
    if (expectedValue.startsWith('"') && expectedValue.endsWith('"')) {
      expectedValue = expectedValue.slice(1, -1);
    }

    // Special handling for null/undefined checks
    if (expectedValue === 'null') {
      return conditionValue !== null && conditionValue !== undefined && conditionValue !== '';
    }

    return String(conditionValue) !== String(expectedValue);
  }

  // Check if this is an equality check (condition=value)
  if (trimmedCondition.includes('=')) {
    const [conditionPath, expected] = trimmedCondition.split('=');
    const conditionValue = trimmedCondition.startsWith('@BM.')
      ? parseMetadataPathWithBlockMediator(conditionPath.trim(), extraData)
      : parseRegularPath(conditionPath.trim(), extraData);
    let expectedValue = expected.trim();

    // Remove quotes if present
    if (expectedValue.startsWith('"') && expectedValue.endsWith('"')) {
      expectedValue = expectedValue.slice(1, -1);
    }

    // Special handling for null/undefined checks
    if (expectedValue === 'null') {
      return conditionValue === null || conditionValue === undefined || conditionValue === '';
    }

    return String(conditionValue) === String(expectedValue);
  }

  // Regular truthy/falsy check
  const conditionValue = trimmedCondition.startsWith('@BM.')
    ? parseMetadataPathWithBlockMediator(trimmedCondition, extraData)
    : parseRegularPath(trimmedCondition, extraData);

  // Evaluate if condition is truthy
  return conditionValue
    && conditionValue !== ''
    && conditionValue !== 'false'
    && conditionValue !== '0'
    && conditionValue !== 'null'
    && conditionValue !== 'undefined';
}

/**
 * Parses conditional content syntax: condition?(true-content):(false-content)
 * Also supports equality checking: condition=value?(true-content):(false-content)
 * Also supports logical operators: condition1&condition2?(true-content):(false-content)
 * Also supports OR conditions: condition1||condition2?(true-content):(false-content)
 * @param {string} content - The content string that may contain conditional syntax
 * @param {Object} extraData - Optional extra data to fall back to if metadata is not found
 * @returns {string} The processed content with conditionals resolved
 */
export function parseConditionalContent(content, extraData = {}) {
  if (!content || typeof content !== 'string') return content;

  // Match conditional syntax: condition?(true-content):(false-content)
  // or condition=value?(true-content):(false-content)
  // or condition1&condition2?(true-content):(false-content)
  // or condition1||condition2?(true-content):(false-content)
  // Updated regex to handle nested parentheses in HTML content
  const conditionalRegex = new RegExp(CONDITIONAL_REG.source, 'g');

  return content.replace(conditionalRegex, (match, condition, trueContent, falseContent) => {
    let isMatch = false;

    // Check for logical operators
    if (condition.includes('&')) {
      // AND condition: all conditions must be true
      const conditions = condition.split('&').map((c) => c.trim());
      isMatch = conditions.every((cond) => evaluateCondition(cond, extraData));
    } else if (condition.includes('||')) {
      // OR condition: at least one condition must be true
      const conditions = condition.split('||').map((c) => c.trim());
      isMatch = conditions.some((cond) => evaluateCondition(cond, extraData));
    } else {
      // Single condition
      isMatch = evaluateCondition(condition, extraData);
    }

    // Return the appropriate content
    return isMatch ? trueContent : falseContent;
  });
}

/**
 * Updates contextual content based on current store values
 * @param {HTMLElement} element - The element to update
 * @param {string} originalContent - The original content with conditional syntax
 * @param {Object} extraData - Optional extra data to fall back to if metadata is not found
 */
function updateContextualContent(element, originalContent, extraData = {}) {
  const processedContent = parseConditionalContent(originalContent, extraData);
  // Check if content should be visible
  const hasContent = processedContent.trim() !== '';
  if (hasContent) {
    // Check if the processed content contains HTML tags
    const hasHTMLTags = /<[^>]+>/.test(processedContent);

    if (hasHTMLTags) {
      // For HTML content, use innerHTML to preserve tags
      element.innerHTML = processedContent;
    } else {
      // For plain text, try to preserve existing styling by updating text nodes
      const textNodes = [];
      const walker = document.createTreeWalker(
        element,
        NodeFilter.SHOW_TEXT,
        null,
        false,
      );

      let node = walker.nextNode();
      while (node) {
        textNodes.push(node);
        node = walker.nextNode();
      }

      if (textNodes.length > 0) {
        // Update the first text node with the processed content
        textNodes[0].nodeValue = processedContent;
        // Remove any additional text nodes
        for (let i = 1; i < textNodes.length; i += 1) {
          textNodes[i].remove();
        }
      } else {
        element.innerHTML = processedContent;
      }
    }
  } else {
    // Clear content when no processed content
    element.innerHTML = '';
  }
}

/**
 * Creates reactive contextual content that updates based on BlockMediator store changes
 * @param {HTMLElement} element - The element containing the contextual content
 * @param {string} originalContent - The original content with conditional syntax
 * @param {Object} extraData - Optional extra data to fall back to if metadata is not found
 */
export function createContextualContent(element, originalContent, extraData = {}) {
  // Add contextual-content class
  element.classList.add('contextual-content');

  // Check if any conditions use BlockMediator stores
  const hasBlockMediatorConditions = originalContent.includes('@BM.');

  if (!hasBlockMediatorConditions) {
    // No BlockMediator conditions, process normally
    updateContextualContent(element, originalContent, extraData);
    return;
  }

  // Extract all BlockMediator store names used in the conditions
  const storeNames = new Set();
  const storeRegex = /@BM\.([^.\s=&|!]+)/g;
  let match = storeRegex.exec(originalContent);
  while (match !== null) {
    storeNames.add(match[1]);
    match = storeRegex.exec(originalContent);
  }

  // Initial content update
  updateContextualContent(element, originalContent, extraData);

  Array.from(storeNames).forEach((storeName) => {
    BlockMediator.subscribe(storeName, () => {
      updateContextualContent(element, originalContent, extraData);
    });
  });
}

/**
 * Parses a metadata path string and returns the corresponding value from the metadata.
 * Supports combinations of object property access (.) and array indexing (:).
 * Also supports array iteration with @array(path)separator syntax.
 * Also supports conditional content with condition?(true-content):(false-content) syntax.


 * Examples:
 * - attr (just accessing the attribute itself)
 * - attr.subattr (one level in object)
 * - attr:0 (attr is array after JSON.parse)
 * - attr.subattr:0.subsubattr
 * - attr:0.subattr
 * - attr:1.subattr:0
 * - @array(attr) (iterate over array with space separator)
 * - @array(attr.subattr), (iterate over nested array with comma separator)
 * - @array(attr.name) | (extract name attribute from objects with pipe separator)
 * - isFull?(This event has reached capacity.):() (conditional content)
 * - status=live?(Event is live.):(Event is not live.) (equality conditional)
 * - status!=live?(Event is not live.):(Event is live.) (inequality conditional)
 * - @BM.rsvpData=null?(User not registered.):(User is registered.) (null check)
 * - @BM.rsvpData!=null?(User is registered.):(User not registered.) (not null check)
 * - isFull&status=live?(Event is full and live.):(Event is not full or not live.) (AND condition)
 * - isVirtual||isOnline?(Virtual or online event.):(In-person event.) (OR condition)
 * - @BM.rsvpData.registrationStatus=registered?(User is registered.):(User is not registered.)
 * - allow-wait-listing&@BM.rsvpData.registrationStatus=registered&@BM.eventData.isFull?(Complex)
 * @param {string} path - The metadata path to parse
 * @param {Object} extraData - Optional extra data to fall back to if metadata is not found
 * @returns {*} The parsed value from metadata
 */
export function parseMetadataPath(path, extraData = {}) {
  if (!path) return '';

  // Check if this is an array iteration request
  const arrayMatch = path.match(/^@array\(([^)]+)\)(.*)$/);
  if (!arrayMatch) {
    // Check if the path contains conditional content syntax
    if (path.includes('?(') && path.includes('):(')) {
      return parseConditionalContent(path, extraData);
    }

    // Check if this is a BlockMediator store reference
    if (path.startsWith('@BM.')) {
      return parseMetadataPathWithBlockMediator(path, extraData);
    }

    // Regular path parsing (no array processing)
    return parseRegularPath(path, extraData);
  }

  // Array iteration - parse the inner path first, then post-process
  const innerPath = arrayMatch[1];
  const separator = arrayMatch[2] || ' ';

  // Check if we need to extract a specific attribute from objects
  const pathParts = innerPath.split('.');
  const hasAttribute = pathParts.length > 1;

  let result;
  if (hasAttribute) {
    // Extract the attribute from each object in the array
    const attribute = pathParts[pathParts.length - 1];
    const basePath = pathParts.slice(0, -1).join('.');
    const baseArray = parseRegularPath(basePath, extraData);

    if (Array.isArray(baseArray)) {
      result = baseArray.map((item) => {
        if (typeof item === 'object' && item !== null) {
          return item[attribute] ?? '';
        }
        // If the item is a primitive, just use it as-is
        return item;
      });
    } else {
      // If base path doesn't return an array, try parsing the full path
      result = parseRegularPath(innerPath, extraData);
    }
  } else {
    // Parse the inner path using regular logic
    result = parseRegularPath(innerPath, extraData);
    // If result is not an array, but is an object with a single array property, use that array
    if (!Array.isArray(result) && result && typeof result === 'object') {
      const arrayProps = Object.keys(result).filter((k) => Array.isArray(result[k]));
      if (arrayProps.length === 1) {
        result = result[arrayProps[0]];
      }
    }
  }

  // Post-process: if result is an array, join it with separator
  if (Array.isArray(result) && result.length > 0) {
    return result.map((item) => {
      if (typeof item === 'object' && item !== null) {
        return JSON.stringify(item);
      }
      return String(item);
    }).join(separator);
  }

  // If not an array, return empty string
  return '';
}

export function loadLink(href, {
  id, as, callback, crossorigin, rel, fetchpriority,
} = {}) {
  let link = document.head.querySelector(`link[href="${href}"]`);
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', rel);
    if (id) link.setAttribute('id', id);
    if (as) link.setAttribute('as', as);
    if (crossorigin) link.setAttribute('crossorigin', crossorigin);
    if (fetchpriority) link.setAttribute('fetchpriority', fetchpriority);
    link.setAttribute('href', href);
    if (callback) {
      link.onload = (e) => callback(e.type);
      link.onerror = (e) => callback(e.type);
    }
    document.head.appendChild(link);
  } else if (callback) {
    callback('noop');
  }
  return link;
}

export function loadStyle(href, callback) {
  return loadLink(href, { rel: 'stylesheet', callback });
}

// Returns url only if it's an explicit http(s) URL, or a same-origin relative path — blocks
// javascript: URIs and open-redirect tricks. A leading-slash check alone isn't enough: browsers
// normalize backslashes to slashes when parsing "special" schemes, so a textually-relative
// value like "/\evil.com" still resolves to a different origin (verified against the actual
// URL parser, not just pattern-matched).
export function safeUrl(url) {
  if (!url) return undefined;
  if (/^https?:\/\//.test(url)) return url;
  if (!url.startsWith('/')) return undefined;
  try {
    return new URL(url, window.location.origin).origin === window.location.origin ? url : undefined;
  } catch {
    return undefined;
  }
}
