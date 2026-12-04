import { describe, expect, it } from "vitest";
import type { StudentQuizQuestion } from "@/types/quiz";
import { PREVIEW_FIRST, PREVIEW_PAGE, placePage, previewSlice } from "./preview";

const pool = Array.from({ length: 30 }, (_, n) => n);
const question = (id: string) => ({ id }) as StudentQuizQuestion;

describe("the practice page's preview slices", () => {
  it("opens with a few and pages the rest", () => {
    expect(previewSlice(pool, 0)).toEqual({ items: pool.slice(0, PREVIEW_FIRST), total: 30 });
    expect(previewSlice(pool, 3)).toEqual({ items: pool.slice(3, 3 + PREVIEW_PAGE), total: 30 });
    expect(previewSlice(pool, 25).items).toEqual(pool.slice(25));
    expect(previewSlice(pool, 40)).toEqual({ items: [], total: 30 });
    expect(previewSlice([], 0)).toEqual({ items: [], total: 0 });
  });
  it("places a fetched page at its own positions without touching the others", () => {
    const known = placePage([], { questions: [question("a"), question("b")], from: 0 });
    const next = placePage(known, { questions: [question("f")], from: 5 });
    expect(next.map((q) => q?.id)).toEqual(["a", "b", undefined, undefined, undefined, "f"]);
    expect(known).toHaveLength(2);
  });
});
