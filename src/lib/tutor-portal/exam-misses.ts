// What a student missed on the full-length exams they finished in the last two months, for their tutor to
// go through with them (session mode), with each one's place in the exam. The tutor's view leaves the exams out of
// the student's own Mistake Log (student.ts), so nothing is counted twice. Only finished exams, which the student can already review,
// and only questions that were scored. The caller has checked the tutor may see this student.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RealSitting } from "@/app/dashboard/student/_portal/mistakeLogData";
import { loadSkill72OfQuestions } from "@/lib/bank/skills72-read";
import { examName } from "@/lib/exams/placement";
import { servableOnly } from "@/lib/generator/gate";
import { sampleOf } from "@/lib/portal/mistake-sample";
import { fromBank, letterIndex } from "@/lib/portal/mistakes";
import type { QuizQuestionWithChoices } from "@/types/quiz";

/** The last two exams are enough for a session. */
const EXAMS = 2;
const MODULE = { rw1: 1, rw2: 2, m1: 1, m2: 2 } as const;
const ORDER = ["rw1", "rw2", "m1", "m2"];

export async function loadExamMisses(
  db: SupabaseClient,
  clerkId: string,
  sinceMs: number,
  dayOf: (iso: string) => number
): Promise<RealSitting[]> {
  const { data: sat } = await db
    .from("exam_sittings")
    .select("id, form, completed_at")
    .eq("student_id", clerkId)
    .not("completed_at", "is", null)
    .gte("completed_at", new Date(sinceMs).toISOString())
    .order("completed_at", { ascending: false })
    .limit(EXAMS);
  const exams = (sat ?? []) as { id: string; form: number; completed_at: string }[];
  if (exams.length === 0) return [];
  const { data } = await db
    .from("exam_responses")
    .select("sitting_id, module, position, question_id, answer, seconds")
    .in(
      "sitting_id",
      exams.map((x) => x.id)
    )
    .eq("is_correct", false)
    .eq("trial", false)
    .not("answer", "is", null)
    .limit(200);
  const missed = (data ?? []) as {
    sitting_id: string;
    module: keyof typeof MODULE;
    position: number;
    question_id: string;
    answer: string;
    seconds: number;
  }[];
  if (missed.length === 0) return [];
  const ids = [...new Set(missed.map((m) => m.question_id))];
  const [bank, tagOf] = await Promise.all([
    servableOnly(db.from("quiz_questions").select("*, answer_choices(*)").in("id", ids)),
    loadSkill72OfQuestions(db, ids),
  ]);
  const byId = new Map(
    ((bank.data ?? []) as unknown as QuizQuestionWithChoices[]).map((q) => [q.id, fromBank(q)])
  );
  return exams.map((x) => ({
    id: `exam ${x.id}`,
    day: dayOf(x.completed_at),
    mode: "exam" as const,
    name: examName(x.form),
    at: 0,
    asked: missed
      .filter((m) => m.sitting_id === x.id)
      .sort((a, b) => ORDER.indexOf(a.module) - ORDER.indexOf(b.module) || a.position - b.position)
      .flatMap((m) => {
        const snap = byId.get(m.question_id);
        const skill = tagOf.get(m.question_id);
        if (!snap || !skill) return [];
        const sample = sampleOf(snap, m.answer);
        return [
          {
            id: `exam ${x.id} ${m.question_id}`,
            questionId: m.question_id,
            place: { module: MODULE[m.module], number: m.position + 1 },
            skill,
            right: false,
            seconds: m.seconds,
            picked: sample.typed || !sample.choices.length ? -1 : letterIndex(snap, m.answer),
            sample,
            bookmarked: false,
            flagged: false,
          },
        ];
      }),
  }));
}
