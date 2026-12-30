// Import this for its side effect: the tests in the file run as a MAX page, where settings left out
// of the Tier 1 event config fall back to MAX's values (maxDefault() in utils/tier-1-event-config.js).
window.history.replaceState(null, '', `/max/2026/test${window.location.search}`);
