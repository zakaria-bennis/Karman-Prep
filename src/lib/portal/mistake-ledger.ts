import "server-only";
/*
 * Every mistake a student has made, whether it is put right, and what it is counted under: what the Mistake
 * Log's "left to fix" and a skill page's "to review" say. The log itself is sent a page at a time, so its
 * count was once only the last 600 questions': after 137 days it said 227 where 1,115 were left. It is
 * worked out from the answers the first screen has read already (student-rows.ts), by the rule of the review
 * itself (src/lib/play/server/missed.ts): a question is left while its latest wrong answer has no right one
 * after it, and one no longer in the bank is neither left nor fixed.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Mode } from "@/app/dashboard/student/_portal/mistakeLogData";
import { sourceOfAnswer } from "@/lib/assembler/variant-source";
import { MODULE_ORDER, type ModuleKey } from "@/lib/exams/plan";
import { skills72Of } from "@/lib/play/server/pool72";
import { outOfBank } from "@/lib/study-plan/answers";
import { modeOfRun } from "./mistakes";
import type { Filed, Ledger } from "./still-missed";
import type { StudentRows } from "./student-rows";

type Miss = {
  id: string;
  at: number;
  catalogSkillId: string;
  sourceId: string;
  /** The question's own tag among the skills; null when it has none. */
  tag: string | null;
  modes: Set<Mode>;
  exam: boolean;
  /** How many times it was missed. */
  times: number;
};
type OneOf<T> = T | T[] | null | undefined;
const one = <T>(x: OneOf<T>): T | undefined => (Array.isArray(x) ? x[0] : (x ?? undefined));

export async function readLedger(
  db: SupabaseClient,
  rows: Pick<StudentRows, "runs" | "runAnswers" | "examAnswers" | "challenges">
): Promise<Ledger> {
  const [runs, quiz, exams, challenges] = await Promise.all([
    rows.runs,
    rows.runAnswers,
    rows.examAnswers,
    rows.challenges,
  ]);
  const modeOf = new Map(
    runs.map((r) => [r.id, modeOfRun(r.kind, { play: { mode: r.mode ?? "" } })])
  );
  const misses = new Map<string, Miss>();
  const right = new Map<string, number>();
  const miss = (a: Omit<Miss, "modes" | "exam" | "times">, mode: Mode | null, exam = false) => {
    const m = misses.get(a.id) ?? { ...a, modes: new Set<Mode>(), exam, times: 0 };
    m.at = Math.max(m.at, a.at);
    m.exam ||= exam;
    m.times++;
    if (mode) m.modes.add(mode);
    misses.set(a.id, m);
  };
  const putRight = (id: string, at: number) => right.set(id, Math.max(right.get(id) ?? 0, at));

  for (const r of quiz) {
    const at = Date.parse(r.answered_at);
    if (r.is_correct) putRight(r.question_id, at);
    else
      miss(
        {
          id: r.question_id,
          at,
          catalogSkillId: r.skill_id,
          sourceId: sourceOfAnswer(r),
          tag: one(r.quiz_questions?.question_skills72)?.skill_id ?? null,
        },
        modeOf.get(r.run_id) ?? null
      );
  }
  const place = (r: (typeof exams)[number]) =>
    MODULE_ORDER.indexOf(r.module as ModuleKey) * 100 + r.position;
  for (const r of [...exams].sort((a, b) => place(a) - place(b)))
    // a question answered right in an exam was not put right by a review: it says nothing of an earlier miss
    if (r.is_correct === false)
      miss(
        {
          id: r.question_id,
          at: Date.parse(one(r.exam_sittings)?.completed_at ?? ""),
          catalogSkillId: "",
          sourceId: r.question_id,
          tag: one(r.quiz_questions?.question_skills72)?.skill_id ?? null,
        },
        "exam",
        true
      );
  for (const r of challenges) {
    const at = Date.parse(r.answered_at ?? `${r.day}T12:00:00Z`);
    if (r.is_correct) putRight(r.question_id, at);
    else
      miss(
        {
          id: r.question_id,
          at,
          catalogSkillId: "",
          sourceId: sourceOfAnswer(r),
          tag: one(r.quiz_questions?.question_skills72)?.skill_id ?? null,
        },
        "challenge"
      );
  }

  const all = [...misses.values()].sort((a, b) => b.at - a.at);
  const isLeft = (m: Miss) => (right.get(m.id) ?? 0) <= m.at;
  const [skillOf, gone] = await Promise.all([
    skills72Of(
      all.map((m) => ({
        questionId: m.id,
        catalogSkillId: m.catalogSkillId,
        sourceId: m.sourceId,
      })),
      // a variant is filed by its real question's tag, not its own
      new Map(all.filter((m) => m.sourceId === m.id).map((m) => [m.id, m.tag]))
    ),
    // an exam's own questions can always be reviewed
    outOfBank(
      db,
      all.filter((m) => isLeft(m) && !m.exam).map((m) => m.id),
      Infinity
    ),
  ]);
  const filed = (m: Miss): Filed => ({
    skill: skillOf.get(m.id)?.name ?? "",
    modes: [...m.modes].sort(),
  });
  const left: Ledger["left"] = [];
  const fixed = new Map<string, Ledger["fixed"][number]>();
  for (const m of all) {
    if (gone.has(m.id)) continue;
    const under = filed(m);
    if (isLeft(m)) {
      left.push({ id: m.id, ...under, ...(m.times > 1 ? { twice: true as const } : {}) });
      continue;
    }
    const key = `${under.skill}|${under.modes.join()}`;
    const same = fixed.get(key) ?? { ...under, n: 0 };
    same.n++;
    fixed.set(key, same);
  }
  const unmarked = exams.filter((r) => r.is_correct === null && !misses.has(r.question_id));
  return {
    left,
    fixed: [...fixed.values()],
    gone: [...gone, ...unmarked.map((r) => r.question_id)],
  };
}
