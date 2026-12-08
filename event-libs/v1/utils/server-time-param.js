// `servertime` is the canonical spelling because external players (MPC) only read it in lowercase.
// The legacy `serverTime` is still accepted so existing QA links keep working.
export const SERVER_TIME_PARAM = 'servertime';
export const LEGACY_SERVER_TIME_PARAM = 'serverTime';

export function getServerTimeParam(search = window.location.search) {
  const params = search instanceof URLSearchParams ? search : new URLSearchParams(search);
  // A non-empty lowercase value wins; an empty one falls back to the legacy value.
  return params.get(SERVER_TIME_PARAM) || params.get(LEGACY_SERVER_TIME_PARAM);
}

// Drops the legacy spelling so a forwarded URL never carries two different clocks.
export function setServerTimeParam(params, value) {
  params.delete(LEGACY_SERVER_TIME_PARAM);
  params.set(SERVER_TIME_PARAM, value);
}
