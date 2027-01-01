// Every student's homework for the tutor's Homework page (homework-list.ts), read together however many students
// there are. Server only; the caller has checked that the tutor may see each one.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExamResult } from "@/lib/exams/result";
import { scoredResult } from "@/lib/exams/scored-result";
import { homeworkScope, MISTAKE_HOMEWORK } from "@/lib/play/mistake-homework";
import { SET_SIZE } from "@/lib/play/mastery";
import { skill72 } from "@/lib/skills/ids72";
import { createAdminClient } from "@/lib/supabase/server";
import type { TutorCaller } from "./access";
import { finishedRun, runsFor } from "./homework-done";
import { seesHomework } from "./homework-seen";
import { itemsOf, type HomeworkFacts, type StudentHomework } from "./homework-list";
import { allPages, chunks, needed } from "./paged";

const db = () => createAdminClient() as unknown as SupabaseClient;

type Row = {
  id: string;
  student_user_id: string;
  assigned_by_user_id: string;
  kind: string;
  target_id: string | null;
  exam_form: number | null;
  title: string;
  due_on: string;
  status: string;
  completed_at: string | null;
  created_at: string;
};
type Run = {
  id: string;
  student_id: string;
  scope: string | null;
  completed_at: string | null;
  right: number | null;
  total: number | null;
};
type Sitting = {
  student_id: string;
  form: number;
  completed_at: string | null;
  result: ExamResult | null;
};
type Person = { id: string; clerk_id: string; time_zone: string | null };

/** Throws when the students or their homework cannot be read: a list cut short would call someone unassigned. */
export async function loadHomeworkList(
  caller: Pick<TutorCaller, "kind" | "userId" | "role" | "zone">,
  clerkIds: readonly string[],
  nowMs = Date.now()
): Promise<StudentHomework[]> {
  if (!clerkIds.length) return [];
  const d = db();
  const ids = [...clerkIds];
  const people = await needed<Person>(() =>
    d.from("users").select("id, clerk_id, time_zone").in("clerk_id", ids)
  );
  if (!people.length) return [];
  const set = await allPages<Row>(
    (from, to) =>
      d
        .from("tutor_homework")
        .select(
          "id, student_user_id, assigned_by_user_id, kind, target_id, exam_form, title, due_on, status, completed_at, created_at"
        )
        .in(
          "student_user_id",
          people.map((p) => p.id)
        )
        .neq("status", "cancelled")
        .order("created_at")
        .order("id")
        .range(from, to),
    { strict: true }
  );
  const rows = set.filter((h) => seesHomework(caller, h));
  const [runs, sittings] = await Promise.all([
    rows.some((r) => r.exam_form === null)
      ? allPages<Run>(
          (from, to) =>
            d
              .from("quiz_runs")
              .select(
                "id, student_id, scope, completed_at, right:result->right, total:result->total"
              )
              .in("student_id", ids)
              .or('scope.like."set72:%",scope.like."review:hw:%"')
              .order("id")
              .range(from, to),
          { strict: true }
        )
      : [],
    rows.some((r) => r.exam_form !== null)
      ? allPages<Sitting>(
          (from, to) =>
            d
              .from("exam_sittings")
              .select("student_id, form, completed_at, result")
              .in("student_id", ids)
              .order("id")
              .range(from, to),
          { strict: true }
        )
      : [],
  ]);
  const runsOf = Map.groupBy(runs, (r) => r.student_id);
  const personOf = new Map(people.map((p) => [p.id, p]));

  /** The run a piece is being done in, or was done in. */
  const runOf = (h: Row): Run | null => {
    const mine = runsOf.get(personOf.get(h.student_user_id)!.clerk_id) ?? [];
    if (h.kind === MISTAKE_HOMEWORK)
      return mine.find((r) => r.scope === homeworkScope(h.id)) ?? null;
    return finishedRun(h, mine) ?? mine.find((r) => !r.completed_at && runsFor(h, r.scope)) ?? null;
  };
  const at = new Map(rows.map((h) => [h.id, runOf(h)]));
  // how far the ones not finished have come
  const begun = [...new Set([...at.values()].flatMap((r) => (r && !r.completed_at ? [r.id] : [])))];
  const answered = new Map<string, number>();
  await Promise.all(
    chunks(begun).map(async (some) => {
      const got = await allPages<{ run_id: string }>((from, to) =>
        d
          .from("quiz_run_responses")
          .select("run_id")
          .in("run_id", some)
          .neq("student_answer", "")
          .order("id")
          .range(from, to)
      );
      for (const a of got) answered.set(a.run_id, (answered.get(a.run_id) ?? 0) + 1);
    })
  );

  const factsOf = (h: Row): HomeworkFacts => {
    const base = {
      id: h.id,
      title: skill72(h.target_id ?? "")?.name ?? h.title,
      dueOn: h.due_on,
      mine: h.assigned_by_user_id === caller.userId || caller.role === "admin",
    };
    if (h.exam_form !== null) {
      const clerk = personOf.get(h.student_user_id)!.clerk_id;
      const sat = sittings.find((x) => x.student_id === clerk && x.form === h.exam_form);
      const total = scoredResult(sat?.result, {
        form: h.exam_form,
        at: sat?.completed_at ?? null,
        where: "tutor homework",
      })?.total;
      return {
        ...base,
        doneAt: h.completed_at,
        score: total ? String(total) : null,
        answered: sat ? 1 : 0,
        of: null,
      };
    }
    const run = at.get(h.id);
    return {
      ...base,
      doneAt: h.completed_at ?? run?.completed_at ?? null,
      score: run?.completed_at && run.total ? `${run.right ?? 0}/${run.total}` : null,
      answered: (run && answered.get(run.id)) ?? 0,
      // a mistake set is as long as what was left to fix when it was begun
      of: h.kind === MISTAKE_HOMEWORK ? null : SET_SIZE,
    };
  };
  const rowsOf = Map.groupBy(rows, (h) => h.student_user_id);
  return people.map((p) => {
    const zone = p.time_zone || caller.zone;
    return {
      clerkId: p.clerk_id,
      zone,
      items: itemsOf((rowsOf.get(p.id) ?? []).map(factsOf), zone, nowMs),
    };
  });
}
