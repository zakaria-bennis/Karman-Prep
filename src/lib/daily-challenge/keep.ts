/*
 * A short memory for a value that is slow to find and the same for everyone, such as the day's
 * challenge question. Only finished values are kept, never a promise still in flight: on Cloudflare
 * Workers a promise started by one request must not be awaited by another. A failure or an empty
 * answer is never kept, so the next caller looks again.
 */
export function keepFor<T>(ttlMs: number, now: () => number = Date.now) {
  const kept = new Map<string, { at: number; value: T }>();
  return {
    async get(key: string, find: () => Promise<T | null>): Promise<T | null> {
      const hit = kept.get(key);
      if (hit && now() - hit.at < ttlMs) return hit.value;
      const value = await find();
      // one key at a time is all the challenge needs per subject; old days are dropped as they age
      for (const [k, v] of kept) if (now() - v.at >= ttlMs) kept.delete(k);
      if (value === null) kept.delete(key);
      else kept.set(key, { at: now(), value });
      return value;
    },
    clear: () => kept.clear(),
  };
}
