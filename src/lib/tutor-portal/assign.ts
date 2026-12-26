// Reads the tutor's Assign screen (assign-view.ts). Server only; the caller has already checked the
// tutor may see every student passed in. Each student is read with the student portal's own loader,
// so the scores and weak spots here are the ones the student sees.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { getPlan, PLAN_ENTITLEMENTS } from "@/lib/plans";
import { examOrder, isPlacement } from "@/lib/exams/placement";
import { examsOnPlan } from "@/lib/exams/plan-exams";
import { formNumbers } from "@/lib/exams/store";
import { nextExam, tutorPick } from "@/lib/exams/tutor-pick";
import { loadOfficialStarts } from "@/lib/guarantee/official-start";
import { loadStudentSummary } from "@/lib/portal/student-summary";
import { finishedAt } from "./homework-done";
import { groupOf, weakSpots, type AssignStudent, type AssignView } from "./assign-view";

/** Most students read one by one: a full class, or every seat of a tutor plan (offer.ts maxStudents). */
export const ASSIGN_MAX = 40;

const db = () => createAdminClient() as unknown as SupabaseClient;

async function rows<T>(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  try {
    const { data, error } = await q;
    return error || !data ? [] : (data as T[]);
  } catch {
    return [];
  }
}

export interface AssignPerson {
  id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
}

/** The people of a class, or the people behind a list of Clerk ids. */
export async function assignPeople(
  by: { cohortId: string } | { clerkIds: readonly string[] }
): Promise<AssignPerson[]> {
  const d = db();
  const columns = "id, clerk_id, first_name, last_name";
  if ("clerkIds" in by) {
    if (by.clerkIds.length === 0) return [];
    return rows<AssignPerson>(
      d
        .from("users")
        .select(columns)
        .in("clerk_id", [...by.clerkIds])
    );
  }
  const members = await rows<{ user_id: string }>(
    d.from("cohort_members").select("user_id").eq("cohort_id", by.cohortId).is("left_at", null)
  );
  if (members.length === 0) return [];
  return rows<AssignPerson>(
    d
      .from("users")
      .select(columns)
      .in(
        "id",
        members.map((m) => m.user_id)
      )
  );
}

/** The plan's limit on numbered exams. A plan that cannot be read counts as Free: nothing is offered
 *  that the student could not start. */
const limitOf = (clerkId: string) =>
  getPlan(clerkId).then(
    (plan) => plan.entitlements.fullLengthTestLimit,
    () => PLAN_ENTITLEMENTS.free.fullLengthTestLimit
  );

export async function loadAssignView(
  people: readonly AssignPerson[],
  group: boolean
): Promise<AssignView> {
  const d = db();
  const list = [...people]
    .sort((a, b) => (a.first_name ?? "").localeCompare(b.first_name ?? ""))
    .slice(0, ASSIGN_MAX);
  const forms = examOrder(await formNumbers()).filter((form) => !isPlacement(form));
  if (list.length === 0) return { forms, students: [], group: group ? groupOf([], forms) : null };
  const clerkIds = list.map((p) => p.clerk_id);
  const userIds = list.map((p) => p.id);
  const [summaries, starts, limits, sittings, homework, runs] = await Promise.all([
    Promise.all(clerkIds.map((id) => loadStudentSummary(id).catch(() => null))),
    loadOfficialStarts(d, clerkIds),
    Promise.all(clerkIds.map(limitOf)),
    rows<{ student_id: string; form: number; completed_at: string | null }>(
      d.from("exam_sittings").select("student_id, form, completed_at").in("student_id", clerkIds)
    ),
    rows<{
      id: string;
      student_user_id: string;
      title: string;
      due_on: string | null;
      kind: string;
      target_id: string | null;
      exam_form: number | null;
      created_at: string;
    }>(
      d
        .from("tutor_homework")
        .select("id, student_user_id, title, due_on, kind, target_id, exam_form, created_at")
        .in("student_user_id", userIds)
        .eq("status", "assigned")
        .order("due_on")
        .limit(600)
    ),
    rows<{ student_id: string; scope: string | null; completed_at: string | null }>(
      d
        .from("quiz_runs")
        .select("student_id, scope, completed_at")
        .in("student_id", clerkIds)
        .like("scope", "set72:%")
        .not("completed_at", "is", null)
        .limit(2000)
    ),
  ]);

  const students = list.map((p, i): AssignStudent & { lastAt: string | null } => {
    const sum = summaries[i];
    const name = [p.first_name, p.last_name].filter(Boolean).join(" ") || "Student";
    const sat = sittings.filter((x) => x.student_id === p.clerk_id);
    const done = sat
      .filter((x) => x.completed_at)
      .sort((a, b) => (a.completed_at ?? "").localeCompare(b.completed_at ?? ""));
    const taken = sat.map((x) => x.form).filter((form) => !isPlacement(form));
    const mine = homework.filter((h) => h.student_user_id === p.id);
    const myRuns = runs.filter((r) => r.student_id === p.clerk_id);
    const onPlan = examsOnPlan(forms, limits[i]);
    const pick = tutorPick(mine, forms, taken);
    const exams = sum?.data.student.exams ?? [];
    const official = starts.get(p.clerk_id);
    return {
      id: p.id,
      clerkId: p.clerk_id,
      name,
      first: p.first_name || name,
      last: sum?.lastExam ? { total: sum.lastExam.total, form: done.at(-1)?.form ?? null } : null,
      lastAt: sum?.lastExam?.completedAt ?? null,
      start: official?.start?.score ?? exams[0]?.score ?? null,
      weak: sum
        ? weakSpots({
            reinforce: sum.lastExam?.reinforce ?? [],
            weakest: sum.weakest,
          })
        : [],
      weakFrom: sum?.lastExam?.reinforce?.length ? (done.at(-1)?.form ?? null) : null,
      taken,
      locked: forms.filter((form) => !onPlan.has(form)),
      next: nextExam(
        forms.filter((form) => onPlan.has(form)),
        taken,
        pick
      ),
      open: mine
        .filter((h) => !finishedAt(h, myRuns))
        .map((h) => ({ id: h.id, title: h.title, dueOn: h.due_on })),
    };
  });
  return { forms, students, group: group ? groupOf(students, forms) : null };
}
