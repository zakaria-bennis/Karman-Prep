// The review queue reads every decision, past Supabase's 1,000-row cap, so decided questions never
// come back and the counts stay right (review finding B4, 2026-11-30).
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  reviews: [] as Array<{ question_id: string; skill_id: string; verdict: string }>,
  generated: [] as string[],
  failReviews: false,
  failView: false,
}));

vi.mock("server-only", () => ({}));
vi.mock("./db", () => {
  const from = (table: string) => {
    const filters: Record<string, unknown> = {};
    const chain: Record<string, unknown> = {};
    for (const k of ["select", "order", "limit", "is", "in"]) chain[k] = () => chain;
    chain.eq = (col: string, v: unknown) => ((filters[col] = v), chain);
    chain.range = (from: number, to: number) => {
      const size = Math.min(to - from + 1, 1000);
      if (table === "generated_question_reviews") {
        if (db.failReviews) return Promise.resolve({ data: null, error: { message: "down" } });
        const all = db.reviews.filter((r) => !filters.skill_id || r.skill_id === filters.skill_id);
        return Promise.resolve({ data: all.slice(from, from + size), error: null });
      }
      if (table === "question_skills72") {
        const all = db.generated.map((id) => ({ question_id: id }));
        return Promise.resolve({ data: all.slice(from, from + size), error: null });
      }
      return Promise.resolve({ data: [], error: null });
    };
    chain.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve(
        table === "skill72_origin_counts" && db.failView
          ? { data: null, error: { message: "canceling statement due to statement timeout" } }
          : { data: [], error: null }
      ).then(ok);
    return chain;
  };
  return {
    adb: () => ({ from }),
    rows: async (q: PromiseLike<{ data: unknown }>) => {
      const r = await q;
      return Array.isArray(r.data) ? r.data : [];
    },
  };
});

import { loadBankCounts, loadSkillCounts, nextToReview } from "./bank";

const SKILL = "m-solving-quadratics";
const id = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;

beforeEach(() => {
  db.failReviews = false;
  // 1,500 questions, the first 1,490 already decided
  db.generated = Array.from({ length: 1500 }, (_, i) => id(i));
  db.reviews = db.generated
    .slice(0, 1490)
    .map((q, i) => ({ question_id: q, skill_id: SKILL, verdict: i % 2 ? "approved" : "rejected" }));
});

describe("nextToReview", () => {
  it("never offers a question already decided, past 1,000 decisions", async () => {
    expect(await nextToReview(SKILL, null)).toEqual(db.generated.slice(1490));
  });
  it("offers nothing when the decisions cannot be read", async () => {
    db.failReviews = true;
    expect(await nextToReview(SKILL, null)).toEqual([]);
  });
});

describe("loadSkillCounts", () => {
  it("counts every decision, past 1,000", async () => {
    const s = (await loadSkillCounts()).find((c) => c.id === SKILL)!;
    expect(s.reviewed).toBe(1490);
    expect(s.approved).toBe(745);
  });
});

describe("the Bank page when the generated counts do not load", () => {
  it("still shows, with the generated counts marked unread, never zeros passed off as counts", async () => {
    db.failView = true;
    // past the five minutes an earlier read keeps the counts
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 10 * 60_000);
    try {
      const { counts, generatedRead } = await loadBankCounts();
      expect(generatedRead).toBe(false);
      expect(counts.length).toBeGreaterThan(0);
      await expect(loadSkillCounts()).rejects.toThrow("did not load");
    } finally {
      db.failView = false;
      vi.useRealTimers();
    }
  });
});
