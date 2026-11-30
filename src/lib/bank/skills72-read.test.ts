import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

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

afterEach(() => forgetKeptCounts());

describe("72-skill counts read", () => {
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
      hideGenerated: true,
      practiceSet: true,
      maxLevel: 6,
    });
    expect(from).toHaveBeenCalledWith("skill72_reachable_counts");
    expect(select).toHaveBeenCalledWith("skill_id, cells");
    expect(counts?.get("Circle theorems")).toBe(10);
    // read, but nothing in the Practice set: missing from the map, not a failure
    expect(counts?.has("Central ideas")).toBe(false);
  });

  it("returns null when the read fails, so the caller shows its own counts", async () => {
    const { db } = dbWith(null, { message: "relation does not exist" });
    const counts = await loadSkill72Counts(db, {
      hideGenerated: true,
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
      libraryQuestionCount(new Map([["Circle theorems", 10]]), "Circle theorems", fallback)
    ).toBe(10);
  });

  it("shows 0, not the old static count, when the read worked and nothing is reachable", () => {
    fallback.mockClear();
    expect(
      libraryQuestionCount(new Map([["Circle theorems", 10]]), "Central ideas", fallback)
    ).toBe(0);
    expect(fallback).not.toHaveBeenCalled();
  });

  it("uses the old count only when the read failed", () => {
    expect(libraryQuestionCount(null, "Central ideas", fallback)).toBe(120);
  });
});
