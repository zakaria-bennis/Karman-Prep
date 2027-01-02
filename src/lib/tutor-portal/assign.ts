// Reads the tutor's Assign screen (assign-view.ts). Server only; the caller has already checked the
// tutor may see every student passed in. All of them are read together (assign-read.ts), by the student
// portal's own rules, so the scores and weak spots here are the ones the student sees.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { PLAN_ENTITLEMENTS } from "@/lib/plans";
import { getPlans } from "@/lib/plans/many";
import { examOrder, isPlacement } from "@/lib/exams/placement";
import { examsOnPlan } from "@/lib/exams/plan-exams";
import { formNumbers } from "@/lib/exams/store";
import { nextExam, tutorPick } from "@/lib/exams/tutor-pick";
import { loadOfficialStarts } from "@/lib/guarantee/official-start";
import { currentSkillId } from "@/lib/skills/ids72";
import type { TutorCaller } from "./access";
import { examsOf, weakestOf } from "./assign-read";
import { finishedSets } from "./finished-sets";
import { finishedAt } from "./homework-done";
import { seesHomework } from "./homework-seen";
import { ASSIGN_MAX, groupOf, weakSpots, type AssignStudent, type AssignView } from "./assign-view";
import { allPages, neededOf } from "./paged";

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
  time_zone?: string | null;
}

/** The people of a class, or the people behind a list of Clerk ids. */
export async function assignPeople(
  by: { cohortId: string } | { clerkIds: readonly string[] }
): Promise<AssignPerson[]> {
  const d = db();
  const columns = "id, clerk_id, first_name, last_name, time_zone";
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
  // all of the class or nobody: a part left out would be left without the homework
  return neededOf<AssignPerson>(
    members.map((m) => m.user_id),
    (some) => d.from("users").select(columns).in("id", some)
  ).catch(() => []);
}

export async function loadAssignView(
  caller: TutorCaller,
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
  const [examsBy, weakestBy, starts, plans, homework, runs] = await Promise.all([
    examsOf(d, clerkIds),
    weakestOf(d, clerkIds),
    loadOfficialStarts(d, clerkIds),
    getPlans(clerkIds).catch(() => null),
    allPages<{
      id: string;
      student_user_id: string;
      assigned_by_user_id: string;
      title: string;
      due_on: string | null;
      kind: string;
      target_id: string | null;
      exam_form: number | null;
      created_at: string;
    }>((from, to) =>
      d
        .from("tutor_homework")
        .select(
          "id, student_user_id, assigned_by_user_id, title, due_on, kind, target_id, exam_form, created_at"
        )
        .in("student_user_id", userIds)
        .eq("status", "assigned")
        .order("due_on")
        .order("id")
        .range(from, to)
    ),
    finishedSets(d, clerkIds),
  ]);

  const students = list.map((p): AssignStudent & { lastAt: string | null } => {
    const name = [p.first_name, p.last_name].filter(Boolean).join(" ") || "Student";
    const exams = examsBy.get(p.clerk_id)!;
    const reinforce = exams.last?.reinforce ?? [];
    const taken = exams.taken.filter((form) => !isPlacement(form));
    const mine = homework.filter((h) => h.student_user_id === p.id && seesHomework(caller, h));
    const myRuns = runs.filter((r) => r.student_id === p.clerk_id);
    // a plan that cannot be read counts as Free: nothing is offered that the student could not start
    const plan = plans?.get(p.clerk_id)?.entitlements ?? PLAN_ENTITLEMENTS.free;
    const onPlan = examsOnPlan(forms, plan.fullLengthTestLimit);
    const pick = tutorPick(mine, forms, taken);
    return {
      id: p.id,
      clerkId: p.clerk_id,
      name,
      first: p.first_name || name,
      zone: p.time_zone ?? null,
      last: exams.last ? { total: exams.last.total, form: exams.lastForm } : null,
      lastAt: exams.last?.at ?? null,
      start: starts.get(p.clerk_id)?.start?.score ?? exams.first,
      weak: weakSpots({ reinforce, weakest: weakestBy.get(p.clerk_id) ?? [] }),
      weakFrom: reinforce.length ? exams.lastForm : null,
      taken,
      locked: forms.filter((form) => !onPlan.has(form)),
      next: nextExam(
        forms.filter((form) => onPlan.has(form)),
        taken,
        pick
      ),
      open: mine
        .filter((h) => !finishedAt(h, myRuns))
        .map((h) => ({
          ...{ id: h.id, title: h.title, dueOn: h.due_on },
          ...(h.kind === "skill_practice" &&
            h.target_id && { skillId: currentSkillId(h.target_id) }),
        })),
    };
  });
  return { forms, students, group: group ? groupOf(students, forms) : null };
}
