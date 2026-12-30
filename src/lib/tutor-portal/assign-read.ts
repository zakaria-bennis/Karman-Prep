// The exams and the weakest skills of many students at once, for the tutor's Homework page (assign.ts).
// The page once loaded each student's whole portal, about sixty reads a student, so a full code of 35
// waited many seconds. Here each table is read once for all of them, and the same rules decide what is shown
// (portal/predicted.ts, portal/tutor-view.ts, skills/level72.ts), so a tutor sees what the student's own
// page says. A read that fails throws: "No weak spot yet" is never said of answers that were not read.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  QUESTION_ORIGIN_AND_SKILL,
  skillOfAnswer,
  sourceOfAnswer,
  type WithQuestionOrigin,
} from "@/lib/assembler/variant-source";
import { loadSkill72OfQuestions } from "@/lib/bank/skills72-read";
import { readAllCounted } from "@/lib/db/read-all";
import type { ReinforceSkill } from "@/lib/exams/reinforce";
import type { ExamResult } from "@/lib/exams/result";
import { scoredResult } from "@/lib/exams/scored-result";
import { olderTests } from "@/lib/portal/exam-scores";
import { MAX_QUESTIONS, modeOfRun } from "@/lib/portal/mistakes";
import { examDays, scoredExams } from "@/lib/portal/predicted";
import { between } from "@/lib/portal/progress";
import { skillOfSubSkill } from "@/lib/portal/skill-bridge";
import { LOOK_BACK_DAYS, weakestSkills, type Weak } from "@/lib/portal/tutor-view";
import { SKILLS72, skill72 } from "@/lib/skills/ids72";
import { level72, tried72, type SubLevels } from "@/lib/skills/level72";
import { loadOwnLevels } from "@/lib/student/skill-levels-server";
import { dayKey } from "@/lib/student/streak";
import { creditOf } from "@/lib/subskills/map";
import { again, allPages } from "./paged";

const DAY = 86_400_000;
const NONE: SubLevels = new Map();
const ID_OF = new Map(SKILLS72.map((s) => [s.name, s.id]));

export interface AssignExams {
  /** Every exam started, finished or not (the stored form). */
  taken: number[];
  /** The latest finished exam that gave a score. */
  last: { total: number; at: string; reinforce: ReinforceSkill[] } | null;
  /** The form finished last. */
  lastForm: number | null;
  /** The first exam's score. */
  first: number | null;
}

type Sitting = {
  id: string;
  student_id: string;
  form: number;
  completed_at: string | null;
  result: ExamResult | null;
};

export async function examsOf(
  db: SupabaseClient,
  clerkIds: readonly string[],
  nowMs = Date.now()
): Promise<Map<string, AssignExams>> {
  const [sittings, older] = await Promise.all([
    allPages<Sitting>(
      (from, to) =>
        db
          .from("exam_sittings")
          .select("id, student_id, form, completed_at, result")
          .in("student_id", [...clerkIds])
          .order("id")
          .range(from, to),
      { strict: true }
    ),
    again(() => olderTests(db, clerkIds)),
  ]);
  return new Map(
    clerkIds.map((id) => {
      const mine = sittings.filter((x) => x.student_id === id);
      const done = mine
        .filter((x): x is Sitting & { completed_at: string } => !!x.completed_at)
        .sort((a, b) => a.completed_at.localeCompare(b.completed_at));
      const scored = done.flatMap((x) => {
        const result = scoredResult(x.result, { form: x.form, at: x.completed_at, where: "tutor" });
        return result ? [{ at: x.completed_at, result }] : [];
      });
      const last = scored.at(-1);
      const all = scoredExams(
        { runs: older.filter((r) => r.student_id === id), sittings: done },
        undefined,
        "tutor"
      );
      return [
        id,
        {
          taken: mine.map((x) => x.form),
          last: last
            ? { total: last.result.total, at: last.at, reinforce: last.result.reinforce ?? [] }
            : null,
          lastForm: done.at(-1)?.form ?? null,
          first: examDays(all, nowMs)[0]?.total ?? null,
        },
      ];
    })
  );
}

type Answered = {
  question_id: string;
  is_correct: boolean;
} & WithQuestionOrigin;
/** One answer, whose it is, the sitting it was given in, and the older skill it is filed under. */
type Given = { who: string; sitting: string; began: string; filed: string; row: Answered };
type OneOf<T> = T | T[] | null;
const one = <T>(x: OneOf<T>) => (Array.isArray(x) ? (x[0] ?? null) : x);

/** What these students answered in the last weeks, wherever the Mistake Log finds it (portal/mistakes.ts),
 *  their exams apart. */
async function practiceOf(
  db: SupabaseClient,
  clerkIds: readonly string[],
  nowMs: number
): Promise<Given[]> {
  const ids = [...clerkIds];
  // a day more than is counted: a day begins at a different moment in each time zone
  const since = new Date(nowMs - (LOOK_BACK_DAYS + 1) * DAY).toISOString();
  const [quizzes, sessions, challenges] = await Promise.all([
    again(() =>
      readAllCounted<
        Answered & {
          student_id: string;
          run_id: string;
          skill_id: string;
          quiz_runs: OneOf<{ kind: string; started_at: string; mode: string | null }>;
        }
      >((from, to, count) =>
        db
          .from("quiz_run_responses")
          .select(
            `student_id, run_id, question_id, skill_id, is_correct, quiz_runs!inner(kind, started_at, mode:form->play->>mode), ${QUESTION_ORIGIN_AND_SKILL}`,
            count
          )
          .in("student_id", ids)
          .gte("answered_at", since)
          .order("answered_at", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to)
      )
    ),
    allPages<{
      id: string;
      student_id: string;
      skill_id: string;
      started_at: string;
      catalog_practice_responses: Answered[] | null;
    }>(
      (from, to) =>
        db
          .from("catalog_practice_sessions")
          .select(
            `id, student_id, skill_id, started_at, catalog_practice_responses(question_id, is_correct, ${QUESTION_ORIGIN_AND_SKILL})`
          )
          .in("student_id", ids)
          .gte("started_at", since)
          .order("id")
          .range(from, to),
      { strict: true }
    ),
    allPages<Answered & { student_id: string; day: string; answered_at: string }>(
      (from, to) =>
        db
          .from("daily_challenge_answers")
          .select(
            `student_id, day, question_id, is_correct, answered_at, ${QUESTION_ORIGIN_AND_SKILL}`
          )
          .in("student_id", ids)
          .gte("answered_at", since)
          .order("answered_at")
          .order("student_id")
          .order("question_id")
          .range(from, to),
      { strict: true }
    ),
  ]);
  return [
    ...quizzes.flatMap((row): Given[] => {
      const run = one(row.quiz_runs);
      const shown = run && modeOfRun(run.kind, { play: { mode: run.mode ?? undefined } });
      return shown
        ? [
            {
              who: row.student_id,
              sitting: row.run_id,
              began: run.started_at,
              filed: row.skill_id,
              row,
            },
          ]
        : [];
    }),
    ...sessions.flatMap((s) =>
      (s.catalog_practice_responses ?? []).map((row) => ({
        who: s.student_id,
        sitting: s.id,
        began: s.started_at,
        filed: s.skill_id,
        row,
      }))
    ),
    ...challenges.map((row) => ({
      who: row.student_id,
      sitting: row.day,
      began: row.answered_at,
      filed: "",
      row,
    })),
  ];
}

/** Each student's weakest skills from their practice, the biggest drops first. */
export async function weakestOf(
  db: SupabaseClient,
  clerkIds: readonly string[],
  nowMs = Date.now()
): Promise<Map<string, Weak[]>> {
  const [given, levels] = await Promise.all([
    practiceOf(db, clerkIds, nowMs),
    allPages<{ student_id: string; skill_id: string; level: number }>(
      (from, to) =>
        db
          .from("student_skill72_levels")
          .select("student_id, skill_id, level")
          .in("student_id", [...clerkIds])
          .order("student_id")
          .order("skill_id")
          .range(from, to),
      { strict: true }
    ),
  ]);
  // a variant counts where its real question is filed, so that question's skill is asked for
  const variants = given
    .map((g) => sourceOfAnswer(g.row))
    .filter((id, i) => id !== given[i].row.question_id);
  const tagOf = variants.length
    ? await loadSkill72OfQuestions(db, variants)
    : new Map<string, string>();
  const skillOf = ({ row, filed }: Given): string | undefined => {
    const source = sourceOfAnswer(row);
    const sub = creditOf(row.question_id, source, filed).subSkillId;
    return (
      tagOf.get(source) ?? skill72(skillOfAnswer(row, sub) ?? skillOfSubSkill(sub) ?? "")?.name
    );
  };
  const today = dayKey(nowMs);
  const byWho = Map.groupBy(given, (g) => g.who);
  return new Map(
    await Promise.all(
      clerkIds.map(async (id): Promise<[string, Weak[]]> => {
        const sittings = [...Map.groupBy(byWho.get(id) ?? [], (g) => g.sitting).values()].sort(
          (a, b) => Date.parse(b[0].began) - Date.parse(a[0].began)
        );
        // as many as the student's own page holds, the newest first
        let n = 0;
        const held = sittings.filter((s) => {
          const fits = n < MAX_QUESTIONS;
          n += s.length;
          return fits;
        });
        const read = held.map((s) => ({
          day: -between(dayKey(s[0].began), today),
          asked: s.flatMap((g) => {
            const skill = skillOf(g);
            return skill ? [{ skill, right: g.row.is_correct }] : [];
          }),
        }));
        const saved = new Map(
          levels.filter((l) => l.student_id === id).map((l) => [l.skill_id, l.level])
        );
        const candidates = weakestSkills(read, {}, 0, SKILLS72.length);
        // only a skill mostly missed with no level saved asks for every answer the student ever gave
        const bare = candidates.some(
          (w) => w.reason === "Stalled" && !tried72(ID_OF.get(w.skill) ?? "", saved, NONE)
        );
        const own: (skillId: string) => SubLevels = bare ? await loadOwnLevels(id) : () => NONE;
        return [
          id,
          weakestSkills(
            read,
            Object.fromEntries(
              candidates.map((w) => {
                const skill = ID_OF.get(w.skill) ?? "";
                return [w.skill, { level: level72(skill, saved, own(skill)) }];
              })
            ),
            0
          ),
        ];
      })
    )
  );
}
