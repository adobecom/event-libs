import { logWarning } from './lana-log.js';

export function parseRsvpFieldLimit(raw) {
  if (raw == null || raw === '') return undefined;
  if (typeof raw === 'number') {
    const n = Math.trunc(raw);
    if (Number.isFinite(n) && n >= 1) return n;
    logWarning('sanitize-utils', 'limit must be a positive integer');
    return undefined;
  }
  if (typeof raw === 'string') {
    const s = raw.trim();
    if (!s) return undefined;
    if (!/^\d+$/.test(s)) {
      logWarning('sanitize-utils', 'limit must be a positive integer (digits only)');
      return undefined;
    }
    return parseInt(s, 10);
  }
  logWarning('sanitize-utils', 'limit must be a positive integer');
  return undefined;
}

// Uses the browser's HTML parser so malformed/nested tags are handled correctly, in a separate
// document so nothing in the value loads or runs.
export function stripTags(value) {
  if (!value) return value;
  return new DOMParser().parseFromString(`<body>${value}`, 'text/html').body.textContent;
}
