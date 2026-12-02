// The `swan-notifications` metadata flag selects which implementation to load:
// 'feds' -> swan-notifications-feds.js (this repo's local widget)
// 'unc'  -> swan-notifications-unc.js (milo gnav's own UNC engine, ported from PR #276)
// anything else ('off', missing, garbage) -> no-op
import { getSwanMode } from './swan-config.js';
import { logError } from '../../utils/lana-log.js';

const loaders = {
  feds: () => import('./swan-notifications-feds.js'),
  unc: () => import('./swan-notifications-unc.js'),
};
const implementations = {};

async function dispatch(action, ...args) {
  const mode = getSwanMode();
  if (mode === 'off') return;

  try {
    // Calls made while the same module loads resume in the order they were dispatched.
    const impl = await (implementations[mode] ??= loaders[mode]());
    if (getSwanMode() === mode) await impl[action](...args);
  } catch (err) {
    logError('swan-notifications', `${mode} ${action} failed`, err);
  }
}

export function notifySessionScheduled(session) {
  return dispatch('notifySessionScheduled', session);
}

export function notifySessionUnscheduled(session) {
  return dispatch('notifySessionUnscheduled', session);
}

// isScheduleKnown is feds mode's orphan-cleanup gate only — unc mode's implementation takes
// just two params and ignores the extra argument.
export function reconcileSwanNotifications(getSessions, getScheduled, isScheduleKnown, options) {
  return dispatch('reconcileSwanNotifications', getSessions, getScheduled, isScheduleKnown, options);
}
