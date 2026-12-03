import { describe, expect, it } from "vitest";
import { markRefusals, type StoredRow } from "../../../scripts/generator/mark-graded";
import {
  sourcePoolProblem,
  sourceSkillProblem,
  type SourceRow,
} from "../../../scripts/generator/source-pool";

const src = (pool: string | null, origin = "original"): SourceRow => ({ id: "abc", origin, pool });

describe("sourcePoolProblem", () => {
  it("passes only an original in pool practice", () => {
    expect(sourcePoolProblem("abc", src("practice"))).toBeNull();
    expect(sourcePoolProblem("abc", src("test"))).toBe("source abc is in pool test");
    expect(sourcePoolProblem("abc", src("tryout"))).toBe("source abc is in pool tryout");
    expect(sourcePoolProblem("abc", src("practice", "generated"))).toBe(
      "source abc is origin generated"
    );
    expect(sourcePoolProblem("abc", undefined)).toBe("source abc not found");
  });
});

describe("markRefusals with source pools", () => {
  const row: StoredRow = {
    id: "x",
    origin: "generated",
    difficulty_level: 3,
    import_status: "needs_review",
    publish_status: "needs_human_review",
    release_tier: null,
    is_live: false,
    generator: {
      kind: "math-v2",
      checks: {
        source_id: "abc",
        variant_family: "vf:abc",
        graders: {
          similarity: { verdict: "number-variant" },
          identifiability: "pass",
          difficulty: { verdict: "pass" },
          choices: "pass",
        },
      },
    },
  };
  it("refuses a variant of an exam question and keeps a practice one", () => {
    expect(markRefusals(row, new Map([["abc", src("practice")]]))).toEqual([]);
    expect(markRefusals(row, new Map([["abc", src("test")]]))).toEqual([
      "source abc is in pool test",
    ]);
  });
});

describe("sourceSkillProblem", () => {
  it("passes only a source tagged with the row's skill", () => {
    const tagged: SourceRow = { id: "abc", origin: "original", pool: "practice", skills: ["m-a"] };
    expect(sourceSkillProblem("m-a", "abc", tagged)).toBeNull();
    expect(sourceSkillProblem("m-b", "abc", tagged)).toBe("source abc is tagged m-a, not m-b");
    expect(sourceSkillProblem("m-b", "abc", { ...tagged, skills: [] })).toBe(
      "source abc is tagged nothing, not m-b"
    );
  });
});
