import { logWarning } from './lana-log.js';

// In its own file so that it can't be missing: browsers keep the files that every page loads for two
// hours, so after a release a new block can meet an old tier-1-event-config.js.

// MAX pages live under a `max` or `max-new` folder, which can sit in a locale or drafts folder.
export function isMaxPage() {
  return /\/max(-new)?(\/|\.html$|$)/.test(window.location.pathname);
}

const loggedMissingSettings = new Set();

// MAX's config leaves out settings whose MAX values are in our code. Other events have no default:
// the feature that needs the setting stays off, and the log names what to add to their config.
export function maxDefault(setting, value) {
  if (isMaxPage()) return value;
  if (!loggedMissingSettings.has(setting)) {
    loggedMissingSettings.add(setting);
    logWarning('tier-1-event-config', `${setting} is missing from the event's config`);
  }
  return null;
}
