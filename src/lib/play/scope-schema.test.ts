import { describe, expect, it } from "vitest";
import { scopeSchema, trialScopeSchema } from "./scope-schema";

const skills = (...skillIds: string[]) => ({ kind: "skills", skillIds });

describe("what a time trial may be on", () => {
  const ok = (scope: unknown) => trialScopeSchema.safeParse(scope).success;
  it("is a skill, a domain, a section, or two or three skills of one section", () => {
    expect(ok({ kind: "skill", skillId: "m-circles" })).toBe(true);
    expect(ok({ kind: "section", section: "Math" })).toBe(true);
    expect(ok(skills("m-circles", "m-lines-and-angles"))).toBe(true);
    expect(ok(skills("m-circles", "m-lines-and-angles", "m-triangles"))).toBe(true);
  });
  it("is never one skill twice, four skills, both sections, or a skill that is not one", () => {
    expect(ok(skills("m-circles"))).toBe(false);
    expect(ok(skills("m-circles", "m-circles"))).toBe(false);
    expect(ok(skills("m-circles", "rw-main-idea"))).toBe(false);
    expect(ok(skills("m-circles", "m-lines-and-angles", "m-triangles", "m-percentages"))).toBe(
      false
    );
    expect(ok(skills("m-circles", "nothing"))).toBe(false);
  });
  it("reads a skill that has ended as the one that took it in, so a saved set still opens", () => {
    expect(scopeSchema.parse({ kind: "skill", skillId: "m-radians" })).toEqual({
      kind: "skill",
      skillId: "m-circles",
    });
    expect(trialScopeSchema.parse(skills("m-radians", "m-triangles"))).toEqual(
      skills("m-circles", "m-triangles")
    );
    // two that became one skill are a trial on that skill
    expect(trialScopeSchema.parse(skills("m-circles", "m-radians"))).toEqual({
      kind: "skill",
      skillId: "m-circles",
    });
  });
  it("leaves endless mode to one skill, a domain or a section", () => {
    expect(scopeSchema.safeParse(skills("m-circles", "m-lines-and-angles")).success).toBe(false);
  });
});
