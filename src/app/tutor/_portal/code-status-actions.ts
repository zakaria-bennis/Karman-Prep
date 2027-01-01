"use server";

// An outside tutor's status (CodeStatus.tsx): sent to the parents, or kept once they have sent it from
// their own email, so the student's page shows what the parents were told. Every action reads the tutor
// again, checks the student is on their code and their plan is active (code-student.ts), and validates its
// input. Its words are written elsewhere: from Zoom's transcript once (own-status.ts), else the draft. An
// email goes only to the one address the tutor saved for this student, from Karman's sender with the
// tutor's name on it and their address to reply to.
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { EMAIL_ON, FROM, resend } from "@/lib/integrations/resend/client";
import { takeAsk } from "@/lib/question-ask/limit";
import { createAdminClient } from "@/lib/supabase/server";
import { isTimeZone } from "@/lib/parent/daily-email-schedule";
import type { TutorCaller } from "@/lib/tutor-portal/access";
import { codeStudent } from "@/lib/tutor-portal/code-student";
import { ownSessionById } from "@/lib/tutor-portal/own-sessions";
import { firstNameOr } from "@/lib/tutor-portal/person-name";
import { statusSubject } from "@/lib/tutor-portal/status";
import {
  keepOwnDraft,
  markOwnStatusSent,
  ownStatusEmailed,
  reopenOwnStatus,
  untold,
} from "@/lib/tutor-portal/own-status-kept";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { OwnDraft, OwnSent } from "@/lib/tutor-portal/types";
import type { Done } from "./actions";

/** Statuses a tutor may send in a day. */
const SENT_A_DAY = 40;
/** Saved addresses a tutor may change in a day; one after the student left the code and joined again is a change. */
const CHANGED_A_DAY = 5;
/** Students' first addresses a tutor may save in a day: 40 new families take three days. */
const NEW_A_DAY = 15;

const studentClerkId = z.string().min(1).max(64);
const text = z.string().trim().min(1).max(3800);
/** The session it is about, when it is one on their Schedule. */
const sessionId = z.string().uuid().optional();
const how = z.enum(["mail", "copy"]);
const keepInput = z.object({ studentClerkId, text, sessionId, how });
const SKILLS = new Set(SKILLS72.map((k) => k.name));
/** The open page that saves a draft, and its how-manieth save. */
const mark = z.object({ by: z.string().uuid(), n: z.number().int().min(0) });
/** With no session it is only the note that the parents were told. */
const reopenInput = z.object({ studentClerkId, text, sessionId, mark });
const draftInput = z.object({
  studentClerkId,
  sessionId: z.string().uuid(),
  mark,
  /** The save the page opened with, or was shown since. */
  seen: mark.nullable(),
  text: z.string().max(3800).nullable(),
  /** Whatever is ticked or named, the words are kept. */
  homework: z
    .array(z.string())
    .transform((all) => all.filter((x) => SKILLS.has(x)))
    .nullable()
    .catch(null),
});
const sendInput = z.object({
  studentClerkId,
  text,
  sessionId,
  /** When it was, for one that is not on their Schedule. */
  start: z.string().datetime().optional().catch(undefined),
  zone: z.string().refine(isTimeZone).optional().catch(undefined),
  email: z.string().trim().toLowerCase().email().max(254),
});
const SENT_ALREADY = "This status has already been sent.";
const MISSED =
  "This session is marked as missed, so nothing was sent. If they did come, press They did come first.";
const NOT_KEPT = "It wasn't kept here. The copy you have is fine.";
const NOT_NOW = "It couldn't be sent just now. Open it in your own email instead.";
const db = () => createAdminClient() as unknown as SupabaseClient;

/** "Maya Status (11/29)": their name as it is here, and the day of the session, else the day picked. */
async function subjectOf(
  who: { caller: TutorCaller; studentUserId: string },
  about: Pick<z.infer<typeof sendInput>, "sessionId" | "start" | "zone">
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

/** Kept once, however many ways it went out. */
async function keep(tutorUserId: string, studentUserId: string, body: string): Promise<boolean> {
  const { data: last } = await db()
    .from("parent_session_notes")
    .select("body")
    .eq("tutor_user_id", tutorUserId)
    .eq("student_user_id", studentUserId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if ((last as { body: string } | null)?.body === body) return true;
  const { error } = await db()
    .from("parent_session_notes")
    .insert({ student_user_id: studentUserId, tutor_user_id: tutorUserId, body });
  if (error) return false;
  // the plan was for this session: the next one starts from what is worth teaching then
  await db()
    .from("tutor_session_plans")
    .delete()
    .eq("tutor_user_id", tutorUserId)
    .eq("student_user_id", studentUserId);
  return true;
}

export async function actionKeepCodeStatus(raw: z.infer<typeof keepInput>): Promise<Done> {
  const parsed = keepInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That status is empty, or too long to keep." };
  const who = await codeStudent(parsed.data.studentClerkId);
  if (typeof who === "string") return { ok: false, error: who };
  const { sessionId: id, text: words } = parsed.data;
  // from a page left open since another one emailed it: these are not the words the parents have
  if (id) {
    const emailed = await ownStatusEmailed(
      { tutorUserId: who.caller.userId, studentUserId: who.studentUserId },
      id
    ).catch(() => null);
    if (emailed === "missed") return { ok: false, error: MISSED };
    if (emailed !== false) return { ok: false, error: emailed ? SENT_ALREADY : NOT_KEPT };
    if (!(await markOwnStatusSent(who.caller.userId, id, words, parsed.data.how)))
      return { ok: false, error: NOT_KEPT };
  }
  if (!(await keep(who.caller.userId, who.studentUserId, words)))
    return { ok: false, error: NOT_KEPT };
  return { ok: true, value: undefined };
}

/** The tutor's changes to a status they have not sent, kept as they type. The value is null once they are kept; else
 *  the words another page saved since, which stay, what went out if it has gone, or that it was marked as missed. */
export async function actionKeepCodeDraft(
  raw: z.infer<typeof draftInput>
): Promise<Done<{ newer: OwnDraft } | { sent: OwnSent } | { missed: true } | null>> {
  const unkept = "Your changes weren't kept. Try again.";
  const parsed = draftInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: unkept };
  const who = await codeStudent(parsed.data.studentClerkId);
  if (typeof who === "string") return { ok: false, error: who };
  const { sessionId: id, text: words, homework } = parsed.data;
  const kept = await keepOwnDraft(
    { tutorUserId: who.caller.userId, studentUserId: who.studentUserId },
    id,
    { text: words, homework },
    parsed.data.mark,
    parsed.data.seen
  );
  if (kept === "missed") return { ok: true, value: { missed: true } };
  if (kept === "failed") return { ok: false, error: unkept };
  return { ok: true, value: kept === "kept" ? null : kept };
}

/** They copied it, or opened it in their own email, and never sent it: it is one to send again. */
export async function actionReopenCodeStatus(raw: z.infer<typeof reopenInput>): Promise<Done> {
  const parsed = reopenInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That session wasn't found." };
  const who = await codeStudent(parsed.data.studentClerkId);
  if (typeof who === "string") return { ok: false, error: who };
  const { sessionId: id, text: words, mark: by } = parsed.data;
  const of = { tutorUserId: who.caller.userId, studentUserId: who.studentUserId };
  const open = await (id ? reopenOwnStatus(of, id, by) : untold(of, words)).catch(() => false);
  return open
    ? { ok: true, value: undefined }
    : { ok: false, error: "That didn't save. Try again." };
}

export async function actionSendCodeStatus(raw: z.infer<typeof sendInput>): Promise<Done> {
  const parsed = sendInput.safeParse(raw);
  if (!parsed.success)
    return {
      ok: false,
      error: "Check the parents' email address, and that the status isn't empty.",
    };
  if (!EMAIL_ON) return { ok: false, error: "Email is off here. Open it in your own email." };
  const { studentClerkId: student, email, text: body } = parsed.data;
  const who = await codeStudent(student);
  if (typeof who === "string") return { ok: false, error: who };
  const { caller, studentUserId } = who;
  // from another tab, or a page left open
  if (parsed.data.sessionId) {
    const emailed = await ownStatusEmailed(
      { tutorUserId: caller.userId, studentUserId },
      parsed.data.sessionId
    ).catch(() => null);
    if (emailed === "missed") return { ok: false, error: MISSED };
    if (emailed !== false) return { ok: false, error: emailed ? SENT_ALREADY : NOT_NOW };
  }
  const taken = await takeAsk(`status-sent:${caller.clerkId}`, SENT_A_DAY);
  if (!taken.ok) return { ok: false, error: NOT_NOW };
  const { data: saved, error: unread } = await db()
    .from("tutor_affiliate_redemptions")
    .select("parent_email")
    .eq("student_user_id", studentUserId)
    .not("parent_email", "is", null)
    // the one they are on now, else the last one they left
    .order("removed_at", { ascending: false, nullsFirst: true })
    .limit(1)
    .maybeSingle();
  const had = (saved as { parent_email: string } | null)?.parent_email;
  const room = async () =>
    had === email ||
    (had
      ? await takeAsk(`status-address:${caller.clerkId}`, CHANGED_A_DAY)
      : await takeAsk(`status-new-address:${caller.clerkId}`, NEW_A_DAY)
    ).ok;
  if (unread || !(await room())) {
    await taken.giveBack();
    return {
      ok: false,
      error: unread
        ? NOT_NOW
        : `You've ${had ? "changed a lot of" : "added a lot of new"} addresses today. Open it in your own email instead.`,
    };
  }
  await db()
    .from("tutor_affiliate_redemptions")
    .update({ parent_email: email })
    .eq("student_user_id", studentUserId)
    .is("removed_at", null);
  const id = parsed.data.sessionId;
  const subject = await subjectOf(who, parsed.data);
  // about no session, the same words to the same address are the same email
  const same = JSON.stringify([caller.userId, studentUserId, email, subject, body]);
  const once = id ?? createHash("sha256").update(same).digest("hex");
  const sent = await resend.emails
    .send(
      {
        from: `${caller.name.replace(/[<>",\r\n]/g, "")} via Karman <${FROM}>`,
        to: [email],
        subject: subject.replace(/[\r\n]+/g, " "),
        text: body,
        ...(caller.email ? { replyTo: caller.email } : {}),
      },
      // two pages pressing Send at once: the provider takes one of them
      { idempotencyKey: `own-status:${once}` }
    )
    .catch((e: unknown) => ({ data: null, error: { name: "", message: String(e) } }));
  if (!sent.data?.id) {
    await taken.giveBack();
    // other words went out under its name, and it wasn't marked: it is now, so it can't go again tomorrow
    if (id && sent.error?.name === "invalid_idempotent_request") {
      await markOwnStatusSent(caller.userId, id, null, "karman").catch(() => false);
      return { ok: false, error: SENT_ALREADY };
    }
    if (sent.error?.name === "concurrent_idempotent_requests")
      return { ok: false, error: "Another page is sending this status now." };
    return { ok: false, error: "It didn't send. Try again, or open it in your own email." };
  }
  if (id) {
    const mark = () => markOwnStatusSent(caller.userId, id, body, "karman").catch(() => false);
    if (!(await mark()) && !(await mark())) console.error("[tutor] a sent status was not marked");
  }
  await keep(caller.userId, studentUserId, body);
  return { ok: true, value: undefined };
}
