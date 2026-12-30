// Test files run at the same time on one origin, so clear() in one file can wipe what another just
// saved. This gives the calling file its own in-memory storage.
export default function useOwnStorage() {
  const stores = new WeakMap();
  const dataOf = (storage) => {
    if (!stores.has(storage)) stores.set(storage, new Map());
    return stores.get(storage);
  };
  Object.assign(Storage.prototype, {
    getItem(key) { return dataOf(this).get(String(key)) ?? null; },
    setItem(key, value) { dataOf(this).set(String(key), String(value)); },
    removeItem(key) { dataOf(this).delete(String(key)); },
    clear() { dataOf(this).clear(); },
  });
}
