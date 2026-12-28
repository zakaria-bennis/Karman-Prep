import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SKILLS72 } from "@/lib/skills/ids72";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({
  after: () => {
    throw new Error("not inside a request");
  },
}));

import {
  forgetKeptCounts,
  libraryQuestionCount,
  loadSkill72Counts,
  loadSkill72Reach,
  spreadReachRows,
} from "./skills72-read";

/** A database whose view read answers with these rows (or this error). */
function dbWith(data: unknown, error: unknown = null) {
  const select = vi.fn(async () => ({ data, error }));
  const from = vi.fn(() => ({ select }));
  return { db: { from } as unknown as SupabaseClient, from, select };
}

const VIEW_ROWS = [
  {
    skill_id: "m-circles",
    cells: [
      { level: 3, generated: false, practice_plan: true, questions: 10 },
      { level: 7, generated: false, practice_plan: false, questions: 4 },
      { level: 2, generated: true, practice_plan: false, questions: 500 },
    ],
  },
  {
    skill_id: "rw-main-idea",
    cells: [{ level: 5, generated: false, practice_plan: false, questions: 9 }],
  },
];

afterEach(() => {
  forgetKeptCounts();
  vi.restoreAllMocks();
  delete (globalThis as { caches?: unknown }).caches;
});

/** A stand-in for the Worker's shared cache (caches.default): one copy per address. */
function sharedCacheStub() {
  const held = new Map<string, string>();
  const cache = {
    match: vi.fn(async (key: string) => {
      const body = held.get(key);
      return body === undefined ? undefined : new Response(body);
    }),
    put: vi.fn(async (key: string, res: Response) => {
      held.set(key, await res.text());
    }),
  };
  (globalThis as { caches?: unknown }).caches = { default: cache };
  return cache;
}

/** A database whose view read never answers (a cold read still under way). */
function slowDb() {
  const select = vi.fn(() => new Promise<never>(() => undefined));
  const from = vi.fn(() => ({ select }));
  return { db: { from } as unknown as SupabaseClient, select };
}

describe("Library skill counts kept between pages", () => {
  it("keeps the counts in the shared cache, so a fresh server reads them without the database", async () => {
    const cache = sharedCacheStub();
    const first = dbWith(VIEW_ROWS);
    expect(await loadSkill72Reach(first.db)).toHaveLength(4);
    expect(cache.put).toHaveBeenCalledTimes(1);

    forgetKeptCounts(); // a fresh server: nothing in its own memory
    const second = slowDb();
    const rows = await loadSkill72Reach(second.db);
    expect(rows).toHaveLength(4);
    expect(second.select).not.toHaveBeenCalled();
  });

  it("shows counts older than ten minutes at once and reads them again behind the page", async () => {
    const start = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(start);
    expect(await loadSkill72Reach(dbWith(VIEW_ROWS).db)).toHaveLength(4);

    clock.mockReturnValue(start + 11 * 60_000);
    const later = slowDb();
    const rows = await loadSkill72Reach(later.db); // would hang if it waited for the read
    expect(rows).toHaveLength(4);
    expect(later.select).toHaveBeenCalledTimes(1);
  });

  it("reads again after a minute while a skill of the list still has no question", async () => {
    vi.useFakeTimers({ now: Date.parse("2026-12-31T12:00:00Z") });
    try {
      const cells = [{ level: 3, generated: false, practice_plan: true, questions: 1 }];
      const whole = SKILLS72.map((s) => ({ skill_id: s.id, cells }));
      for (const [rows, again] of [
        [whole.slice(1), true],
        [whole, false],
      ] as const) {
        forgetKeptCounts();
        const first = dbWith(rows);
        await loadSkill72Reach(first.db);
        await vi.advanceTimersByTimeAsync(2 * 60_000);
        const later = dbWith(rows);
        await loadSkill72Reach(later.db);
        expect(later.select.mock.calls.length > 0).toBe(again);
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("starts one read behind the page, not one for every page that asks while it runs", async () => {
    const start = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(start);
    expect(await loadSkill72Reach(dbWith(VIEW_ROWS).db)).toHaveLength(4);

    clock.mockReturnValue(start + 11 * 60_000);
    const later = slowDb();
    await loadSkill72Reach(later.db);
    await loadSkill72Reach(later.db);
    expect(later.select).toHaveBeenCalledTimes(1);
  });

  it("never hands one page a read that another page started", async () => {
    const { db, select } = dbWith(VIEW_ROWS);
    const [a, b] = await Promise.all([loadSkill72Reach(db), loadSkill72Reach(db)]);
    expect(a).toHaveLength(4);
    expect(b).toHaveLength(4);
    // a cold server reads once per page: a promise from one request is never awaited by another
    expect(select).toHaveBeenCalledTimes(2);
  });
});

describe("Library skill counts read", () => {
  it("spreads the view's one row per skill back into one row per level and set", () => {
    const rows = spreadReachRows([...VIEW_ROWS, { skill_id: "m-empty", cells: null }]);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toEqual({
      skill_id: "m-circles",
      level: 3,
      generated: false,
      practice_plan: true,
      questions: 10,
    });
    expect(rows[3].skill_id).toBe("rw-main-idea");
  });

  it("reads one row per skill from the view and counts what the student can reach", async () => {
    const { db, from, select } = dbWith(VIEW_ROWS);
    const counts = await loadSkill72Counts(db, {
      practiceSet: true,
      maxLevel: 6,
    });
    expect(from).toHaveBeenCalledWith("skill72_reachable_counts");
    expect(select).toHaveBeenCalledWith("skill_id, cells");
    expect(counts?.get("Circles and radians")).toBe(10);
    // read, but nothing in the Practice set: missing from the map, not a failure
    expect(counts?.has("Central ideas")).toBe(false);
  });

  it("returns null when the read fails, so the caller shows its own counts", async () => {
    const { db } = dbWith(null, { message: "relation does not exist" });
    const counts = await loadSkill72Counts(db, {
      practiceSet: false,
      maxLevel: 7,
    });
    expect(counts).toBeNull();
  });
});

describe("Library question count", () => {
  const fallback = vi.fn(() => 120);

  it("shows the reachable count when the read worked", () => {
    expect(
      libraryQuestionCount(new Map([["Circles and radians", 10]]), "Circles and radians", fallback)
    ).toBe(10);
  });

  it("shows 0, not the old static count, when the read worked and nothing is reachable", () => {
    fallback.mockClear();
    expect(
      libraryQuestionCount(new Map([["Circles and radians", 10]]), "Central ideas", fallback)
    ).toBe(0);
    expect(fallback).not.toHaveBeenCalled();
  });

  it("uses the old count only when the read failed", () => {
    expect(libraryQuestionCount(null, "Central ideas", fallback)).toBe(120);
  });
});
