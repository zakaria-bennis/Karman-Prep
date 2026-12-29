import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { catalogQuestionPayloadHash } from "@/lib/question-bank/catalog-question-scope";
import {
  approvedCatalogEvidence,
  catalogQuestion,
  catalogSkillId,
} from "../../../tests/fixtures/approved-catalog";

const mock = vi.hoisted(() => ({
  pools: new Map<string, unknown[]>(),
  evidence: new Map<string, unknown>(),
  pool: vi.fn(),
  sources: vi.fn(),
  loadEvidence: vi.fn(),
}));
vi.mock("@/lib/supabase/queries/catalog-question-pool", () => ({
  fetchCatalogQuestionPool: mock.pool,
  withPracticeSources: mock.sources,
}));
vi.mock("@/lib/catalog-practice/supabase-store", () => ({
  loadCatalogQuestionEvidence: mock.loadEvidence,
}));

import { CHALLENGE_CLOSED } from "./selection";
import { forgetDailyPicks, loadDailySlot, reviewDailyAnswer } from "./server";

function hard(id: string, difficulty = 6) {
  const question = {
    ...catalogQuestion(id),
    difficulty_level: difficulty,
    numeric_tolerance: null,
    explanation_text: "The reviewed explanation.",
    explanation_per_choice: null,
    desmos_strategy: null,
  } as unknown as QuizQuestionWithChoices;
  const evidence = approvedCatalogEvidence(`stable-${id}`);
  evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(question);
  mock.evidence.set(id, evidence);
  return question;
}
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

afterEach(() => {
  vi.useRealTimers();
  delete (globalThis as { caches?: unknown }).caches;
});

beforeEach(() => {
  forgetDailyPicks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mock.pools.clear();
  mock.evidence.clear();
  mock.pool.mockReset();
  mock.loadEvidence.mockReset();
  mock.sources.mockReset();
  mock.sources.mockImplementation(async (rows: unknown[]) => rows);
  mock.pool.mockImplementation(
    async (
      { skillId }: { skillId: string },
      _lane?: string,
      options?: { onlyIds?: readonly string[] }
    ) =>
      ((mock.pools.get(skillId) ?? []) as { id: string }[]).filter(
        (row) => !options?.onlyIds || options.onlyIds.includes(row.id)
      )
  );
  mock.loadEvidence.mockImplementation(
    async (ids: string[]) => new Map(ids.map((key) => [key, mock.evidence.get(key)]))
  );
});

describe("daily challenge from the live catalog pools", () => {
  it("is empty when no skill has a hard question", async () => {
    expect(await loadDailySlot("math", new Date("2026-11-08T12:00:00Z"))).toEqual({
      state: "empty",
    });
    expect(mock.pool).toHaveBeenCalledWith({
      skillId: expect.any(String),
      minimumDifficulty: 5,
      maximumDifficulty: 7,
    });
  });

  it("finds the one skill with a hard question and serves it key-free", async () => {
    mock.pools.set(catalogSkillId, [hard(id(1))]);
    const slot = await loadDailySlot("math", new Date());
    expect(slot.state).toBe("ready");
    if (slot.state !== "ready") return;
    expect(slot.value.question.id).toBe(id(1));
    expect(JSON.stringify(slot.value.question)).not.toContain("correct_answer");
    expect(JSON.stringify(slot.value.question)).not.toContain("reviewed explanation");
    const { review, difficulty, skillId } = await reviewDailyAnswer(
      "math",
      slot.value.day,
      id(1),
      "A"
    );
    expect(review).toMatchObject({ correct_answer: "A", isCorrect: true, points: 0 });
    // difficulty and skill come back beside the review, for the caller's points, never inside it
    expect({ difficulty, skillId }).toEqual({ difficulty: 6, skillId: catalogSkillId });
    expect(JSON.stringify(review)).not.toContain("difficulty");
    await expect(reviewDailyAnswer("math", slot.value.day, id(2), "A")).rejects.toThrow(
      "no longer available"
    );
  });

  it("rotates across the pool by day and never serves outside difficulty 5–7", async () => {
    const pool = Array.from({ length: 40 }, (_, n) => hard(id(n + 1)));
    mock.pools.set(catalogSkillId, [...pool, hard(id(99), 4)]);
    const served = new Set<string>();
    for (let day = 1; day <= 20; day++) {
      const slot = await loadDailySlot("math", new Date(Date.UTC(2026, 10, day, 12)));
      if (slot.state === "ready") served.add(slot.value.question.id);
    }
    expect(served.size).toBeGreaterThan(8);
    expect(served.has(id(99))).toBe(false);
  });

  it("serves every plan the same question, from difficulty 5 to 7", async () => {
    mock.pools.set(catalogSkillId, [hard(id(1), 6), hard(id(2), 7), hard(id(3), 5)]);
    const day = new Date("2026-11-08T12:00:00Z");
    const first = await loadDailySlot("math", day);
    const again = await loadDailySlot("math", day);
    expect(first.state).toBe("ready");
    expect(first.state === "ready" && again.state === "ready" && first.value.question.id).toBe(
      again.state === "ready" && again.value.question.id
    );
    expect(mock.pool).toHaveBeenCalledWith({
      skillId: expect.any(String),
      minimumDifficulty: 5,
      maximumDifficulty: 7,
    });
  });

  it("skips a re-sealed row instead of failing the day", async () => {
    const changed = hard(id(1));
    changed.question_text = "Edited after review";
    mock.pools.set(catalogSkillId, [changed, hard(id(2))]);
    const slot = await loadDailySlot("math", new Date("2026-11-08T12:00:00Z"));
    expect(slot.state === "ready" && slot.value.question.id).toBe(id(2));
  });

  it("is unavailable, not broken, when the bank read fails", async () => {
    mock.pool.mockRejectedValue(new Error("synthetic failure"));
    expect(await loadDailySlot("reading", new Date("2026-11-08T12:00:00Z"))).toEqual({
      state: "unavailable",
    });
  });

  it("keeps the day's pick, so answering does not read the pool again", async () => {
    mock.pools.set(catalogSkillId, [hard(id(1))]);
    const day = new Date("2026-12-01T15:00:00Z");
    const first = await loadDailySlot("math", day);
    expect(first.state).toBe("ready");
    const reads = mock.pool.mock.calls.length;
    expect(await loadDailySlot("math", day)).toEqual(first);
    await reviewDailyAnswer("math", "2026-12-01", id(1), "A").catch(() => {});
    expect(mock.pool.mock.calls.length).toBe(reads);
  });
});

describe("the day's pick is found once a day", () => {
  const MINUTE = 60_000;
  const wholeSkillReads = () =>
    mock.pool.mock.calls.filter((call) => call.length === 1 && call[0].skillId === catalogSkillId)
      .length;
  const oneQuestionReads = () =>
    mock.pool.mock.calls.filter((call) => call[2]?.onlyIds?.length === 1).length;
  const servedId = async (at: Date) => {
    const slot = await loadDailySlot("math", at);
    return slot.state === "ready" ? slot.value.question.id : slot.state;
  };

  it("after ten minutes checks only the kept question, and keeps it for the day", async () => {
    vi.useFakeTimers();
    const start = new Date("2026-12-03T15:00:00Z");
    vi.setSystemTime(start);
    mock.pools.set(catalogSkillId, [hard(id(1)), hard(id(2)), hard(id(3))]);
    const first = await servedId(start);
    expect(wholeSkillReads()).toBe(1);

    // a question that joins during the day does not replace the pick
    mock.pools.set(catalogSkillId, [...(mock.pools.get(catalogSkillId) ?? []), hard(id(4))]);
    vi.setSystemTime(start.getTime() + 11 * MINUTE);
    expect(await servedId(new Date())).toBe(first);
    expect(wholeSkillReads()).toBe(1);
    expect(oneQuestionReads()).toBe(1);
    expect(mock.pool).toHaveBeenLastCalledWith(
      { skillId: catalogSkillId, minimumDifficulty: 5, maximumDifficulty: 7 },
      "practice",
      { onlyIds: [first], deferSourceCheck: true }
    );
    // the kept question's variant source is checked strictly: a failed read is not "gone"
    expect(mock.sources).toHaveBeenLastCalledWith(expect.any(Array), { onReadError: "throw" });
    expect(mock.loadEvidence).toHaveBeenLastCalledWith([first]);

    // within the next ten minutes nothing is read at all
    const calls = mock.pool.mock.calls.length;
    vi.setSystemTime(start.getTime() + 15 * MINUTE);
    expect(await servedId(new Date())).toBe(first);
    expect(mock.pool.mock.calls.length).toBe(calls);
  });

  it("finds the day's pick again when the kept question is taken down", async () => {
    vi.useFakeTimers();
    const start = new Date("2026-12-03T15:00:00Z");
    vi.setSystemTime(start);
    const pool = [hard(id(1)), hard(id(2)), hard(id(3))];
    mock.pools.set(catalogSkillId, pool);
    const first = await servedId(start);
    mock.pools.set(
      catalogSkillId,
      pool.filter((row) => row.id !== first)
    );
    vi.setSystemTime(start.getTime() + 11 * MINUTE);
    const next = await servedId(new Date());
    expect(next).not.toBe(first);
    expect([id(1), id(2), id(3)]).toContain(next);
    expect(wholeSkillReads()).toBe(2);
  });

  it("finds the day's pick again when the kept question no longer passes review", async () => {
    vi.useFakeTimers();
    const start = new Date("2026-12-03T15:00:00Z");
    vi.setSystemTime(start);
    mock.pools.set(catalogSkillId, [hard(id(1)), hard(id(2))]);
    const first = await servedId(start);
    const edited = (mock.pools.get(catalogSkillId) as QuizQuestionWithChoices[]).map((row) =>
      row.id === first ? { ...row, question_text: "Edited after review" } : row
    );
    mock.pools.set(catalogSkillId, edited);
    vi.setSystemTime(start.getTime() + 11 * MINUTE);
    expect(await servedId(new Date())).toBe(first === id(1) ? id(2) : id(1));
  });

  it("a new day finds a new pick", async () => {
    mock.pools.set(catalogSkillId, [hard(id(1))]);
    // the challenge's day is the Central day: the UTC date changing at 6 pm Central is not a new day
    await servedId(new Date("2026-12-03T23:59:00Z"));
    await servedId(new Date("2026-12-04T00:01:00Z"));
    expect(wholeSkillReads()).toBe(1);
    await servedId(new Date("2026-12-04T05:59:00Z"));
    expect(wholeSkillReads()).toBe(1);
    await servedId(new Date("2026-12-04T06:01:00Z")); // one minute past midnight Central
    expect(wholeSkillReads()).toBe(2);
  });

  it("a Challenge on screen at midnight still takes its answers for an hour, for its own day", async () => {
    vi.useFakeTimers();
    mock.pools.set(catalogSkillId, [hard(id(1))]);
    // 11:50 pm Central on December 3
    vi.setSystemTime(new Date("2026-12-04T05:50:00Z"));
    await servedId(new Date());
    // 12:06 am: the new day's pick is found by another student, and yesterday's is kept beside it
    vi.setSystemTime(new Date("2026-12-04T06:06:00Z"));
    await servedId(new Date());
    expect(wholeSkillReads()).toBe(2);
    const late = await reviewDailyAnswer("math", "2026-12-03", id(1), "A");
    expect(late.review.isCorrect).toBe(true);
    expect((await reviewDailyAnswer("math", "2026-12-04", id(1), "A")).review.isCorrect).toBe(true);
    // neither was found again
    expect(wholeSkillReads()).toBe(2);
    // past the hour it is closed, and a day to come is never open
    vi.setSystemTime(new Date("2026-12-04T07:01:00Z"));
    await expect(reviewDailyAnswer("math", "2026-12-03", id(1), "A")).rejects.toThrow(
      CHALLENGE_CLOSED
    );
    await expect(reviewDailyAnswer("math", "2026-12-05", id(1), "A")).rejects.toThrow(
      CHALLENGE_CLOSED
    );
  });

  it("a fresh server takes the pick from the shared cache, until the day ends", async () => {
    const store = new Map<string, { body: string; maxAge: string | null }>();
    (globalThis as { caches?: unknown }).caches = {
      default: {
        match: async (key: string) => {
          const hit = store.get(key);
          return hit ? new Response(hit.body) : undefined;
        },
        put: async (key: string, response: Response) => {
          store.set(key, {
            body: await response.text(),
            maxAge: response.headers.get("cache-control"),
          });
        },
      },
    };
    vi.useFakeTimers();
    const start = new Date("2026-12-03T18:00:00Z");
    vi.setSystemTime(start);
    mock.pools.set(catalogSkillId, [hard(id(1)), hard(id(2))]);
    const first = await servedId(start);
    // noon Central: twelve hours of the Central day are left, and the hour a late answer is taken
    expect([...store.values()][0].maxAge).toBe("public, max-age=46800");

    forgetDailyPicks(); // a fresh server, within ten minutes of the check: no read at all
    const calls = mock.pool.mock.calls.length;
    expect(await servedId(start)).toBe(first);
    expect(mock.pool.mock.calls.length).toBe(calls);

    forgetDailyPicks(); // a fresh server, later in the day: one question checked, not the pool
    vi.setSystemTime(start.getTime() + 3 * 60 * MINUTE);
    expect(await servedId(new Date())).toBe(first);
    expect(wholeSkillReads()).toBe(1);
    expect(oneQuestionReads()).toBe(1);
  });

  it("a question taken down leaves within ten minutes of its last check, across two servers", async () => {
    const store = new Map<string, string>();
    (globalThis as { caches?: unknown }).caches = {
      default: {
        match: async (key: string) => (store.has(key) ? new Response(store.get(key)) : undefined),
        put: async (key: string, response: Response) => void store.set(key, await response.text()),
      },
    };
    vi.useFakeTimers();
    const start = new Date("2026-12-03T15:00:00Z");
    vi.setSystemTime(start);
    const pool = [hard(id(1)), hard(id(2)), hard(id(3))];
    mock.pools.set(catalogSkillId, pool);
    const first = await servedId(start); // server A finds and checks it

    forgetDailyPicks(); // server B takes A's copy nine minutes after A's check
    vi.setSystemTime(start.getTime() + 9 * MINUTE);
    expect(await servedId(new Date())).toBe(first);

    // the question is taken down; a minute past the ten, B no longer serves it
    mock.pools.set(
      catalogSkillId,
      pool.filter((row) => row.id !== first)
    );
    vi.setSystemTime(start.getTime() + 10 * MINUTE + 1000);
    expect(await servedId(new Date())).not.toBe(first);
  });

  it("keeps the day's pick when its check cannot read a variant's real question", async () => {
    vi.useFakeTimers();
    const start = new Date("2026-12-03T15:00:00Z");
    vi.setSystemTime(start);
    mock.pools.set(catalogSkillId, [hard(id(1)), hard(id(2)), hard(id(3))]);
    const first = await servedId(start);
    vi.setSystemTime(start.getTime() + 11 * MINUTE);
    mock.sources.mockRejectedValueOnce(new Error("synthetic read failure"));
    expect(await servedId(new Date())).toBe("unavailable");
    // checked again next time: the same question, and the whole skill was never read again
    expect(await servedId(new Date())).toBe(first);
    expect(wholeSkillReads()).toBe(1);
  });

  it("waits a minute after a failed find before starting another", async () => {
    vi.useFakeTimers();
    const start = new Date("2026-12-03T15:00:00Z");
    vi.setSystemTime(start);
    mock.pools.set(catalogSkillId, [hard(id(1))]);
    mock.pool.mockRejectedValueOnce(new Error("synthetic failure"));
    expect(await servedId(start)).toBe("unavailable");
    const calls = mock.pool.mock.calls.length;
    vi.setSystemTime(start.getTime() + 30_000);
    expect(await servedId(new Date())).toBe("unavailable");
    expect(mock.pool.mock.calls.length).toBe(calls);
    vi.setSystemTime(start.getTime() + 61_000);
    expect(await servedId(new Date())).toBe(id(1));
  });

  it("is unavailable when the check of the kept question fails, and recovers after", async () => {
    vi.useFakeTimers();
    const start = new Date("2026-12-03T15:00:00Z");
    vi.setSystemTime(start);
    mock.pools.set(catalogSkillId, [hard(id(1))]);
    expect(await servedId(start)).toBe(id(1));
    vi.setSystemTime(start.getTime() + 11 * MINUTE);
    mock.pool.mockRejectedValueOnce(new Error("synthetic failure"));
    expect(await servedId(new Date())).toBe("unavailable");
    expect(await servedId(new Date())).toBe(id(1));
    expect(wholeSkillReads()).toBe(1);
  });
});
