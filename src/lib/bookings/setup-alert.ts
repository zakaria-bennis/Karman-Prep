// Tells the founder when a student opens Schedule to book and is stopped, because their tutor has no
// booking calendar yet. One email per tutor every 24 hours. It is sent from the student's own booking
// screen (/api/bookings/setup-needed), never from a read of their data: a tutor's status draft also
// reads it, and used to set this off (found 2026-12-21). Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EMAIL_ON, FROM, resend } from "@/lib/integrations/resend/client";
import { sendCheckedEmail } from "@/lib/integrations/resend/send-checked-email";
import { captured } from "@/lib/reserve/notify";
import { claimSetupAlert, releaseSetupAlert } from "@/lib/supabase/queries/cal-oauth";

type Person = { first_name: string | null; last_name: string | null; email: string };
const nameOf = (p: Person | null | undefined) =>
  p ? [p.first_name, p.last_name].filter(Boolean).join(" ").trim() || p.email : null;

/** The words, as plain text: a name typed into a form can run nowhere. */
export function setupAlertText(tutor: string, student: string | null, connected: boolean) {
  return {
    subject: `[Karman] Tutor setup needed: ${tutor}`,
    lines: [
      `${student ?? "A student"} opened Schedule and could not book: ${tutor} has no booking calendar yet.`,
      "",
      connected
        ? `Next step: ask ${tutor} to open Account in the tutor portal and pick their Karman event type.`
        : `Next step: ask ${tutor} to open Account in the tutor portal and press Connect Cal.com.`,
      "",
      "You get at most one of these per tutor every 24 hours.",
    ],
  };
}

/** Sends the alert when this student's tutor has no booking calendar. True only when it went out. A
 *  failed email gives the claim back, so the next student who is stopped tries again. */
export async function alertTutorSetup(db: SupabaseClient, studentUuid: string): Promise<boolean> {
  const { data: link } = await db
    .from("tutor_assignments")
    .select("tutor_user_id")
    .eq("student_user_id", studentUuid)
    .is("ended_at", null)
    .limit(1)
    .maybeSingle();
  const tutorId = (link as { tutor_user_id: string } | null)?.tutor_user_id;
  if (!tutorId) return false;

  const { data } = await db
    .from("users")
    .select("id, first_name, last_name, email, cal_event_type_id, cal_connected_at")
    .in("id", [tutorId, studentUuid]);
  type Row = Person & {
    id: string;
    cal_event_type_id: string | number | null;
    cal_connected_at: string | null;
  };
  const people = (data ?? []) as Row[];
  const tutor = people.find((p) => p.id === tutorId);
  if (!tutor || tutor.cal_event_type_id !== null) return false;

  const to = process.env.ADMIN_NOTIFICATION_EMAIL;
  const { subject, lines } = setupAlertText(
    nameOf(tutor) ?? "Their tutor",
    nameOf(people.find((p) => p.id === studentUuid)),
    !!tutor.cal_connected_at
  );
  if (await captured(subject, lines).catch(() => false)) return true;
  if (!to || !EMAIL_ON) return false;

  const claim = await claimSetupAlert(tutorId);
  if (!claim) return false;
  try {
    await sendCheckedEmail(resend, { from: FROM, to, subject, text: lines.join("\n") });
    return true;
  } catch (e) {
    console.error("[bookings] tutor setup alert failed", e);
    await releaseSetupAlert(tutorId, claim);
    return false;
  }
}
