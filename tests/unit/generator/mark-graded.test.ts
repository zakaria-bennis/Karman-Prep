import { describe, expect, it } from "vitest";
import { markRefusals, type StoredRow } from "../../../scripts/generator/mark-graded";

const row = (checks: Record<string, unknown>, origin = "generated"): StoredRow => ({
  id: "x",
  origin,
  difficulty_level: 3,
  import_status: "needs_review",
  publish_status: "needs_human_review",
  release_tier: null,
  is_live: false,
  generator: { kind: "math-v2", stable_id: "v2:s:a", checks },
});
const pass = {
  similarity: { verdict: "number-variant" },
  identifiability: "pass",
  difficulty: { verdict: "pass" },
  choices: "pass",
};
const ok = { source_id: "abc", variant_family: "vf:abc", graders: pass };

describe("markRefusals", () => {
  it("marks a row that passed every grader, number variants included", () => {
    expect(markRefusals(row(ok))).toEqual([]);
    const setting = {
      ...ok,
      graders: { ...pass, similarity: { verdict: "variant" }, choices: undefined },
    };
    expect(markRefusals(row(setting))).toEqual([]);
  });
  it("lets a row graded new go without a source or a family", () => {
    const fresh = {
      source_id: "abc",
      variant_family: null,
      graders: { ...pass, similarity: { verdict: "new" } },
    };
    expect(markRefusals(row(fresh))).toEqual([]);
    expect(markRefusals(row({ ...fresh, source_id: null }))).toEqual([]);
    expect(markRefusals(row({ ...ok, source_id: null }))).toContain(
      "no source_id and not graded new"
    );
  });
  it("refuses anything short of all passes", () => {
    expect(markRefusals(row(ok, "original"))).toContain("not origin generated");
    expect(
      markRefusals(row({ ...ok, graders: { ...pass, identifiability: "stopped" } }))
    ).toContain("identifiability stopped");
    expect(
      markRefusals(row({ ...ok, graders: { ...pass, difficulty: { verdict: "off" } } }))
    ).toContain("difficulty off");
    expect(markRefusals(row({ ...ok, graders: { ...pass, choices: "stopped" } }))).toContain(
      "choices stopped"
    );
    expect(
      markRefusals(row({ ...ok, graders: { ...pass, similarity: { verdict: "near-copy" } } }))
    ).toContain("similarity near-copy");
    expect(markRefusals(row({ ...ok, graders: { ...pass, choices: undefined } }))).toContain(
      "number variant without a choices verdict"
    );
    expect(markRefusals(row({ ...ok, variant_family: null }))).toContain(
      "no variant_family and not graded new"
    );
    expect(markRefusals(row({ ...ok, variant_family: "vf:other" }))).toContain(
      "variant_family does not match source_id"
    );
  });
  it("marks a figure row only with a FIGURE pass and a render pass", () => {
    const fig = (checks: Record<string, unknown>) => ({
      ...row(checks),
      figure_spec: { type: "geometry2d" },
    });
    expect(markRefusals(fig(ok))).toEqual(["figure missing", "no render check pass"]);
    const good = {
      ...ok,
      graders: { ...pass, figure: "pass" },
      render: { verdict: "pass", png_sha: "ab" },
    };
    expect(markRefusals(fig(good))).toEqual([]);
    expect(markRefusals(fig({ ...good, render: { verdict: "pass" } }))).toEqual([
      "no render check pass",
    ]);
  });
});
