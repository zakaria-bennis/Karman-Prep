"use server";

/*
 * Settings, Parent, tutor and class: where the student stands with a tutor's group and their school
 * classes (read when the folder opens), and joining a class with its code. Joining, leaving or
 * dismissing a tutor's group are the tutor code's own actions (src/app/join/actions.ts).
 */
import { affiliateDeps } from "@/lib/tutor-affiliate/server";
import {
  getStudentAffiliateStatus,
  type StudentAffiliateStatus,
} from "@/lib/tutor-affiliate/service";
import { getPlan } from "@/lib/plans";
import { actionSaveName } from "@/lib/portal/settings-actions";
import { joinSchoolClass, type JoinClassResult } from "@/lib/school/join-class";
import { tryCode } from "@/lib/security/code-tries";
import { ownStudent, portalDb, viewedStudent, type Failure } from "./own-student";
import { joinClassSchema, emptySchema } from "./settings-schemas";

export interface PeopleState {
  tutor: StudentAffiliateStatus;
  /** A plan that doesn't come from the tutor's code (their own, their school's): it stays when they leave. */
  otherPlan: boolean;
  /** The school classes the student sits in: "Algebra 2", "Lincoln High". */
  classes: { name: string; school: string | null }[];
}

type School = { name: string; closed_at: string | null };
type SeatRow = {
  class:
    | {
        name: string;
        archived_at: string | null;
        school: School | School[] | null;
      }
    | {
        name: string;
        archived_at: string | null;
        school: School | School[] | null;
      }[]
    | null;
};

const one = <T>(value: T | T[] | null): T | null =>
  Array.isArray(value) ? (value[0] ?? null) : value;

export async function actionPeople(
  input: unknown
): Promise<({ ok: true } & PeopleState) | Failure> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await viewedStudent();
  if (!who.ok) return who;
  try {
    const [tutor, plan, seats] = await Promise.all([
      getStudentAffiliateStatus(affiliateDeps, who.student.clerkId),
      getPlan(who.student.clerkId),
      portalDb()
        .from("school_seats")
        .select(
          "class:school_classes!school_seats_class_id_fkey (name, archived_at, school:schools!school_classes_school_id_fkey (name, closed_at))"
        )
        .eq("student_user_id", who.student.id)
        .is("removed_at", null),
    ]);
    // not read is not "in no class"
    if (seats.error) throw new Error(seats.error.message);
    const classes = ((seats.data ?? []) as SeatRow[]).flatMap((row) => {
      const cls = one(row.class);
      const school = one(cls?.school ?? null);
      if (!cls || cls.archived_at || school?.closed_at) return [];
      return [{ name: cls.name, school: school?.name ?? null }];
    });
    const otherPlan = plan.sources.some((s) => s.kind !== "tutor-affiliate");
    return { ok: true, tutor, otherPlan, classes };
  } catch (e) {
    console.error("[settings] people read failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "This didn't load. Try again in a moment." };
  }
}

/** Joins the class whose code the student typed; the seat gives them Practice from the school. */
export async function actionJoinClass(input: unknown): Promise<JoinClassResult> {
  const parsed = joinClassSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Class codes are six letters and numbers, like LKV3PQ.",
    };
  const who = await ownStudent();
  if (!who.ok) return who;
  // a teacher is never shown an email in place of a name
  if (!who.student.firstName?.trim()) {
    if (!parsed.data.name)
      return {
        ok: false,
        nameless: true,
        error: "Type your name first, so your teacher knows who you are.",
      };
    const named = await actionSaveName(parsed.data.name);
    if (!named.ok) return named;
  }
  try {
    const r = await tryCode(who.student.clerkId, () =>
      joinSchoolClass(who.student, parsed.data.code)
    );
    return "refused" in r ? { ok: false, error: r.refused } : r;
  } catch (e) {
    console.error("[settings] class join failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "We couldn't add you just now. Try again in a moment." };
  }
}
