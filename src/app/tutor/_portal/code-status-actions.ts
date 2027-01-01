"use server";

// An outside tutor's status (CodeStatus.tsx): sent to the parents, or kept once they have sent it from
// their own email, so the student's page shows what the parents were told. Every action reads the tutor
// again, checks the student is on their code and their plan is active (code-student.ts), and validates its
// input. Its words are written elsewhere: from Zoom's transcript once (own-status.ts), else the draft. An
// email goes only to the one address the tutor saved for this student, from Karman's sender with the
// tutor's name on it and their address to reply to.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { EMAIL_ON } from "@/lib/integrations/resend/client";
import { takeAsk } from "@/lib/question-ask/limit";
import { createAdminClient } from "@/lib/supabase/server";
import { isTimeZone } from "@/lib/parent/daily-email-schedule";
import { codeStudent } from "@/lib/tutor-portal/code-student";
import { rowId } from "@/lib/tutor-portal/give";
import {
  keepOwnDraft,
  markOwnStatusSent,
  noteId,
  ownStatusEmailed,
  reopenOwnStatus,
  untold,
} from "@/lib/tutor-portal/own-status-kept";
import {
  addressRefused,
  mailParents,
  NOT_NOW,
  saveAddress,
  SENT_A_DAY,
  subjectOf,
} from "@/lib/tutor-portal/own-status-mail";
import { NOT_YET } from "@/lib/tutor-portal/code-status";
import { correctOwnTime, ownSessions } from "@/lib/tutor-portal/own-sessions";
import { saysNext } from "@/lib/tutor-portal/status";
import { changedNext, NEXT_CHANGED } from "@/lib/tutor-portal/status-due";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { OwnDraft, OwnSent } from "@/lib/tutor-portal/types";
import type { Done } from "./actions";
import { homeworkWith, type HomeworkDone } from "./homework-with";

const studentClerkId = z.string().min(1).max(64);
const text = z.string().trim().min(1).max(3800);
/** The session it is about, when it is one on their Schedule. */
const sessionId = z.string().uuid().optional();
const how = z.enum(["mail", "copy"]);
/** When it was, as the letter says: a session on the Schedule is put right to it, and one that is not has it alone. */
const start = z.string().datetime().optional().catch(undefined);
const minutes = z.number().int().min(15).max(240).optional().catch(undefined);
const keepInput = z.object({ studentClerkId, text, sessionId, how, start, minutes });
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
  ...{ start, minutes },
  zone: z.string().refine(isTimeZone).optional().catch(undefined),
  email: z.string().trim().toLowerCase().email().max(254),
  /** What the email names, set with it. */
  homework: z
    .object({
      skillIds: z.array(z.string().min(1).max(80)).min(1).max(3),
      dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    })
    .optional(),
});
const SENT_ALREADY = "This status has already been sent.";
/** The provider's answer was lost. Pressed again, it still goes once. */
const UNSURE = "We couldn't tell if it was sent. Press Send again: the parents get it only once.";
const MISSED =
  "This session is marked as missed, so nothing was sent. If they did come, press They did come first.";
const NOT_KEPT = "It wasn't kept here. The copy you have is fine.";
const NOT_ON_SCHEDULE = "The next session isn't on your Schedule. Add it there, or send without it.";
const NO_TIME = "The session's day and time weren't saved, so nothing was sent. Try again.";

/** Why the status can't go with the time it gives, or null once the Schedule says the same. */
async function timeStands(
  tutorUserId: string,
  of: { sessionId?: string; start?: string; minutes?: number }
): Promise<string | null> {
  if (of.start && Date.parse(of.start) > Date.now()) return NOT_YET;
  if (!of.sessionId || !of.start || !of.minutes) return null;
  const was = { start: of.start, minutes: of.minutes };
  return (await correctOwnTime(tutorUserId, of.sessionId, was)) ? null : NO_TIME;
}
const db = () => createAdminClient() as unknown as SupabaseClient;

/** Kept once, however many ways it went out: the parents' page and their daily report show every note. Other words for
 *  the same session take the place of its first ones. */
async function keep(
  tutorUserId: string,
  studentUserId: string,
  body: string,
  session: string | undefined
): Promise<boolean> {
  const id = noteId({ tutorUserId, studentUserId }, body, session);
  const notes = () => db().from("parent_session_notes");
  const { data: had } = await notes().select("body").eq("id", id).maybeSingle();
  if ((had as { body: string } | null)?.body === body) return true;
  const { error } = await notes().upsert(
    {
      ...{ id, student_user_id: studentUserId, tutor_user_id: tutorUserId, body },
      created_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );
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
  const of = { tutorUserId: who.caller.userId, studentUserId: who.studentUserId };
  // from a page left open since another one emailed it: these are not the words the parents have
  if (id) {
    const emailed = await ownStatusEmailed(of, id).catch(() => null);
    if (emailed === "missed") return { ok: false, error: MISSED };
    if (emailed !== false) return { ok: false, error: emailed ? SENT_ALREADY : NOT_KEPT };
    if (await timeStands(who.caller.userId, parsed.data)) return { ok: false, error: NOT_KEPT };
    if (!(await markOwnStatusSent(who.caller.userId, id, words, parsed.data.how)))
      return { ok: false, error: NOT_KEPT };
  }
  if (!(await keep(who.caller.userId, who.studentUserId, words, id)))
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

export async function actionSendCodeStatus(raw: z.infer<typeof sendInput>): Promise<
  | Done<HomeworkDone | null>
  /** `right`: the next session in the words was no more. Nothing went, and these are the words put right. */
  | { ok: false; error: string; right?: string }
> {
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
  // the parents are never told of a next session that was moved or canceled since the words were written
  if (saysNext(body)) {
    const now = Date.now();
    const all = await ownSessions(caller.userId, [studentUserId]).catch(() => null);
    if (!all) return { ok: false, error: NOT_NOW };
    // neither the session the status is about nor one that has begun is the next one
    const ahead = all.filter((s) => s.id !== parsed.data.sessionId && !s.missed);
    const next = ahead.find((s) => Date.parse(s.start) > now);
    // it may be a true one: the tutor's words stay as they are
    if (!next) return { ok: false, error: NOT_ON_SCHEDULE };
    const zone = parsed.data.zone ?? caller.zone;
    const due = parsed.data.homework?.dueOn;
    const right = changedNext(body, next, { zone, tutorZone: zone, due });
    if (right) return { ok: false, error: NEXT_CHANGED, right: right.text };
  }
  const taken = await takeAsk(`status-sent:${caller.clerkId}`, SENT_A_DAY);
  if (!taken.ok) return { ok: false, error: NOT_NOW };
  const refused = await addressRefused(who, email);
  if (refused) {
    await taken.giveBack();
    return { ok: false, error: refused };
  }
  const id = parsed.data.sessionId;
  const wrong = await timeStands(caller.userId, parsed.data);
  if (wrong) {
    await taken.giveBack();
    return { ok: false, error: wrong };
  }
  const subject = await subjectOf(who, parsed.data);
  // about no session, the same words to the same address are the same email
  const once = id ?? rowId([caller.userId, studentUserId, email, subject, body]);
  const homework = homeworkWith(
    caller.userId,
    { id: studentUserId, clerkId: student },
    parsed.data.homework,
    once
  );
  const unset = await homework.set();
  if (unset) {
    await taken.giveBack();
    return { ok: false, error: unset };
  }
  // two pages pressing Send at once: the provider takes one of them. A corrected address is another email
  const mail = { email, subject, text: body, once: rowId([once, email]) };
  const sent = await mailParents(caller, mail);
  if (!sent.data?.id) {
    await taken.giveBack();
    if (sent.lost) return { ok: false, error: UNSURE };
    // other words went out under its name, and it wasn't marked: it is now, so it can't go again tomorrow. Its homework
    // stays, as the email that went names it
    if (id && sent.error?.name === "invalid_idempotent_request") {
      await markOwnStatusSent(caller.userId, id, null, "karman").catch(() => false);
      return { ok: false, error: SENT_ALREADY };
    }
    if (sent.error?.name === "concurrent_idempotent_requests")
      return { ok: false, error: "Another page is sending this status now." };
    // taken back only when no page's email went
    const of = { tutorUserId: caller.userId, studentUserId };
    if (!id || (await ownStatusEmailed(of, id).catch(() => null)) === false) await homework.undo();
    return { ok: false, error: "It didn't send. Try again, or open it in your own email." };
  }
  await saveAddress(studentUserId, email);
  if (id) {
    const mark = () => markOwnStatusSent(caller.userId, id, body, "karman").catch(() => false);
    if (!(await mark()) && !(await mark())) console.error("[tutor] a sent status was not marked");
  }
  await keep(caller.userId, studentUserId, body, id);
  return { ok: true, value: homework.done() };
}
