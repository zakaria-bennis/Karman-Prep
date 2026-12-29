// A small fixed-window counter per person, or per address when signed out. It lives in the server's memory, so on
// Cloudflare each Worker instance counts on its own: enough to stop one runaway tab from
// flooding the table, not a security wall. Old windows are swept as new ones arrive.

export class EventLimiter {
  private windows = new Map<string, { start: number; count: number }>();

  constructor(
    private readonly windowMs = 60_000,
    private readonly maxKeys = 10_000
  ) {}

  /** How many of `wanted` events may still go in the current window, which takes `most` for this key. */
  take(key: string, wanted: number, most: number, now = Date.now()): number {
    let w = this.windows.get(key);
    if (!w || now - w.start >= this.windowMs) {
      if (this.windows.size >= this.maxKeys) this.sweep(now);
      w = { start: now, count: 0 };
      this.windows.set(key, w);
    }
    const granted = Math.max(0, Math.min(wanted, most - w.count));
    w.count += granted;
    return granted;
  }

  private sweep(now: number) {
    for (const [k, w] of this.windows) if (now - w.start >= this.windowMs) this.windows.delete(k);
    // Still full (a burst of new visitors): start over rather than grow without end.
    if (this.windows.size >= this.maxKeys) this.windows.clear();
  }
}
