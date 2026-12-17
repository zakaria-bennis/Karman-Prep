// Server only. A student's classmates' wrong answers to the questions the student also missed, and
// how popular each wrong answer is among every student, so two friends who fell for the same
// popular trap are not mistaken for copying (signals.ts, classmate). Reads only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { chunks } from "@/lib/tutor-portal/paged";
import { RULES, type Answer, type ClassmateMiss } from "./signals";
import { pages, rows } from "./reads";

/** Fewer wrong answers kept than this, and an answer's popularity is not known. */
const KNOWN = 10;

export async function classmateMisses(
  d: SupabaseClient,
  userId: string,
  answers: readonly Answer[],
  shown: number
): Promise<ClassmateMiss[]> {
  const missed = [
    ...new Set(answers.filter((a) => !a.right && a.setAt >= shown).map((a) => a.questionId)),
  ];
  if (missed.length < RULES.classmate.min) return [];
  const mine = await rows<{ cohort_id: string }>(
    d.from("cohort_members").select("cohort_id").eq("user_id", userId).is("left_at", null),
    "classes"
  );
  if (mine.length === 0) return [];
  const members = await rows<{ user_id: string }>(
    d
      .from("cohort_members")
      .select("user_id")
      .in(
        "cohort_id",
        mine.map((m) => m.cohort_id)
      )
      .is("left_at", null)
      .neq("user_id", userId),
    "classmates"
  );
  if (members.length === 0) return [];
  // brothers and sisters under one parent account study together, at one table: never compared
  const parents = await rows<{ parent_user_id: string }>(
    d.from("parent_student_links").select("parent_user_id").eq("student_user_id", userId),
    "parents"
  );
  const family = new Set(
    parents.length
      ? (
          await rows<{ student_user_id: string }>(
            d
              .from("parent_student_links")
              .select("student_user_id")
              .in(
                "parent_user_id",
                parents.map((p) => p.parent_user_id)
              ),
            "brothers and sisters"
          )
        ).map((l) => l.student_user_id)
      : []
  );
  const others = members.filter((m) => !family.has(m.user_id));
  if (others.length === 0) return [];
  const people = await rows<{
    clerk_id: string | null;
    first_name: string | null;
    last_name: string | null;
  }>(
    d
      .from("users")
      .select("clerk_id, first_name, last_name")
      .in("id", [...new Set(others.map((m) => m.user_id))].slice(0, 200)),
    "classmates' names"
  );
  const nameOf = new Map<string, string>();
  for (const p of people)
    if (p.clerk_id)
      nameOf.set(
        p.clerk_id,
        [p.first_name, p.last_name?.trim() ? `${p.last_name.trim()[0]}.` : null]
          .filter(Boolean)
          .join(" ") || "a classmate"
      );
  const mates = [...nameOf.keys()];
  if (mates.length === 0) return [];
  const since = new Date(shown - RULES.classmate.withinMs).toISOString();

  const out: ClassmateMiss[] = [];
  const wrongs = new Map<string, Map<string, number>>();
  const norm = (v: string) => v.trim().toLowerCase();
  for (const part of chunks(missed, 100)) {
    const [runs, exams, everyone] = await Promise.all([
      pages<{
        question_id: string;
        student_answer: string;
        answered_at: string;
        quiz_runs: { student_id: string };
      }>(
        (from, to) =>
          d
            .from("quiz_run_responses")
            .select("question_id, student_answer, answered_at, quiz_runs!inner(student_id)")
            .in("question_id", part)
            .eq("is_correct", false)
            .in("quiz_runs.student_id", mates)
            .gte("answered_at", since)
            .order("id")
            .range(from, to),
        "classmates' answers"
      ),
      pages<{
        question_id: string;
        answer: string | null;
        updated_at: string;
        exam_sittings: { student_id: string };
      }>(
        (from, to) =>
          d
            .from("exam_responses")
            .select("question_id, answer, updated_at, exam_sittings!inner(student_id)")
            .in("question_id", part)
            .eq("is_correct", false)
            .in("exam_sittings.student_id", mates)
            .gte("updated_at", since)
            .order("sitting_id")
            .order("question_id")
            .range(from, to),
        "classmates' exam answers"
      ),
      // every student's wrong answers to these questions, to know how popular each one is; all of
      // them, as a cut list would make a popular trap look rare
      pages<{ question_id: string; student_answer: string }>(
        (from, to) =>
          d
            .from("quiz_run_responses")
            .select("question_id, student_answer")
            .in("question_id", part)
            .eq("is_correct", false)
            .order("id")
            .range(from, to),
        "everyone's wrong answers",
        200_000
      ),
    ]);
    for (const w of everyone) {
      const counts = wrongs.get(w.question_id) ?? new Map<string, number>();
      counts.set(norm(w.student_answer), (counts.get(norm(w.student_answer)) ?? 0) + 1);
      wrongs.set(w.question_id, counts);
    }
    for (const r of runs)
      out.push({
        id: r.quiz_runs.student_id,
        classmate: nameOf.get(r.quiz_runs.student_id) ?? "a classmate",
        questionId: r.question_id,
        answer: r.student_answer,
        at: Date.parse(r.answered_at),
        share: null,
      });
    for (const e of exams)
      if (e.answer)
        out.push({
          id: e.exam_sittings.student_id,
          classmate: nameOf.get(e.exam_sittings.student_id) ?? "a classmate",
          questionId: e.question_id,
          answer: e.answer,
          at: Date.parse(e.updated_at),
          share: null,
        });
  }
  for (const m of out) {
    const counts = wrongs.get(m.questionId);
    const total = counts ? [...counts.values()].reduce((s, n) => s + n, 0) : 0;
    m.share = total >= KNOWN ? (counts!.get(norm(m.answer)) ?? 0) / total : null;
  }
  return out;
}
