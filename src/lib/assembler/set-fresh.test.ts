// A skill set asks what the student has never seen before it repeats anything (20-week test, 2026-12-28: a
// skill of 33 questions repeated the same 8 from its fourth set on, with 19 never shown). Invented rows only.
import { describe, expect, it } from "vitest";
import type { RunRecord, RunResponse } from "./run-types";
import { nextAdaptive } from "./run-view";
import { SET_POOL_LIMIT, endlessPool, practiceSetPool, type PoolItem } from "./set-pool";

const SIZE = 8;
const bank = (perLevel: Record<number, number>): PoolItem[] =>
  Object.entries(perLevel).flatMap(([d, n]) =>
    Array.from({ length: n }, (_, i) => ({
      id: `q${d}-${i}`,
      family: `f${d}-${i}`,
      difficulty: +d,
    }))
  );
const levelOf = (id: string) => Number(id[1]);

/** One set of 8 as the server runs it: what it asked, in order. `history` gets its answers. */
function sit(
  items: PoolItem[],
  history: Map<string, string>,
  day: number,
  { start = 4, most = 7, right = () => true as boolean, seed = "r" } = {}
): string[] {
  const run = {
    id: `${seed}${day}`,
    sequence: [] as string[],
    form: { adaptive: { size: SIZE, skillId: "s", startDifficulty: start, maxDifficulty: most } },
    snapshots: practiceSetPool(items, history, most).map((id) => ({
      binding: { questionId: id },
      student: { difficulty_level: levelOf(id) },
    })),
  } as unknown as RunRecord;
  const families = new Map(items.map((i) => [i.id, i.family]));
  const answers: RunResponse[] = [];
  for (let id; (id = nextAdaptive(run, answers, history, families)); ) {
    run.sequence.push(id);
    answers.push({ questionId: id, isCorrect: right() } as RunResponse);
    history.set(id, new Date(Date.UTC(2026, 11, 1 + day, 18, answers.length)).toISOString());
  }
  return run.sequence;
}

describe("a skill set's questions", () => {
  it("are all new until the skill has none left, and then the longest ago come back", () => {
    const items = bank({ 1: 2, 2: 6, 3: 9, 4: 7, 5: 5, 6: 3 });
    const history = new Map<string, string>();
    const sets = Array.from({ length: 7 }, (_, day) => sit(items, history, day));
    expect(new Set(sets.slice(0, 4).flat()).size, "32 answers, 32 questions").toBe(32);
    for (const set of sets) expect(new Set(set).size).toBe(SIZE);
    // a fresh skill again: every repeat is from the oldest set or two, never yesterday's
    const yesterday = new Set(sets[4]);
    expect(sets[5].filter((id) => yesterday.has(id))).toEqual([]);
    expect(sets[6].filter((id) => sets[5].includes(id))).toEqual([]);
  });

  it("a new one a step away comes before a repeat at the exact difficulty", () => {
    const items = bank({ 4: 3, 5: 8 });
    const history = new Map([0, 1, 2].map((i) => [`q4-${i}`, "2026-12-01T12:00:00Z"]));
    expect(sit(items, history, 5, { right: () => false }).every((id) => id.startsWith("q5"))).toBe(
      true
    );
  });

  it("still climb after a right answer and ease off after a miss", () => {
    const items = bank({ 1: 6, 2: 6, 3: 6, 4: 6, 5: 6, 6: 6, 7: 6 });
    expect(sit(items, new Map(), 0, { start: 3 }).map(levelOf)).toEqual([3, 4, 5, 6, 7, 7, 7, 7]);
    const down = sit(items, new Map(), 0, { start: 4, right: () => false });
    expect(down.map(levelOf)).toEqual([4, 3, 2, 1, 1, 1, 1, 1]);
    // on a tie: up after a right answer, down after a miss
    const gap = bank({ 2: 4, 3: 1, 5: 4 });
    expect(sit(gap, new Map(), 0, { start: 3 }).map(levelOf).slice(0, 2)).toEqual([3, 5]);
    const low = bank({ 1: 4, 3: 4, 4: 0 });
    const missed = sit(low, new Map(), 0, { start: 3, right: () => false });
    expect(missed.map(levelOf).slice(0, 2)).toEqual([3, 1]);
  });

  it("an easier set never goes above its ceiling while anything below is left, new or not", () => {
    const items = bank({ 2: 5, 3: 5, 6: 20 });
    const history = new Map(items.slice(0, 10).map((i) => [i.id, "2026-12-01T12:00:00Z"]));
    expect(sit(items, history, 5, { start: 1, most: 3 }).every((id) => levelOf(id) <= 3)).toBe(
      true
    );
  });

  it("one of each family, the one not yet answered", () => {
    const items = [
      { id: "q3-a", family: "one", difficulty: 3 },
      { id: "q3-b", family: "one", difficulty: 3 },
    ];
    const history = new Map([["q3-a", "2026-12-01T12:00:00Z"]]);
    expect(practiceSetPool(items, history)).toEqual(["q3-b"]);
  });

  it("the pool holds no answered question while new ones would fill it", () => {
    const items = bank({ 2: 10, 3: 60, 4: 10 });
    const history = new Map(
      items.filter((i) => i.difficulty !== 3).map((i) => [i.id, "2026-12-01T12:00:00Z"])
    );
    const pool = practiceSetPool(items, history);
    expect(pool).toHaveLength(SET_POOL_LIMIT);
    expect(pool.some((id) => history.has(id))).toBe(false);
    // an endless run keeps every step of its climb
    expect(new Set(endlessPool(items, history, 30).map(levelOf)).size).toBe(3);
  });
});
