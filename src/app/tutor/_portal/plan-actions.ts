"use server";

// "Teach today" and "Always assign after each session": saved per tutor and student (or class).
// Each action reads the tutor again, checks they teach this student or lead this class, and
// validates its input with Zod.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { leadsClass, mayTeach, tutorWriter, userIdOf } from "@/lib/tutor-portal/access";
import { PLAN_MAX } from "@/lib/tutor-portal/brief";
import type { Done } from "./actions";

const db = () => createAdminClient() as unknown as SupabaseClient;

const item = z.object({
  skill: z.string().trim().min(1).max(120),
  why: z.string().trim().max(120),
  covered: z.boolean(),
});

const planSchema = z
  .object({
    studentClerkId: z.string().min(1).max(64).optional(),
    cohortId: z.string().uuid().optional(),
    items: z.array(item).max(PLAN_MAX),
  })
  .refine((v) => !!v.studentClerkId !== !!v.cohortId);

export async function actionSavePlan(input: z.infer<typeof planSchema>): Promise<Done> {
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That plan didn't save." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { studentClerkId, cohortId, items } = parsed.data;
  const now = new Date().toISOString();
  const d = db();
  if (studentClerkId) {
    if (!(await mayTeach(caller, studentClerkId)))
      return { ok: false, error: "This student isn't one of yours." };
    const studentUserId = await userIdOf(studentClerkId);
    if (!studentUserId) return { ok: false, error: "That student wasn't found." };
    const { data: kept } = await d
      .from("tutor_session_plans")
      .select("id")
      .eq("tutor_user_id", caller.userId)
      .eq("student_user_id", studentUserId)
      .maybeSingle();
    const { error } = kept
      ? await d
          .from("tutor_session_plans")
          .update({ items, updated_at: now })
          .eq("id", (kept as { id: string }).id)
      : await d
          .from("tutor_session_plans")
          .insert({ tutor_user_id: caller.userId, student_user_id: studentUserId, items });
    return error ? { ok: false, error: "That plan didn't save." } : { ok: true, value: undefined };
  }
  if (!(await leadsClass(caller, cohortId!)))
    return { ok: false, error: "This class isn't one of yours." };
  const { data: kept } = await d
    .from("tutor_session_plans")
    .select("id")
    .eq("tutor_user_id", caller.userId)
    .eq("cohort_id", cohortId!)
    .maybeSingle();
  const { error } = kept
    ? await d
        .from("tutor_session_plans")
        .update({ items, updated_at: now })
        .eq("id", (kept as { id: string }).id)
    : await d
        .from("tutor_session_plans")
        .insert({ tutor_user_id: caller.userId, cohort_id: cohortId, items });
  return error ? { ok: false, error: "That plan didn't save." } : { ok: true, value: undefined };
}

const autoSchema = z.object({ studentClerkId: z.string().min(1).max(64), on: z.boolean() });

export async function actionAutoHomework(input: z.infer<typeof autoSchema>): Promise<Done> {
  const parsed = autoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That didn't save." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  if (!(await mayTeach(caller, parsed.data.studentClerkId)))
    return { ok: false, error: "This student isn't one of yours." };
  const studentUserId = await userIdOf(parsed.data.studentClerkId);
  if (!studentUserId) return { ok: false, error: "That student wasn't found." };
  const { error } = await db().from("tutor_student_prefs").upsert({
    tutor_user_id: caller.userId,
    student_user_id: studentUserId,
    auto_homework: parsed.data.on,
    updated_at: new Date().toISOString(),
  });
  return error ? { ok: false, error: "That didn't save." } : { ok: true, value: undefined };
}
