export default function fragmentId(hash = window.location.hash) {
  const raw = hash.slice(1);
  try {
    return decodeURIComponent(raw);
  } catch {
    // Match the browser's raw anchor when the URL contains an invalid escape.
    return raw;
  }
}
