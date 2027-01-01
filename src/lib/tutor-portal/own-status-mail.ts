// An outside tutor's status as an email to the parents: its subject, the address it may go to, and the send itself,
// from Karman's sender with the tutor's name on it and their address to reply to. Server only; a caller here has
// already been checked.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { FROM, resend } from "@/lib/integrations/resend/client";
import { takeAsk } from "@/lib/question-ask/limit";
import { createAdminClient } from "@/lib/supabase/server";
import type { TutorCaller } from "./access";
import { ownSessionById } from "./own-sessions";
import { firstNameOr } from "./person-name";
import { statusSubject } from "./status";

/** Statuses a tutor may send in a day. */
export const SENT_A_DAY = 40;
/** Saved addresses a tutor may change in a day; one after the student left the code and joined again is a change. */
const CHANGED_A_DAY = 5;
/** Students' first addresses a tutor may save in a day: 40 new families take three days. */
const NEW_A_DAY = 15;
export const NOT_NOW = "It couldn't be sent just now. Open it in your own email instead.";

const db = () => createAdminClient() as unknown as SupabaseClient;

interface Who {
  caller: TutorCaller;
  studentUserId: string;
}

/** "Maya Status (11/29)": their name as it is here, and the day of the session, else the day picked. */
export async function subjectOf(
  who: Who,
  about: { sessionId?: string; start?: string; zone?: string }
): Promise<string> {
  const [{ data }, session] = await Promise.all([
    db().from("users").select("first_name").eq("id", who.studentUserId).maybeSingle(),
    about.sessionId ? ownSessionById(who.caller.userId, about.sessionId).catch(() => null) : null,
  ]);
  const start = session?.studentId === who.studentUserId ? session.start : about.start;
  return statusSubject(
    firstNameOr(data as { first_name: string | null } | null, "Student"),
    start ?? new Date().toISOString(),
    about.zone ?? who.caller.zone
  );
}

/** Why a status can't go to this address today, or null. One the tutor has not saved for the student counts. */
export async function addressRefused(who: Who, email: string): Promise<string | null> {
  const { data: saved, error } = await db()
    .from("tutor_affiliate_redemptions")
    .select("parent_email")
    .eq("student_user_id", who.studentUserId)
    .not("parent_email", "is", null)
    // the one they are on now, else the last one they left
    .order("removed_at", { ascending: false, nullsFirst: true })
    .limit(1)
    .maybeSingle();
  if (error) return NOT_NOW;
  const had = (saved as { parent_email: string } | null)?.parent_email;
  if (had === email) return null;
  const room = had
    ? await takeAsk(`status-address:${who.caller.clerkId}`, CHANGED_A_DAY)
    : await takeAsk(`status-new-address:${who.caller.clerkId}`, NEW_A_DAY);
  return room.ok
    ? null
    : `You've ${had ? "changed a lot of" : "added a lot of new"} addresses today. Open it in your own email instead.`;
}

/** The last address a status went to: it is offered for the next, and shown on the one that went there. */
export const saveAddress = (studentUserId: string, email: string) =>
  db()
    .from("tutor_affiliate_redemptions")
    .update({ parent_email: email })
    .eq("student_user_id", studentUserId)
    .is("removed_at", null);

type Letter = { email: string; subject: string; text: string; once: string };
/** The provider never answered, or failed at its end: the email may have gone. */
const LOST = ["", "application_error", "internal_server_error"];
const isLost = (e: { name?: string } | null) => LOST.includes(e?.name ?? "");

/** One email to one address. The same `once` is never sent twice, so one whose answer was lost is asked for once
 *  more. `lost`: it still can't be told whether it went. */
export async function mailParents(caller: TutorCaller, m: Letter) {
  const first = await mailOnce(caller, m);
  if (first.data?.id || !isLost(first.error)) return { ...first, lost: false };
  const again = await mailOnce(caller, m);
  // other words went under its name: that is an answer. Any other refusal says nothing of the first
  const told = again.data?.id || again.error?.name === "invalid_idempotent_request";
  return { ...again, lost: !told };
}

const mailOnce = (caller: TutorCaller, m: Letter) =>
  resend.emails
    .send(
      {
        from: `${caller.name.replace(/[<>",\r\n]/g, "")} via Karman <${FROM}>`,
        to: [m.email],
        subject: m.subject.replace(/[\r\n]+/g, " "),
        text: m.text,
        ...(caller.email ? { replyTo: caller.email } : {}),
      },
      { idempotencyKey: `own-status:${m.once}` }
    )
    .catch((e: unknown) => ({ data: null, error: { name: "", message: String(e) } }));
