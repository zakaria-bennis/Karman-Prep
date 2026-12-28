// The questions a student flagged for their tutor and nobody has answered, each drawn as the Mistake
// Log draws one (src/lib/portal/mistakes.ts) with what the student had picked, however long ago they
// met it. Server only; the caller has checked the tutor may see this student.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadSkill72OfQuestions } from "@/lib/bank/skills72-read";
import { servableOnly } from "@/lib/generator/gate";
import { seedOf } from "@/lib/play/server/shuffle-seed";
import { letterIndex, sampleOf } from "@/lib/portal/mistake-sample";
import { fromBank } from "@/lib/portal/mistakes";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import type { StudentView } from "./types";

const MOST = 20;

/** Never throws: a read that fails lists nothing, and the page opens. */
export async function loadFlagged(
  db: SupabaseClient,
  who: { clerkId: string; userId: string }
): Promise<StudentView["flagged"]> {
  try {
    const { data, error } = await db
      .from("flagged_questions")
      .select("id, question_id, flag_note, created_at")
      .eq("student_id", who.clerkId)
      .eq("resolved", false)
      .neq("node_id", "problem-report")
      .order("created_at", { ascending: false })
      .limit(MOST);
    if (error) throw error;
    const flags = (data ?? []) as {
      id: string;
      question_id: string;
      flag_note: string | null;
      created_at: string;
    }[];
    if (flags.length === 0) return [];
    const ids = [...new Set(flags.map((f) => f.question_id))];
    const [bank, tags, answers] = await Promise.all([
      servableOnly(db.from("quiz_questions").select("*, answer_choices(*)").in("id", ids)),
      loadSkill72OfQuestions(db, ids),
      db
        .from("quiz_run_responses")
        .select(
          "question_id, student_answer, is_correct, response_time_seconds, answered_at, quiz_runs(play:form->play->>mode)"
        )
        .eq("student_id", who.clerkId)
        .in("question_id", ids)
        .order("answered_at", { ascending: false })
        .limit(200),
    ]);
    if (bank.error) throw bank.error;
    const questions = new Map(
      ((bank.data ?? []) as unknown as QuizQuestionWithChoices[]).map((q) => [q.id, q])
    );
    const given = (answers.data ?? []) as unknown as {
      question_id: string;
      student_answer: string | null;
      is_correct: boolean;
      response_time_seconds: number | null;
      quiz_runs?: { play: string | null } | null;
    }[];
    return flags.map((f) => {
      const flag = {
        id: f.id,
        questionId: f.question_id,
        studentId: who.userId,
        note: f.flag_note,
        at: f.created_at,
      };
      const q = questions.get(f.question_id);
      const skill = tags.get(f.question_id);
      if (!q || !skill) return { flag, question: null };
      const snap = fromBank(q);
      const last = given.find((a) => a.question_id === f.question_id);
      const answer = last?.student_answer ?? "";
      // in the order the student saw it, as in their own Mistake Log (portal/mistakes.ts)
      const seed = last?.quiz_runs?.play ? seedOf(who.clerkId) : undefined;
      const sample = sampleOf(snap, answer, seed);
      return {
        flag,
        question: {
          id: `flag ${f.id}`,
          questionId: f.question_id,
          skill,
          right: last?.is_correct ?? false,
          seconds: last?.response_time_seconds ?? 0,
          picked: !sample.typed && answer ? letterIndex(snap, answer, seed) : -1,
          sample,
          bookmarked: true,
          flagged: true,
        },
      };
    });
  } catch (e) {
    console.error("[tutor] flagged questions could not be read:", (e as Error)?.message ?? e);
    return [];
  }
}
