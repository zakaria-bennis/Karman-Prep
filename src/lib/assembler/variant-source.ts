import "server-only";
/*
 * Where a generated variant's answers count: where its real question is filed (founder,
 * 2026-12-02: number variants keep a real question's wording). A variant is never in the sub-skill
 * map, and its Library skill tag is the skill it was generated for, so on its own id it would credit the
 * skill's catch-all. Serving files it by its real question (variant-family.ts sourceOf), and so must
 * credit: levels, progress, the Mistake Log and results all ask here.
 *
 * Nothing here reads the database or keeps anything between requests:
 * - a question whose id is in the sub-skill map is real, always (map.ts inSubSkillMap);
 * - a run keeps its variants' real questions in its form when it is built (RunForm.sources), so
 *   grading an answer or finishing a run never reads;
 * - an answer read from history brings its question's origin and generator checks through the
 *   join on that same read (QUESTION_ORIGIN): question_id is a foreign key to quiz_questions.
 */
import { inSubSkillMap } from "@/lib/subskills/map";
import type { RunForm } from "./run-types";
import { readsSubSkill } from "@/lib/skills/own-levels";
import { VARIANT_PREFIX, variantFamilyOf } from "./variant-family";

/** Added to a response read's select: the answered question's origin and generator checks. */
export const QUESTION_ORIGIN = "quiz_questions(origin, checks:generator->checks)";

/** The same, with the question's own skill: what a read that works out skill levels asks (skillOfAnswer). */
export const QUESTION_ORIGIN_AND_SKILL =
  "quiz_questions(origin, checks:generator->checks, question_skills72(skill_id))";

type Tag = { skill_id: string };
type QuestionOrigin = {
  origin?: string | null;
  checks?: unknown;
  question_skills72?: Tag | Tag[] | null;
};
/** What QUESTION_ORIGIN adds to a row: one question (the database returns an object for a foreign
 *  key; the typed client calls it a list, so both are read). */
export type WithQuestionOrigin = {
  quiz_questions?: QuestionOrigin | QuestionOrigin[] | null;
};

/** The real question an answer read with QUESTION_ORIGIN counts for; any other question's own id. */
export function sourceOfAnswer(row: { question_id: string | null } & WithQuestionOrigin): string {
  const id = row.question_id ?? "";
  if (!id || inSubSkillMap(id)) return id;
  const joined = row.quiz_questions;
  const question = Array.isArray(joined) ? joined[0] : joined;
  const family = question
    ? variantFamilyOf({ origin: question.origin, generator: { checks: question.checks } })
    : null;
  return family ? family.slice(VARIANT_PREFIX.length) : id;
}

/** The skill the answered question is tagged with, as stored; null when none is on file or none was asked for.
 *  A variant of a question on the map counts where that one is filed (`subSkillId`, map.ts creditOf), so its own tag says nothing
 *  when it names a skill that does not read that sub-skill: null. */
export function skillOfAnswer(
  row: { question_id: string | null } & WithQuestionOrigin,
  subSkillId: string
): string | null {
  const joined = row.quiz_questions;
  const tag = (Array.isArray(joined) ? joined[0] : joined)?.question_skills72;
  const skill = (Array.isArray(tag) ? tag[0] : tag)?.skill_id ?? null;
  const source = sourceOfAnswer(row);
  const filed = source !== (row.question_id ?? "") && inSubSkillMap(source);
  return skill && filed && !readsSubSkill(skill, subSkillId) ? null : skill;
}

/** The real question an answer in this run counts for, from what the run kept when it was built. */
export function sourceInRun(form: Pick<RunForm, "sources">, questionId: string): string {
  return form.sources?.[questionId] ?? questionId;
}
