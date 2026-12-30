export const META_REG = /\[\[(.*?)\]\]/g;
export const ICON_REG = /@@(.*?)@@/g;
export const CONDITIONAL_REG = /(\w[\w.=\s-&|"@!]*)\?\(([^)]*(?:\([^)]*\))*[^)]*)\):\(([^)]*(?:\([^)]*\))*[^)]*)\)/;
export const CAMPAIGN_ID_PATTERN = /^[\w-]{1,128}$/;
export const RSVP_TOKEN_PATTERN = /^[\w-]{16,256}$/;
export const SUSI_OPTIONS = {
  dctx_id: {
    stage: 'v:2,s,bg:milo,51364e80-648b-11ef-9bf6-ad6724e2c153',
    prod: 'v:2,s,bg:milo,b719a8b0-6ba6-11ef-933e-7f38920b05fd',
  },
};
export const SERIES_404_MAP_PATH = '/events/default/series-404-map.json';

// Session page URLs come out of the session catalog on this host regardless of tier, so
// pages served elsewhere (stage, local, a Helix preview branch) rewrite them to their own
// origin instead (see sessionPageUrlForEnv).
export const ADOBE_PROD_HOST = 'www.adobe.com';

// adobe.com's CDN serves pages at `.html` (301s extensionless paths there), while aem.page/
// aem.live only serve extensionless paths and 404 on `.html`. Mirrors Milo's `useDotHtml` /
// appendHtmlToLink: root-relative and same-origin page paths get `.html` only when the current
// page is served with it. Relative and cross-origin URLs, folders and other extensions are
// returned untouched.
const HTML_EXT = /\.html$/;
const OTHER_EXT = /\.[^/]*$/;
export function toPagePath(path) {
  if (!path) return path;
  const { origin } = window.location;
  if (!path.startsWith('/') && !path.startsWith(origin)) return path;
  let url;
  try { url = new URL(path, origin); } catch { return path; }
  if (url.origin !== origin || url.pathname.endsWith('/')) return path;
  const base = url.pathname.replace(HTML_EXT, '');
  if (OTHER_EXT.test(base.split('/').pop())) return path;
  const pathname = HTML_EXT.test(window.location.pathname) ? `${base}.html` : base;
  const rest = `${pathname}${url.search}${url.hash}`;
  return path.startsWith('/') ? rest : `${origin}${rest}`;
}

// MAX 2026's own pages. Paths only — they resolve against whatever domain is serving the
// page. Used as the fallback for a Tier 1 Event Config that doesn't author its own
// (getWatchDestination). Any other event authors homepagePath/broadcastPath instead of
// adding its paths here. Individual session pages are deliberately absent: the session
// catalog gives each session's own URL, so nothing needs to build those paths.
export const MAX_EVENT_PAGES = {
  // The published path; the doc itself is authored at /max-new.
  get homepage() { return toPagePath('/max'); },
  get broadcast() { return toPagePath('/max/2026/broadcast'); },
  get sessionGuide() { return toPagePath('/max/2026/sessions'); },
};
export const ALLOWED_EMAIL_DOMAINS = ['@adobe.com', '@adobetest.com'];

export const NON_PROD_EXACT_HOSTS = [
  'milo-core-prod.adobe.io', // Forge render origin (confirmed by Brad/Forge, PR #352)
  'forge-replay-dev.adobe.io', // Forge render origin
  'forge-replay-preprod.adobe.io', // Forge render origin
];

export const ENV_MAP = {
  dev: {
    name: 'dev',
    serviceApiEndpoints: {
      esl: 'https://wcms-events-service-layer-deploy-ethos102-stage-va-9c3ecd.stage.cloud.adobe.io',
      esp: 'https://wcms-events-service-platform-deploy-ethos102-stage-caff5f.stage.cloud.adobe.io',
    },
  },
  stage: {
    name: 'stage',
    serviceApiEndpoints: {
      esl: 'https://events-service-layer-stage.adobe.io',
      esp: 'https://events-service-platform-stage.adobe.io',
    },
  },
  prod: {
    name: 'prod',
    serviceApiEndpoints: {
      esl: 'https://events-service-layer.adobe.io',
      esp: 'https://events-service-platform.adobe.io',
    },
  },
  local: {
    name: 'local',
    serviceApiEndpoints: {
      esl: 'https://wcms-events-service-layer-deploy-ethos102-stage-va-9c3ecd.stage.cloud.adobe.io',
      esp: 'https://wcms-events-service-platform-deploy-ethos102-stage-caff5f.stage.cloud.adobe.io',
    },
  },
  dev02: {
    name: 'dev02',
    serviceApiEndpoints: {
      esl: 'https://wcms-events-service-layer-deploy-ethos102-stage-va-d5dc93.stage.cloud.adobe.io',
      esp: 'https://wcms-events-service-platform-deploy-ethos102-stage-c81eb6.stage.cloud.adobe.io',
    },
  },
  stage02: {
    name: 'stage02',
    serviceApiEndpoints: {
      esl: 'https://wcms-events-service-layer-deploy-ethos105-stage-or-8f7ce1.stage.cloud.adobe.io',
      esp: 'https://wcms-events-service-platform-deploy-ethos105-stage-9a5fdc.stage.cloud.adobe.io',
    },
  },
};
// CDN fronting session-catalog only, GET-only (MWPW-206486). dev/stage/prod only — local,
// dev02, and stage02 have no CDN and default straight to their ESP origin.
const SESSION_CATALOG_CDN_MAP = {
  dev: 'https://events-platform-dev-cdn.aws125.adobeitc.com',
  stage: 'https://events-platform-stage-cdn.aws125.adobeitc.com',
  prod: 'https://events-platform-prod-cdn.aws122.adobeitc.com',
};

export function hasSessionCatalogCdn(envName) {
  return !!SESSION_CATALOG_CDN_MAP[envName];
}

// Host for session-catalog fetches; CDN where available, else origin ESP.
export function sessionCatalogHost(envName) {
  return SESSION_CATALOG_CDN_MAP[envName] || ENV_MAP[envName].serviceApiEndpoints.esp;
}

export const FALLBACK_LOCALES = {
  '': { ietf: 'en-US', tk: 'hah7vzn.css' },
  ae_ar: { ietf: 'ar', tk: 'qxw8hzm.css', dir: 'rtl' },
  ae_en: { ietf: 'en', tk: 'hah7vzn.css' },
  africa: { ietf: 'en', tk: 'hah7vzn.css' },
  ar: { ietf: 'es-AR', tk: 'hah7vzn.css' },
  at: { ietf: 'de-AT', tk: 'hah7vzn.css' },
  au: { ietf: 'en-AU', tk: 'hah7vzn.css' },
  be_en: { ietf: 'en-BE', tk: 'hah7vzn.css' },
  be_fr: { ietf: 'fr-BE', tk: 'hah7vzn.css' },
  be_nl: { ietf: 'nl-BE', tk: 'qxw8hzm.css' },
  bg: { ietf: 'bg-BG', tk: 'qxw8hzm.css' },
  br: { ietf: 'pt-BR', tk: 'hah7vzn.css' },
  ca_fr: { ietf: 'fr-CA', tk: 'hah7vzn.css' },
  ca: { ietf: 'en-CA', tk: 'hah7vzn.css' },
  ch_de: { ietf: 'de-CH', tk: 'hah7vzn.css' },
  ch_fr: { ietf: 'fr-CH', tk: 'hah7vzn.css' },
  ch_it: { ietf: 'it-CH', tk: 'hah7vzn.css' },
  cl: { ietf: 'es-CL', tk: 'hah7vzn.css' },
  cn: { ietf: 'zh-CN', tk: 'qxw8hzm' },
  co: { ietf: 'es-CO', tk: 'hah7vzn.css' },
  cr: { ietf: 'es-419', tk: 'hah7vzn.css' },
  cy_en: { ietf: 'en-CY', tk: 'hah7vzn.css' },
  cz: { ietf: 'cs-CZ', tk: 'qxw8hzm.css' },
  de: { ietf: 'de-DE', tk: 'hah7vzn.css' },
  dk: { ietf: 'da-DK', tk: 'qxw8hzm.css' },
  ec: { ietf: 'es-419', tk: 'hah7vzn.css' },
  ee: { ietf: 'et-EE', tk: 'qxw8hzm.css' },
  eg_ar: { ietf: 'ar', tk: 'qxw8hzm.css', dir: 'rtl' },
  eg_en: { ietf: 'en-GB', tk: 'hah7vzn.css' },
  el: { ietf: 'el', tk: 'qxw8hzm.css' },
  es: { ietf: 'es-ES', tk: 'hah7vzn.css' },
  fi: { ietf: 'fi-FI', tk: 'qxw8hzm.css' },
  fr: { ietf: 'fr-FR', tk: 'hah7vzn.css' },
  gr_el: { ietf: 'el', tk: 'qxw8hzm.css' },
  gr_en: { ietf: 'en-GR', tk: 'hah7vzn.css' },
  gt: { ietf: 'es-419', tk: 'hah7vzn.css' },
  hk_en: { ietf: 'en-HK', tk: 'hah7vzn.css' },
  hk_zh: { ietf: 'zh-HK', tk: 'jay0ecd' },
  hu: { ietf: 'hu-HU', tk: 'qxw8hzm.css' },
  id_en: { ietf: 'en', tk: 'hah7vzn.css' },
  id_id: { ietf: 'id', tk: 'qxw8hzm.css' },
  ie: { ietf: 'en-GB', tk: 'hah7vzn.css' },
  il_en: { ietf: 'en-IL', tk: 'hah7vzn.css' },
  il_he: { ietf: 'he', tk: 'qxw8hzm.css', dir: 'rtl' },
  in_hi: { ietf: 'hi', tk: 'qxw8hzm.css' },
  in: { ietf: 'en-IN', tk: 'hah7vzn.css' },
  it: { ietf: 'it-IT', tk: 'hah7vzn.css' },
  jp: { ietf: 'ja-JP', tk: 'dvg6awq' },
  kr: { ietf: 'ko-KR', tk: 'qjs5sfm' },
  kw_ar: { ietf: 'ar', tk: 'qxw8hzm.css', dir: 'rtl' },
  kw_en: { ietf: 'en-GB', tk: 'hah7vzn.css' },
  la: { ietf: 'es-LA', tk: 'hah7vzn.css' },
  langstore: { ietf: 'en-US', tk: 'hah7vzn.css' },
  lt: { ietf: 'lt-LT', tk: 'qxw8hzm.css' },
  lu_de: { ietf: 'de-LU', tk: 'hah7vzn.css' },
  lu_en: { ietf: 'en-LU', tk: 'hah7vzn.css' },
  lu_fr: { ietf: 'fr-LU', tk: 'hah7vzn.css' },
  lv: { ietf: 'lv-LV', tk: 'qxw8hzm.css' },
  mena_ar: { ietf: 'ar', tk: 'qxw8hzm.css', dir: 'rtl' },
  mena_en: { ietf: 'en', tk: 'hah7vzn.css' },
  mt: { ietf: 'en-MT', tk: 'hah7vzn.css' },
  mx: { ietf: 'es-MX', tk: 'hah7vzn.css' },
  my_en: { ietf: 'en-GB', tk: 'hah7vzn.css' },
  my_ms: { ietf: 'ms', tk: 'qxw8hzm.css' },
  ng: { ietf: 'en-GB', tk: 'hah7vzn.css' },
  nl: { ietf: 'nl-NL', tk: 'qxw8hzm.css' },
  no: { ietf: 'no-NO', tk: 'qxw8hzm.css' },
  nz: { ietf: 'en-GB', tk: 'hah7vzn.css' },
  pe: { ietf: 'es-PE', tk: 'hah7vzn.css' },
  ph_en: { ietf: 'en', tk: 'hah7vzn.css' },
  ph_fil: { ietf: 'fil-PH', tk: 'qxw8hzm.css' },
  pl: { ietf: 'pl-PL', tk: 'qxw8hzm.css' },
  pr: { ietf: 'es-419', tk: 'hah7vzn.css' },
  pt: { ietf: 'pt-PT', tk: 'hah7vzn.css' },
  qa_ar: { ietf: 'ar', tk: 'qxw8hzm.css', dir: 'rtl' },
  qa_en: { ietf: 'en-GB', tk: 'hah7vzn.css' },
  ro: { ietf: 'ro-RO', tk: 'qxw8hzm.css' },
  ru: { ietf: 'ru-RU', tk: 'qxw8hzm.css' },
  sa_ar: { ietf: 'ar', tk: 'qxw8hzm.css', dir: 'rtl' },
  sa_en: { ietf: 'en', tk: 'hah7vzn.css' },
  se: { ietf: 'sv-SE', tk: 'qxw8hzm.css' },
  sg: { ietf: 'en-SG', tk: 'hah7vzn.css' },
  si: { ietf: 'sl-SI', tk: 'qxw8hzm.css' },
  sk: { ietf: 'sk-SK', tk: 'qxw8hzm.css' },
  th_en: { ietf: 'en', tk: 'hah7vzn.css' },
  th_th: { ietf: 'th', tk: 'lqo2bst.css' },
  tr: { ietf: 'tr-TR', tk: 'qxw8hzm.css' },
  tw: { ietf: 'zh-TW', tk: 'jay0ecd' },
  ua: { ietf: 'uk-UA', tk: 'qxw8hzm.css' },
  uk: { ietf: 'en-GB', tk: 'hah7vzn.css' },
  vn_en: { ietf: 'en-GB', tk: 'hah7vzn.css' },
  vn_vi: { ietf: 'vi', tk: 'qxw8hzm.css' },
  za: { ietf: 'en-GB', tk: 'hah7vzn.css' },
};
export const LATEST_VERSION = 'v1';
export const PHONE_FIELD_RE = /phone/i;
// Single source of truth for phone validation; mirrors the backend PhoneNumberInput pattern.
// Keep it a string, not a regex literal: the DOM compiles an input's `pattern` with the
// RegExp `v` flag, where `(` and `)` inside a character class must be escaped, and ESLint's
// no-useless-escape would strip exactly those escapes from a literal.
export const PHONE_PATTERN = '^[+\\d\\s\\-\\(\\).]+$';
export const STANDARD_FIELD_MAX_LENGTHS = {
  firstName: 30,
  lastName: 30,
  phoneticFirstName: 30,
  phoneticLastName: 30,
  email: 320,
  mobilePhone: 30,
  businessPhone: 30,
  companyName: 200,
  countryRegion: 200,
  zipPostalCode: 200,
  organizationName: 200,
  title: 200,
  primarySocialMediaAccount: 200,
  dietaryRestrictions: 200,
  executiveAssistantName: 200,
  invitedBy: 200,
  campaignId: 200,
  specialRequirements: 1000,
};
