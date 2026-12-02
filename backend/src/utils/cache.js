import NodeCache from 'node-cache';

// In-memory cache. Keys for user data start with "u:<userId>:" so one user's entries can be cleared together.
const store = new NodeCache({ stdTTL: 60, checkperiod: 120, useClones: false });

/** Returns the cached value, or runs loader(), stores its result for ttlSeconds, and returns it. */
export const getOrSet = async (key, ttlSeconds, loader) => {
  const hit = store.get(key);
  if (hit !== undefined) return hit;
  const value = await loader();
  store.set(key, value, ttlSeconds);
  return value;
};

/** Called after every write that changes a user's totals (expenses, budgets, categories). */
export const invalidateUser = (userId) => {
  const prefix = `u:${userId}:`;
  store.keys().filter((key) => key.startsWith(prefix)).forEach((key) => store.del(key));
};

export const clearCache = () => store.flushAll();
