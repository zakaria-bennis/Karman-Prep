import "server-only";
// What an open chat page asks every few seconds and hardly ever changes (who it is, and whether they may be in
// that chat), kept in this server's memory for a minute (api/chat/presence).
const KEPT_MS = 60_000;
const MOST = 5000;
const kept = new Map<string, { until: number; value: unknown }>();
export async function keep<T>(key: string, read: () => Promise<T>): Promise<T> {
  const has = kept.get(key);
  if (has && has.until > Date.now()) return has.value as T;
  const value = await read();
  if (kept.size > MOST) kept.clear();
  kept.set(key, { until: Date.now() + KEPT_MS, value });
  return value;
}
