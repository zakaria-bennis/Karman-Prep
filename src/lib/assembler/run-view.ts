/*
 * Pure helpers for runs: grading against the sealed snapshot, the student-safe view, the
 * adaptive next question of a practice set, and the result summary.
 */
import { accuracyBar, DEFAULT_BASELINE } from "@/lib/student/time-trial";
import { evaluateQuizAnswer, isCloseAnswer } from "@/lib/quiz-session";
import { stableHash } from "@/lib/catalog-practice/picker";
import {
  toCatalogStudentQuestion,
  type CatalogDeliverySnapshot,
} from "@/lib/catalog-practice/delivery-contract";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { subSkillTitle } from "@/lib/subskills/taxonomy";
import type { QuizQuestionWithChoices, StudentQuizQuestion } from "@/types/quiz";
import { hintsOpen } from "@/lib/hints/of-run";
import { isRead, type RunQuestion } from "./run-cards";
import type { RunRecord, RunResponse, RunResult, RunReview, RunView, SkillMove } from "./run-types";

const skillLabel = new Map(CATALOG_SKILLS.map((s) => [s.id, s.label]));
/** A sub-skill's or catalog skill's name for results. */
export const labelForSkill = (id: string) => subSkillTitle(id) ?? skillLabel.get(id) ?? "Skill";

const keyed = (snapshot: CatalogDeliverySnapshot) =>
  ({
    ...snapshot.student,
    correct_answer: snapshot.answer.correctAnswer,
    numeric_tolerance: snapshot.answer.numericTolerance,
    reviewed_numeric_answers: snapshot.answer.reviewedNumericAnswers ?? undefined,
  }) as QuizQuestionWithChoices;

export function gradeAgainst(answer: string, snapshot: CatalogDeliverySnapshot): boolean {
  return !!answer.trim() && evaluateQuizAnswer(answer, keyed(snapshot));
}

/** Right, but typed too short or as a mixed number: practice asks for it again. */
export const isCloseTo = (answer: string, snapshot: CatalogDeliverySnapshot): boolean =>
  isCloseAnswer(answer, keyed(snapshot));

export function reviewOf(
  snapshot: CatalogDeliverySnapshot,
  response: Pick<RunResponse, "isCorrect" | "studentAnswer" | "questionId">,
  points?: 0 | 10 | 15
): RunReview {
  return {
    questionId: response.questionId,
    ...snapshot.review,
    correct_answer: snapshot.answer.correctAnswer,
    numeric_tolerance: snapshot.answer.numericTolerance,
    isCorrect: response.isCorrect,
    studentAnswer: response.studentAnswer,
    ...(points !== undefined ? { points } : {}),
  };
}

/** Every question of the run, its words read or not. */
export const cardMap = (run: RunRecord): Map<string, RunQuestion> =>
  new Map(run.snapshots.map((s) => [s.binding.questionId, s]));

/** The run's questions whose words have been read (run-questions.ts withQuestions). */
export function snapshotMap(run: RunRecord): Map<string, CatalogDeliverySnapshot> {
  return new Map(run.snapshots.filter(isRead).map((s) => [s.binding.questionId, s]));
}

/** The questions a section holds right now (routed or served so far). */
export function sectionQuestionIds(run: RunRecord, sectionIndex: number): string[] {
  const section = run.form.sections[sectionIndex];
  if (run.form.adaptive) return run.sequence;
  if (section.variants?.route) return section.variants[section.variants.route];
  return section.questionIds;
}

function sectionTotal(run: RunRecord, sectionIndex: number): number {
  if (run.form.adaptive) return run.form.adaptive.size;
  const s = run.form.sections[sectionIndex];
  return s.variants ? s.variants.easier.length || s.variants.harder.length : s.questionIds.length;
}

export function isSectionDone(
  run: RunRecord,
  sectionIndex: number,
  answered: ReadonlySet<string>
): boolean {
  const ids = sectionQuestionIds(run, sectionIndex);
  const total = sectionTotal(run, sectionIndex);
  return ids.length >= total && ids.every((id) => answered.has(id));
}

/** What a view shows: each section's questions, and the answers it reviews. `from`: the screen has the
 *  questions before that place already, and every review but the last one's. */
function shownOf(run: RunRecord, responses: readonly RunResponse[], from: number) {
  const answered = new Set(responses.map((r) => r.questionId));
  let current: number | null = null;
  const sections = run.form.sections.map((section, index) => {
    const done = isSectionDone(run, index, answered);
    if (!done && current === null && !run.completedAt) current = index;
    const open = current === index;
    let ids = sectionQuestionIds(run, index);
    // Instant lanes reveal questions one at a time: the answered ones and the next.
    if (run.form.grading === "instant" && open) {
      const next = ids.findIndex((id) => !answered.has(id));
      ids = next === -1 ? ids : ids.slice(0, next + 1);
    }
    const visible = done || open || !!run.completedAt;
    return { section, index, done, ids: visible ? ids : [] };
  });
  const had = new Set(sections[0]?.ids.slice(0, Math.max(0, from - 1)));
  // Timed tests keep every key and explanation back until the whole test is submitted.
  const showReviews = run.form.grading === "instant" || !!run.completedAt;
  const reviewed = showReviews ? responses.filter((r) => !had.has(r.questionId)) : [];
  return { answered, current: current as number | null, sections, reviewed };
}

/** Only an instant run is sent in part: it has one section, asked in order. */
const partOf = (run: RunRecord, from: number) =>
  run.form.grading === "instant" && run.form.sections.length === 1 ? from : 0;

/** The questions whose words a view needs. */
export function wordsShown(run: RunRecord, responses: readonly RunResponse[], from = 0): string[] {
  const at = partOf(run, from);
  const { sections, reviewed } = shownOf(run, responses, at);
  return [...sections.flatMap(({ ids }) => ids.slice(at)), ...reviewed.map((r) => r.questionId)];
}

/** The run as its screen draws it. Every question it shows must have its words (run-draw.ts drawRun reads
 *  them): one that has not is a mistake in the code, never a question quietly missing. */
export function buildView(run: RunRecord, responses: readonly RunResponse[], from = 0): RunView {
  const at = partOf(run, from);
  const cards = cardMap(run);
  const read = (id: string): CatalogDeliverySnapshot | undefined => {
    const q = cards.get(id);
    if (q && !isRead(q)) throw new Error("A question is shown whose words were not read");
    return q;
  };
  const shown = shownOf(run, responses, at);
  const { answered, current } = shown;
  const sections = shown.sections.map(({ section, index, done, ids }) => {
    const questions: StudentQuizQuestion[] = ids.slice(at).flatMap((id) => {
      const snap = read(id);
      return snap ? [toCatalogStudentQuestion(snap)] : [];
    });
    const topics: Record<string, string> = {};
    for (const id of ids) {
      const q = cards.get(id);
      if (q) topics[id] = labelForSkill(q.binding.catalogSkillId);
    }
    return {
      key: section.key,
      title: section.title,
      subject: section.subject,
      seconds: section.seconds,
      total: sectionTotal(run, index),
      breakBefore: !!section.breakBefore,
      done,
      topics,
      questions,
    };
  });
  const reviews: Record<string, RunReview> = {};
  for (const response of shown.reviewed) {
    const snap = read(response.questionId);
    if (snap) reviews[response.questionId] = reviewOf(snap, response);
  }
  const asked = current === null ? undefined : sections[current].questions.at(-1)?.id;
  const askedSnap = asked && !answered.has(asked) ? read(asked) : undefined;
  const hints = askedSnap && hintsOpen(run, askedSnap);
  return {
    id: run.id,
    kind: run.kind,
    title: run.form.title,
    scope: run.scope,
    grading: run.form.grading,
    startedAt: run.startedAt,
    completedAt: run.completedAt,
    sections,
    current: run.completedAt ? null : current,
    reviews,
    ...(at ? { from: at } : {}),
    answered: responses.length,
    total: sections.reduce((n, s) => n + s.total, 0),
    result: run.result,
    ...(run.form.trial
      ? {
          trial: {
            multiplier: run.form.trial.multiplier,
            bar: accuracyBar(run.form.trial.baseline ?? DEFAULT_BASELINE),
            ...(run.form.waiting ? { waiting: true as const } : {}),
          },
        }
      : {}),
    ...(run.form.play?.rescued ? { rescued: run.form.play.rescued } : {}),
    ...(asked && hints ? { hints: { [asked]: hints } } : {}),
  };
}

/** Whether one sort key comes before another, element by element. */
export function lexLess(a: readonly number[], b: readonly number[]): boolean {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
}

/**
 * The practice set's next question. It aims up one difficulty after a right answer and down one after a
 * miss, from the level's own. A question never answered always comes first, the nearest to that aim: on a
 * tie the harder one after a right answer, the easier one after a miss. Only when none is left does an
 * answered one come back: of the ones answered longest ago (a set's worth of them), the nearest to the aim.
 * A question above the set's ceiling (an easier set) waits until the rest are used. Families never repeat.
 */
export function nextAdaptive(
  run: RunRecord,
  responses: readonly RunResponse[],
  history: ReadonlyMap<string, string>,
  families: ReadonlyMap<string, string>
): string | null {
  const adaptive = run.form.adaptive;
  if (!adaptive || run.sequence.length >= adaptive.size) return null;
  let target = adaptive.startDifficulty;
  for (const r of responses) target += r.isCorrect ? 1 : -1;
  target = Math.max(1, Math.min(adaptive.maxDifficulty, target));
  const down = responses.at(-1)?.isCorrect === false;
  const served = new Set(run.sequence);
  const usedFamilies = new Set(run.sequence.map((id) => families.get(id)));
  const open = run.snapshots
    .map((s) => ({ id: s.binding.questionId, difficulty: s.student.difficulty_level }))
    .filter(({ id }) => !served.has(id) && !usedFamilies.has(families.get(id)));
  const within = open.filter((q) => q.difficulty <= adaptive.maxDifficulty);
  const allowed = within.length ? within : open;
  const fresh = allowed.filter((q) => !history.has(q.id));
  const at = (id: string) => Date.parse(history.get(id) ?? "") || 0;
  const from = fresh.length
    ? fresh
    : [...allowed].sort((a, b) => at(a.id) - at(b.id)).slice(0, adaptive.size);
  let best: { id: string; key: number[] } | null = null;
  for (const { id, difficulty } of from) {
    const key = [
      Math.abs(difficulty - target),
      down ? difficulty : -difficulty,
      at(id),
      stableHash(`${run.id}:${id}`),
    ];
    if (!best || lexLess(key, best.key)) best = { id, key };
  }
  return best?.id ?? null;
}

/**
 * Right of total per section, the skills touched (most moved first), and the tokens. `keyOf`
 * groups answers by where their level lives (the sub-skill; see src/lib/subskills/map.ts).
 */
export function summarise(
  run: RunRecord,
  responses: readonly RunResponse[],
  tokens: number,
  keyOf: (r: RunResponse) => string = (r) => r.skillId
): RunResult {
  const sections = run.form.sections.map((section, index) => {
    const ids = new Set(sectionQuestionIds(run, index));
    const rows = responses.filter((r) => ids.has(r.questionId));
    return {
      key: section.key,
      title: section.title,
      subject: section.subject,
      right: rows.filter((r) => r.isCorrect).length,
      total: rows.length,
    };
  });
  const bySkill = new Map<string, RunResponse[]>();
  for (const r of responses) bySkill.set(keyOf(r), [...(bySkill.get(keyOf(r)) ?? []), r]);
  const skills: SkillMove[] = [...bySkill].map(([skillId, rows]) => {
    const first = rows.find((r) => r.levelBefore !== null);
    const last = [...rows].reverse().find((r) => r.levelAfter !== null);
    return {
      skillId,
      label: labelForSkill(skillId),
      from: first?.levelBefore ?? 0,
      to: last?.levelAfter ?? first?.levelBefore ?? 0,
      right: rows.filter((r) => r.isCorrect).length,
      total: rows.length,
    };
  });
  skills.sort((a, b) => b.to - b.from - (a.to - a.from) || b.to - a.to);
  const of72 = run.form.skills72;
  const by72 = new Map<string, { right: number; total: number }>();
  if (of72)
    for (const r of responses) {
      const id = of72[r.questionId];
      if (!id) continue;
      const got = by72.get(id) ?? { right: 0, total: 0 };
      by72.set(id, { right: got.right + (r.isCorrect ? 1 : 0), total: got.total + 1 });
    }
  return {
    right: responses.filter((r) => r.isCorrect).length,
    total: responses.length,
    sections,
    skills,
    ...(by72.size ? { tested72: [...by72].map(([id, got]) => ({ id, ...got })) } : {}),
    tokens,
  };
}
