"use server";

// An outside tutor's status, kept once they have copied it or opened it in their own email, so the
// student's page shows what the parents were told. Karman sends nothing here. The action reads the
// tutor again, checks the student is on their code and their plan is active, and validates its input.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { affiliateDeps } from "@/lib/tutor-affiliate/server";
import { resolveAffiliateManagement } from "@/lib/tutor-affiliate/service";
import { tutorWriter, userIdOf } from "@/lib/tutor-portal/access";
import type { Done } from "./actions";

const input = z.object({
  studentClerkId: z.string().min(1).max(64),
  text: z.string().trim().min(1).max(3800),
});

export async function actionKeepCodeStatus(raw: z.infer<typeof input>): Promise<Done> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That status is empty, or too long to keep." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { studentClerkId, text } = parsed.data;
  const rights = await resolveAffiliateManagement(affiliateDeps, {
    actorClerkId: caller.clerkId,
    studentClerkId,
  });
  if (caller.kind !== "affiliate" || !rights.allowed)
    return { ok: false, error: "This student isn't on your code." };
  if (!rights.capabilities.has("assign"))
    return { ok: false, error: "Your tutor plan isn't active, so this wasn't kept." };
  const studentUserId = await userIdOf(studentClerkId);
  if (!studentUserId) return { ok: false, error: "That student wasn't found." };
  const d = createAdminClient() as unknown as SupabaseClient;
  // copied and then opened in email: one status, kept once
  const { data: last } = await d
    .from("parent_session_notes")
    .select("body")
    .eq("tutor_user_id", caller.userId)
    .eq("student_user_id", studentUserId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if ((last as { body: string } | null)?.body === text) return { ok: true, value: undefined };
  const { error } = await d
    .from("parent_session_notes")
    .insert({ student_user_id: studentUserId, tutor_user_id: caller.userId, body: text });
  return error
    ? { ok: false, error: "It wasn't kept here. The copy you have is fine." }
    : { ok: true, value: undefined };
}
