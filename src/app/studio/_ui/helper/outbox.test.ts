// The helper's notes are never lost: written to the browser first, kept through a lost connection, a
// failed save and a closed tab, and sent once the connection is back.
import { describe, expect, it } from "vitest";
import { Outbox, enqueue, type Op, type OutboxStore, type SendResult } from "./outbox";

function memory(start: Op[] = []): OutboxStore & { saved: Op[] } {
  const s = {
    saved: start,
    read: () => s.saved,
    write: (ops: Op[]) => {
      s.saved = ops;
    },
  };
  return s;
}

const put = (key: string, body: string): Op => ({
  key,
  kind: "put",
  payload: { clientKey: key, body },
});

function box(store: OutboxStore, send: (op: Op) => Promise<SendResult>) {
  const log = { sent: [] as string[], refused: [] as string[], offline: false };
  const outbox = new Outbox(store, send, {
    onSent: (op) => log.sent.push(`${op.kind}:${op.key}`),
    onRefused: (op, e) => log.refused.push(`${op.key}:${e}`),
    onChange: (_p, offline) => {
      log.offline = offline;
    },
  });
  return { outbox, log };
}

describe("enqueue", () => {
  it("keeps only the latest state of each note, in order", () => {
    const ops = enqueue(enqueue(enqueue([], put("a", "1")), put("b", "1")), put("a", "2"));
    expect(ops.map((o) => `${o.key}${o.kind === "put" ? o.payload.body : ""}`)).toEqual([
      "b1",
      "a2",
    ]);
  });
});

describe("Outbox", () => {
  it("writes a note to the browser before sending it", () => {
    const store = memory();
    const { outbox } = box(store, async () => ({ ok: true }));
    outbox.add(put("a", "hello"));
    expect(store.saved).toHaveLength(1);
  });

  it("keeps a note typed offline, and sends it when the connection is back", async () => {
    const store = memory();
    let online = false;
    const { outbox, log } = box(store, async () => {
      if (!online) throw new TypeError("Failed to fetch");
      return { ok: true };
    });
    outbox.add(put("a", "typed on the train"));
    await outbox.flush();
    expect(store.saved).toHaveLength(1);
    expect(log.offline).toBe(true);
    online = true;
    await outbox.flush();
    expect(store.saved).toHaveLength(0);
    expect(log.sent).toEqual(["put:a"]);
  });

  it("keeps a note whose save failed on the server, and tries again", async () => {
    const store = memory();
    let fail = true;
    const { outbox, log } = box(store, async () =>
      fail ? { ok: false, error: "That didn't save.", retry: true } : { ok: true }
    );
    outbox.add(put("a", "x"));
    await outbox.flush();
    expect(store.saved.map((o) => o.key)).toEqual(["a"]);
    fail = false;
    await outbox.flush();
    expect(log.sent).toEqual(["put:a"]);
    expect(store.saved).toEqual([]);
  });

  it("finds what was waiting after the tab was closed and opened again", async () => {
    const store = memory();
    const first = box(store, async () => {
      throw new TypeError("offline");
    });
    first.outbox.add(put("a", "x"));
    first.outbox.add({ key: "b", kind: "remove" });
    await first.outbox.flush();
    // a new page load: a new outbox on the same browser storage
    const second = box(store, async () => ({ ok: true }));
    expect(second.outbox.pending().map((o) => o.key)).toEqual(["a", "b"]);
    await second.outbox.flush();
    expect(second.log.sent).toEqual(["put:a", "remove:b"]);
    expect(store.saved).toEqual([]);
  });

  it("drops a refused save and says why, without blocking the rest", async () => {
    const store = memory();
    const { outbox, log } = box(store, async (op) =>
      op.key === "a" ? { ok: false, error: "Claude has already started" } : { ok: true }
    );
    outbox.add(put("a", "x"));
    outbox.add(put("b", "y"));
    await outbox.flush();
    expect(log.refused).toEqual(["a:Claude has already started"]);
    expect(log.sent).toEqual(["put:b"]);
    expect(store.saved).toEqual([]);
  });

  it("keeps a newer state typed while the older one was being sent", async () => {
    const store = memory();
    let release: () => void = () => {};
    const { outbox } = box(
      store,
      (op) =>
        new Promise<SendResult>((resolve) => {
          if (op.kind === "put" && op.payload.body === "1") release = () => resolve({ ok: true });
          else resolve({ ok: true });
        })
    );
    outbox.add(put("a", "1"));
    const sending = outbox.flush();
    outbox.add(put("a", "12"));
    void outbox.flush(); // asked while busy: runs again after
    release();
    await sending;
    expect(store.saved).toEqual([]);
  });
});
