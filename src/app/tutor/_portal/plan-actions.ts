"use server";

// Next lesson: the tutor's plan, saved per tutor and student (or class). The action reads the tutor
// again, checks they teach this student or lead this class, and validates its input with Zod.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { leadsClass, tutorWriter, userIdOf } from "@/lib/tutor-portal/access";
import { whyNot } from "@/lib/tutor-portal/code-student";
import { PLAN_KEEP } from "@/lib/tutor-portal/brief";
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
    items: z.array(item).max(PLAN_KEEP),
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
    const no = await whyNot(caller, studentClerkId);
    if (no) return { ok: false, error: no };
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
