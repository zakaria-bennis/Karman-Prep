"use server";

// An outside tutor's status (CodeStatus.tsx): written from their notes, sent to the parents, or kept once
// they have sent it from their own email, so the student's page shows what the parents were told. Every
// action reads the tutor again, checks the student is on their code and their plan is active, and
// validates its input. An email goes only to the one address the tutor saved for this student, from
// Karman's sender with the tutor's name on it and their address to reply to.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { EMAIL_ON, FROM, resend } from "@/lib/integrations/resend/client";
import { takeAsk } from "@/lib/question-ask/limit";
import { createAdminClient } from "@/lib/supabase/server";
import { affiliateDeps } from "@/lib/tutor-affiliate/server";
import { resolveAffiliateManagement } from "@/lib/tutor-affiliate/service";
import { tutorWriter, userIdOf, type TutorCaller } from "@/lib/tutor-portal/access";
import { codeStatusInput, MOST_HOMEWORK, MOST_TAUGHT } from "@/lib/tutor-portal/code-status";
import { writeStatus } from "@/lib/tutor-portal/status-ai";
import { loadStudentView } from "@/lib/tutor-portal/student";
import type { Done } from "./actions";

/** Statuses a tutor may have written from notes in a day (each costs a few cents), and sent. */
const WRITTEN_A_DAY = 20;
const SENT_A_DAY = 40;

const studentClerkId = z.string().min(1).max(64);
const text = z.string().trim().min(1).max(3800);
const keepInput = z.object({ studentClerkId, text });
const sendInput = z.object({
  studentClerkId,
  text,
  subject: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
});
const writeInput = z.object({
  studentClerkId,
  start: z.string().datetime(),
  minutes: z.number().int().min(15).max(240),
  zone: z.string().min(1).max(64),
  taught: z.array(z.string().max(80)).max(MOST_TAUGHT),
  homework: z.array(z.string().max(80)).max(MOST_HOMEWORK),
  notes: z.string().trim().min(1).max(60_000),
});

const db = () => createAdminClient() as unknown as SupabaseClient;

/** The tutor and their student, or why not. */
async function mine(
  clerkId: string
): Promise<{ caller: TutorCaller; studentUserId: string } | string> {
  const caller = await tutorWriter();
  if (typeof caller === "string") return caller;
  const rights = await resolveAffiliateManagement(affiliateDeps, {
    actorClerkId: caller.clerkId,
    studentClerkId: clerkId,
  });
  if (caller.kind !== "affiliate" || !rights.allowed) return "This student isn't on your code.";
  if (!rights.capabilities.has("assign")) return "Your tutor plan isn't active.";
  const studentUserId = await userIdOf(clerkId);
  return studentUserId ? { caller, studentUserId } : "That student wasn't found.";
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
  return !error;
}

export async function actionKeepCodeStatus(raw: z.infer<typeof keepInput>): Promise<Done> {
  const parsed = keepInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That status is empty, or too long to keep." };
  const who = await mine(parsed.data.studentClerkId);
  if (typeof who === "string") return { ok: false, error: who };
  return (await keep(who.caller.userId, who.studentUserId, parsed.data.text))
    ? { ok: true, value: undefined }
    : { ok: false, error: "It wasn't kept here. The copy you have is fine." };
}

/** Writes the status from the tutor's notes and the student's own record. */
export async function actionWriteCodeStatus(
  raw: z.infer<typeof writeInput>
): Promise<Done<string>> {
  const parsed = writeInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Add a few notes first." };
  const { studentClerkId: student, notes, ...at } = parsed.data;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: at.zone });
  } catch {
    return { ok: false, error: "Add a few notes first." };
  }
  const who = await mine(student);
  if (typeof who === "string") return { ok: false, error: who };
  const view = await loadStudentView(who.caller, student);
  if (!view) return { ok: false, error: "That student wasn't found." };
  const taken = await takeAsk(`status-written:${who.caller.clerkId}`, WRITTEN_A_DAY);
  if (!taken.ok)
    return {
      ok: false,
      error:
        taken.why === "limit"
          ? `That's ${WRITTEN_A_DAY} today, the most in a day. You can still edit the draft.`
          : "It couldn't be written just now. The draft is still here.",
    };
  const status = await writeStatus(codeStatusInput(view, at, who.caller.name), notes);
  if (status) return { ok: true, value: status.text };
  await taken.giveBack();
  return { ok: false, error: "It couldn't be written just now. The draft is still here." };
}

export async function actionSendCodeStatus(raw: z.infer<typeof sendInput>): Promise<Done> {
  const parsed = sendInput.safeParse(raw);
  if (!parsed.success)
    return {
      ok: false,
      error: "Check the parents' email address, and that the status isn't empty.",
    };
  if (!EMAIL_ON) return { ok: false, error: "Email is off here. Open it in your own email." };
  const { studentClerkId: student, email, subject, text: body } = parsed.data;
  const who = await mine(student);
  if (typeof who === "string") return { ok: false, error: who };
  const { caller, studentUserId } = who;
  const taken = await takeAsk(`status-sent:${caller.clerkId}`, SENT_A_DAY);
  if (!taken.ok)
    return { ok: false, error: "It couldn't be sent just now. Open it in your own email instead." };
  await db()
    .from("tutor_affiliate_redemptions")
    .update({ parent_email: email })
    .eq("student_user_id", studentUserId)
    .is("removed_at", null);
  const sent = await resend.emails
    .send({
      from: `${caller.name.replace(/[<>",\r\n]/g, "")} via Karman <${FROM}>`,
      to: [email],
      subject: subject.replace(/[\r\n]+/g, " "),
      text: body,
      ...(caller.email ? { replyTo: caller.email } : {}),
    })
    .catch((e: unknown) => ({ data: null, error: { message: String(e) } }));
  if (!sent.data?.id) {
    await taken.giveBack();
    return { ok: false, error: "It didn't send. Try again, or open it in your own email." };
  }
  await keep(caller.userId, studentUserId, body);
  return { ok: true, value: undefined };
}
