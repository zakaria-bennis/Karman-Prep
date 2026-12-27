import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  read: vi.fn(),
  after: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: db.after }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const q = {
        select: () => q,
        eq: () => q,
        limit: () => q,
        abortSignal: (signal: AbortSignal) => db.read(signal),
      };
      return q;
    },
  }),
}));

import { section, WRITTEN_COPY } from "@/lib/marketing/site-copy";
import {
  BUDGET_MS,
  currentSnapshot,
  FRESH_MS,
  forgetLiveWords,
  liveWords,
  STALE_MS,
  toSnapshot,
} from "./load";
import { EMPTY_SNAPSHOT } from "./request";

const ROW = {
  id: "00000000-0000-4000-8000-000000000001",
  section: 13,
  label: "headline",
  item: -1,
  part: -1,
  code_text: "Go on. Ask us the hard ones.",
  new_text: "Ask us anything.",
};

beforeEach(() => {
  forgetLiveWords();
  db.read.mockReset();
  db.after.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("reading the table into a snapshot", () => {
  it("keeps well-formed rows and leaves malformed ones out", () => {
    const snap = toSnapshot([
      ROW,
      { ...ROW, id: "not-a-uuid" },
      { ...ROW, section: "13" },
      { ...ROW, new_text: "" },
      null,
    ]);
    expect(snap.bySection.get(13)?.map((c) => c.newText)).toEqual(["Ask us anything."]);
    expect(toSnapshot("garbage")).toBe(EMPTY_SNAPSHOT);
    expect(toSnapshot([])).toBe(EMPTY_SNAPSHOT);
  });
});

describe("the snapshot a page draws with", () => {
  it("reads once, then serves from memory while fresh", async () => {
    db.read.mockResolvedValue({ data: [ROW], error: null });
    const t = Date.now();
    const a = await currentSnapshot(t);
    const b = await currentSnapshot(t + FRESH_MS - 1);
    expect(a.bySection.get(13)?.[0].newText).toBe("Ask us anything.");
    expect(b).toBe(a);
    expect(db.read).toHaveBeenCalledTimes(1);
  });

  it("serves a stale snapshot at once and reads again after the page is sent", async () => {
    // a read takes a moment, as it does on a busy machine: the snapshot's age counts from when it arrived
    db.read.mockImplementation(async () => {
      await new Promise((done) => setTimeout(done, 5));
      return { data: [ROW], error: null };
    });
    const a = await currentSnapshot(Date.now());
    const t = Date.now();
    const b = await currentSnapshot(t + FRESH_MS + 1);
    expect(b).toBe(a);
    expect(db.after).toHaveBeenCalledTimes(1);
    expect(db.read).toHaveBeenCalledTimes(1);
    await db.after.mock.calls[0][0]();
    expect(db.read).toHaveBeenCalledTimes(2);
  });

  it("waits for a fresh read once the snapshot is too old to serve", async () => {
    db.read.mockResolvedValueOnce({ data: [ROW], error: null });
    db.read.mockResolvedValueOnce({ data: [], error: null });
    await currentSnapshot(Date.now());
    const later = await currentSnapshot(Date.now() + STALE_MS + 1);
    expect(later).toBe(EMPTY_SNAPSHOT);
    expect(db.after).not.toHaveBeenCalled();
  });

  it("shares one read between pages drawn at the same moment", async () => {
    db.read.mockResolvedValue({ data: [ROW], error: null });
    const [a, b] = await Promise.all([currentSnapshot(), currentSnapshot()]);
    expect(a).toBe(b);
    expect(db.read).toHaveBeenCalledTimes(1);
  });

  it("shows the written words when the table can't be read, and doesn't ask again at once", async () => {
    db.read.mockResolvedValue({ data: null, error: { message: "relation does not exist" } });
    expect(await currentSnapshot()).toBe(EMPTY_SNAPSHOT);
    expect(await currentSnapshot()).toBe(EMPTY_SNAPSHOT);
    expect(db.read).toHaveBeenCalledTimes(1);
  });

  it("shows the written words when the read throws", async () => {
    db.read.mockRejectedValue(new Error("fetch failed"));
    expect(await currentSnapshot()).toBe(EMPTY_SNAPSHOT);
  });

  it("gives up after the budget, aborts the read, and shows the written words", async () => {
    let aborted = false;
    db.read.mockImplementation(
      (signal: AbortSignal) =>
        new Promise((resolve) => {
          signal.addEventListener("abort", () => (aborted = true));
          setTimeout(() => resolve({ data: [ROW], error: null }), 5_000);
        })
    );
    const start = performance.now();
    const snap = await currentSnapshot();
    const took = performance.now() - start;
    expect(snap).toBe(EMPTY_SNAPSHOT);
    expect(took).toBeGreaterThanOrEqual(BUDGET_MS - 5);
    expect(took).toBeLessThan(BUDGET_MS + 150);
    expect(aborted).toBe(true);
  });

  it("never waits on a read that will not settle: each page keeps its own limit", async () => {
    // a read whose request was cancelled on the Worker: it never settles, and ignores abort
    db.read.mockImplementationOnce(() => new Promise(() => {}));
    db.read.mockResolvedValueOnce({ data: [ROW], error: null });
    const t0 = performance.now();
    const first = currentSnapshot();
    // a second page joins the young read: it too gives up at its own limit, not someone else's
    const second = currentSnapshot();
    expect(await first).toBe(EMPTY_SNAPSHOT);
    expect(await second).toBe(EMPTY_SNAPSHOT);
    expect(performance.now() - t0).toBeLessThan(BUDGET_MS + 150);
    // the stuck read is dropped: once the kept written words are too old to serve, a new read runs
    const later = await currentSnapshot(Date.now() + STALE_MS + 1);
    expect(later.bySection.get(13)).toHaveLength(1);
    expect(db.read).toHaveBeenCalledTimes(2);
  });

  it("does not join a read older than the limit", async () => {
    db.read.mockImplementationOnce(() => new Promise(() => {}));
    db.read.mockResolvedValueOnce({ data: [ROW], error: null });
    // a read started longer ago than the limit (its request cancelled, its timer never fired)
    const stuck = currentSnapshot(Date.now() - BUDGET_MS - 1);
    // a page drawn now starts its own read instead of waiting on that one
    const snap = await currentSnapshot();
    expect(snap.bySection.get(13)).toHaveLength(1);
    expect(db.read).toHaveBeenCalledTimes(2);
    // the stuck read's own limit, when it comes, does not wipe the newer words
    expect(await stuck).toBe(EMPTY_SNAPSHOT);
    expect((await currentSnapshot()).bySection.get(13)).toHaveLength(1);
    expect(db.read).toHaveBeenCalledTimes(2);
  });

  it("forgets on put live: a read already under way is not kept", async () => {
    let finish: (v: unknown) => void = () => {};
    db.read.mockImplementationOnce(() => new Promise((r) => (finish = r)));
    db.read.mockResolvedValueOnce({ data: [ROW], error: null });
    const old = currentSnapshot();
    forgetLiveWords();
    finish({ data: [], error: null });
    await old;
    const now = await currentSnapshot();
    expect(now.bySection.get(13)).toHaveLength(1);
    expect(db.read).toHaveBeenCalledTimes(2);
  });
});

describe("outside a server render", () => {
  it("keeps nothing for section(): the written words show", async () => {
    db.read.mockResolvedValue({ data: [ROW], error: null });
    await liveWords();
    // React's cache() keeps no request here, so the holder is empty: the safe side
    expect(section(13).headline).toBe(WRITTEN_COPY.sections[13].headline);
  });
});
