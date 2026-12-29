import { describe, expect, it, vi } from "vitest";

/**
 * 375 M2 and 376: a generated variant's answers count where its real question is filed, the same
 * place it was served from: its sub-skill level, its Library skill result and its Mistake Log filing. No
 * credit lookup reads the database: a run keeps its variants' real questions, and a history read
 * brings each answered question's origin on its own join. Invented questions; real question ids come
 * from the stored sub-skill map, no question text.
 */
const m = vi.hoisted(() => ({
  tags: [] as { question_id: string; skill_id: string }[],
  asked: [] as string[][],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const state: { ids?: string[] } = {};
      const q = {
        select: () => q,
        in: (_c: string, ids: string[]) => ((state.ids = ids), q),
        then: (ok: (r: unknown) => unknown) => {
          if (table === "question_skills72") m.asked.push(state.ids ?? []);
          const data =
            table === "question_skills72"
              ? m.tags.filter((t) => state.ids?.includes(t.question_id))
              : [];
          return Promise.resolve({ data, error: null }).then(ok);
        },
      };
      return q;
    },
  }),
}));

import map from "@/data/curriculum/sub-skill-map.json";
import { fallbackSubSkill, getSubSkill } from "@/lib/subskills/taxonomy";
import { creditOf, inSubSkillMap, subSkillOfQuestion } from "@/lib/subskills/map";
import { SKILLS72 } from "@/lib/skills/ids72";
import { bridged72, skills72Of } from "@/lib/play/server/pool72";
import { variantSourcesOf } from "./variant-family";
import { QUESTION_ORIGIN, skillOfAnswer, sourceInRun, sourceOfAnswer } from "./variant-source";
import { readsSubSkill } from "@/lib/skills/own-levels";

/** A real question filed in a sub-skill that is not its skill's catch-all. */
function filedReal() {
  for (const [sub, list] of Object.entries(map.subSkills as Record<string, string>)) {
    const skillId = getSubSkill(sub)?.skillId;
    if (!list || !skillId || fallbackSubSkill(skillId) === sub) continue;
    const prefix = list.split(" ")[0];
    return { id: `${prefix}${"0".repeat(36 - prefix.length)}`, sub, skillId };
  }
  throw new Error("no filed question in the map");
}
const VARIANT = "ffffffff-0000-4000-8000-000000000001";
const variantRow = (real: string, extra: Record<string, unknown> = {}) => ({
  question_id: VARIANT,
  quiz_questions: {
    origin: "generated",
    checks: { source_id: real, variant_family: `vf:${real}`, ...extra },
  },
});

/** A catalog skill other than `skillId`, as a variant stored under its Library skill's first bridge has. */
const otherSkill = (skillId: string) =>
  Object.keys(map.subSkills)
    .map((sub) => getSubSkill(sub)?.skillId)
    .find((id): id is string => !!id && id !== skillId)!;

describe("a variant stored under another catalog skill than its real question", () => {
  it("is credited at its real question's catalog skill and sub-skill, not its own catch-all", () => {
    const real = filedReal();
    const own = otherSkill(real.skillId);
    // the old lookup: the map's sub-skill belongs to another skill, so it fell to the catch-all
    expect(subSkillOfQuestion(real.id, own)).toBe(fallbackSubSkill(own));
    expect(creditOf(VARIANT, real.id, own)).toEqual({
      skillId: real.skillId,
      subSkillId: real.sub,
    });
    // a real question keeps its own; a variant whose real question is not in the map keeps its own
    expect(creditOf(real.id, real.id, real.skillId)).toEqual({
      skillId: real.skillId,
      subSkillId: real.sub,
    });
    expect(creditOf(VARIANT, "not-in-the-map", own)).toEqual({
      skillId: own,
      subSkillId: fallbackSubSkill(own),
    });
  });

  it("its Library skill result, with no tag, bridges as its real question does", async () => {
    const real = filedReal();
    const own = otherSkill(real.skillId);
    m.tags = [];
    const filed = await skills72Of([
      { questionId: VARIANT, catalogSkillId: own, sourceId: real.id },
      { questionId: real.id, catalogSkillId: real.skillId },
    ]);
    expect(filed.get(VARIANT)?.id).toBe(bridged72(real.id, real.skillId)?.id);
    expect(filed.get(VARIANT)?.id).toBe(filed.get(real.id)?.id);
  });
});

describe("a variant's answers count where its real question is filed", () => {
  it("the join reads only the question's origin and generator checks", () => {
    expect(QUESTION_ORIGIN).toBe("quiz_questions(origin, checks:generator->checks)");
  });

  it("history: a variant's sub-skill is its real question's, from the join on the same read", () => {
    const real = filedReal();
    expect(subSkillOfQuestion(VARIANT, real.skillId)).toBe(fallbackSubSkill(real.skillId));
    expect(sourceOfAnswer(variantRow(real.id))).toBe(real.id);
    expect(subSkillOfQuestion(sourceOfAnswer(variantRow(real.id)), real.skillId)).toBe(real.sub);
    // the older checks shape, with no variant_family key, is read from source_id
    expect(
      sourceOfAnswer({
        question_id: VARIANT,
        quiz_questions: { origin: "generated", checks: { source_id: real.id } },
      })
    ).toBe(real.id);
    // the same join, shaped as a list
    expect(
      sourceOfAnswer({ question_id: VARIANT, quiz_questions: [variantRow(real.id).quiz_questions] })
    ).toBe(real.id);
  });

  it("its own tag counts only when that skill reads the sub-skill its real question is filed in", () => {
    const real = filedReal();
    const reads = SKILLS72.find((k) => readsSubSkill(k.id, real.sub))!.id;
    const other = SKILLS72.find((k) => !readsSubSkill(k.id, real.sub))!.id;
    const tagged = (skill_id: string, id = VARIANT, source = real.id) => {
      const row = variantRow(source);
      return {
        question_id: id,
        quiz_questions: { ...row.quiz_questions, question_skills72: { skill_id } },
      };
    };
    expect(skillOfAnswer(tagged(reads), real.sub)).toBe(reads);
    expect(skillOfAnswer(tagged(other), real.sub)).toBeNull();
    // a real question's tag is its own, and so is a variant's whose real question is not on the map
    expect(skillOfAnswer(tagged(other, real.id), real.sub)).toBe(other);
    expect(skillOfAnswer(tagged(other, VARIANT, "not-in-the-map"), real.sub)).toBe(other);
  });

  it("a real question, an original, a graded-new row or a missing join credit by its own id", () => {
    const real = filedReal();
    // in the map: real, whatever the join says
    expect(inSubSkillMap(real.id)).toBe(true);
    expect(inSubSkillMap(VARIANT)).toBe(false);
    expect(sourceOfAnswer({ ...variantRow("elsewhere"), question_id: real.id })).toBe(real.id);
    expect(
      sourceOfAnswer({ question_id: VARIANT, quiz_questions: { origin: "original", checks: null } })
    ).toBe(VARIANT);
    expect(sourceOfAnswer(variantRow(real.id, { variant_family: null }))).toBe(VARIANT);
    expect(
      sourceOfAnswer(
        variantRow(real.id, {
          variant_family: undefined,
          graders: { similarity: { verdict: "new" } },
        })
      )
    ).toBe(VARIANT);
    expect(sourceOfAnswer({ question_id: VARIANT, quiz_questions: null })).toBe(VARIANT);
    expect(sourceOfAnswer({ question_id: VARIANT, quiz_questions: [] })).toBe(VARIANT);
    expect(sourceOfAnswer({ question_id: VARIANT })).toBe(VARIANT);
    expect(sourceOfAnswer({ question_id: null })).toBe("");
  });

  it("runs: built from bank items, a run keeps only its variants' real questions", () => {
    const items = [
      { id: "real-1", family: "text:a" },
      { id: "v-1", family: "vf:real-1" },
      { id: "v-2", family: "vf:real-2" },
      { id: "v-out", family: "vf:real-3" },
    ];
    const sources = variantSourcesOf(items, ["real-1", "v-1", "v-2"]);
    expect(sources).toEqual({ "v-1": "real-1", "v-2": "real-2" });
    expect(variantSourcesOf(items, ["real-1"])).toBeUndefined();
    // a question made on demand is added to what the run kept
    expect(variantSourcesOf([{ id: "v-9", family: "vf:real-9" }], ["v-9"], sources)).toEqual({
      "v-1": "real-1",
      "v-2": "real-2",
      "v-9": "real-9",
    });
    expect(sourceInRun({ sources }, "v-1")).toBe("real-1");
    expect(sourceInRun({ sources }, "real-1")).toBe("real-1");
    expect(sourceInRun({}, "v-1")).toBe("v-1");
  });

  it("its Library skill result (and Mistake Log filing): its real question's tag, in one read", async () => {
    const real = filedReal();
    const [home, other] = [SKILLS72[0].id, SKILLS72[1].id];
    m.tags = [
      { question_id: real.id, skill_id: home },
      { question_id: VARIANT, skill_id: other },
    ];
    m.asked = [];
    const filed = await skills72Of([
      { questionId: VARIANT, catalogSkillId: real.skillId, sourceId: real.id },
      { questionId: real.id, catalogSkillId: real.skillId },
    ]);
    expect(filed.get(VARIANT)?.id).toBe(home);
    expect(filed.get(real.id)?.id).toBe(home);
    // the tag read it always made, asking for the real question once; nothing else
    expect(m.asked).toEqual([[real.id]]);
  });
});
