import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/play/server/pool72", () => ({ pool72: vi.fn() }));

const { chooseQuestions } = await import("./class-questions");

const q = (id: string, difficulty: number, skill72 = "a") => ({ id, difficulty, skill72 });
const NONE = new Set<string>();

describe("the questions a class shares", () => {
  it("go from the easiest to the hardest, spread over the levels", () => {
    const items = Array.from({ length: 50 }, (_, i) =>
      q(`q${String(i).padStart(2, "0")}`, 1 + (i % 5))
    );
    const ids = chooseQuestions(items, 8, NONE);
    const levels = ids.map((id) => items.find((x) => x.id === id)!.difficulty);
    expect(new Set(ids).size).toBe(8);
    expect(levels).toEqual([...levels].sort());
    expect(new Set(levels)).toEqual(new Set([1, 2, 3, 4, 5]));
  });

  it("are shared out among a Domain's skills", () => {
    const items = ["a", "b", "c"].flatMap((s) =>
      Array.from({ length: 10 }, (_, i) => q(`${s}${i}`, 3, s))
    );
    const ids = chooseQuestions(items, 12, NONE);
    for (const s of ["a", "b", "c"]) expect(ids.filter((id) => id[0] === s)).toHaveLength(4);
  });

  it("are new to the class while there are new ones, then the ones they had", () => {
    const items = Array.from({ length: 10 }, (_, i) => q(`q${i}`, 3));
    const had = new Set(["q0", "q1", "q2", "q3"]);
    expect(chooseQuestions(items, 6, had).sort()).toEqual(["q4", "q5", "q6", "q7", "q8", "q9"]);
    const eight = chooseQuestions(items, 8, had);
    expect(eight).toHaveLength(8);
    expect(eight.filter((id) => had.has(id))).toHaveLength(2);
  });

  it("are as many as there are when the bank has fewer", () => {
    expect(chooseQuestions([q("x", 1), q("y", 2)], 8, NONE)).toEqual(["x", "y"]);
    expect(chooseQuestions([], 8, NONE)).toEqual([]);
  });
});
