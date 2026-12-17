// The helper screen's outbox: every note and word change is written here first (kept in this
// browser), then sent. Only the latest state of each note is kept, so sending it again after a lost
// connection is harmless: the server saves a note under the browser's own key, once. A save that
// fails because the connection or the server failed stays and is tried again (when the browser is
// back online, and every few seconds); a refusal (not yours, Claude already started) is dropped and
// reported. Nothing typed is lost by closing the tab: the outbox is read again on the next visit.

export type PutPayload = Record<string, unknown> & { clientKey: string };

export type Op =
  | { key: string; kind: "put"; payload: PutPayload }
  | { key: string; kind: "remove" };

export type SendResult =
  | { ok: true; value?: unknown }
  | { ok: false; error: string; retry?: boolean };

export interface OutboxStore {
  read(): Op[];
  write(ops: Op[]): void;
}

export interface OutboxEvents {
  /** An op reached the server. `value` is what the server answered. */
  onSent(op: Op, value: unknown): void;
  /** The server refused an op for good (it is dropped). */
  onRefused(op: Op, error: string): void;
  /** The pending ops changed (to show "Saved" or "Not saved yet"). */
  onChange(pending: ReadonlySet<string>, offline: boolean): void;
}

/** Puts `op` in the queue in place of any earlier op for the same note (the latest state wins). */
export function enqueue(ops: readonly Op[], op: Op): Op[] {
  return [...ops.filter((o) => o.key !== op.key), op];
}

export function localStore(name: string): OutboxStore {
  return {
    read() {
      try {
        const raw = JSON.parse(window.localStorage.getItem(name) ?? "[]") as unknown;
        return Array.isArray(raw)
          ? (raw as Op[]).filter((o) => o && typeof o.key === "string")
          : [];
      } catch {
        return [];
      }
    },
    write(ops) {
      try {
        if (ops.length) window.localStorage.setItem(name, JSON.stringify(ops));
        else window.localStorage.removeItem(name);
      } catch {
        // a private window may refuse: the queue still lives in memory until the tab closes
      }
    },
  };
}

export class Outbox {
  private ops: Op[];
  private busy = false;
  private again = false;
  private offline = false;

  constructor(
    private store: OutboxStore,
    private send: (op: Op) => Promise<SendResult>,
    private events: OutboxEvents
  ) {
    this.ops = store.read();
  }

  pending(): Op[] {
    return [...this.ops];
  }

  add(op: Op) {
    this.ops = enqueue(this.ops, op);
    this.store.write(this.ops);
    this.changed();
  }

  /** Sends everything waiting, in order. Stops at the first failure that may pass (offline). */
  async flush(): Promise<void> {
    if (this.busy) {
      this.again = true;
      return;
    }
    this.busy = true;
    try {
      do {
        this.again = false;
        this.offline = false;
        for (const op of [...this.ops]) {
          let res: SendResult;
          try {
            res = await this.send(op);
          } catch {
            res = { ok: false, error: "offline", retry: true }; // no connection
          }
          if (!res.ok && res.retry) {
            this.offline = true;
            break;
          }
          // done (or refused for good): take it off, unless a newer state came in meanwhile
          const now = this.ops.find((o) => o.key === op.key);
          if (now === op) {
            this.ops = this.ops.filter((o) => o !== op);
            this.store.write(this.ops);
          }
          if (res.ok) this.events.onSent(op, res.value);
          else this.events.onRefused(op, res.error);
        }
      } while (this.again && !this.offline);
    } finally {
      this.busy = false;
      this.changed();
    }
  }

  private changed() {
    this.events.onChange(new Set(this.ops.map((o) => o.key)), this.offline);
  }
}
