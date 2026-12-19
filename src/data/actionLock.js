// src/data/actionLock.js — prevents double-click duplicate creates/duplicates (§13.4).

const activeLocks = new Map();

export async function withActionLock(key, fn) {
  if (activeLocks.has(key)) {
    return activeLocks.get(key);
  }
  const promise = Promise.resolve()
    .then(() => fn())
    .finally(() => {
      activeLocks.delete(key);
    });
  activeLocks.set(key, promise);
  return promise;
}

export function isActionLocked(key) {
  return activeLocks.has(key);
}
