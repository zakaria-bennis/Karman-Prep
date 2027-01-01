"use server";

// Settling what waits on Today. Things whose own table says when they are dealt with (a claim, a score
// report, a seat, a reported question) go through that action, which checks and writes as it always
// did; a call, a failed payment, a tutor or something broken is marked done in the founder's log. Every
// one leaves a line there, which is what the ring counts. Zod first, then the real admin role.
// Nothing is revalidated here: these pages are read fresh every time, and the screen that pressed asks
// for them again itself. Doing it here would hold the answer until the whole page was drawn.
import { z } from "zod";
import { settleSession } from "@/lib/attendance/decide";
import { keepWhereItIs, moveAsAsked } from "@/lib/bookings/move-asks";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { SETTLED, logAdmin, unsettle } from "@/lib/admin/portal/activity";
import { adminClaims } from "@/lib/pro-guarantee/store";
import { actionReviewReport } from "@/lib/score-reports/actions";
import { failedFor, saidFor } from "@/lib/score-reports/review-words";
import { adb } from "@/lib/admin/portal/db";
import { sendGivenUp } from "@/lib/mail/waiting";
import { CALL_BACK } from "@/lib/marketing/school-call";
import { keepProOpen } from "@/lib/student/keep-pro-open";
import { decideAnswer } from "./ai/actions";
import { resolveStudentReport } from "./bank/reports/actions";
import { putRemixBack } from "./bank/remixes/actions";
import { addNote, placeInClass } from "./people/actions";
import { crmAddNote, crmSetTaskDone } from "./crm/actions";
import { actionApproveScholarship, actionRejectScholarship } from "./scholarship/actions";

export type SettleResult = { ok: true; message?: string } | { ok: false; error: string };
/** `log` is what the log says instead, when the press did not do what its button says. */
type Settled = (SettleResult & { ok: true; log?: string }) | (SettleResult & { ok: false });

const uuid = z.string().uuid("That was not found.");
const subject = z
  .string()
  .regex(
    /^(call|school|payment|tutor|broken|people|remix|term|renewal):[\w@.:+-]{1,150}$/,
    "Unknown row."
  );

const input = z.object({
  /** The row's id, and its name for the log. */
  id: z.string().min(3).max(200),
  title: z.string().trim().max(200),
  how: z.discriminatedUnion("do", [
    z.object({
      do: z.literal("done"),
      /** How it went: kept on the person's card in Leads (a call), or on the tutor's own page. */
      note: z.string().trim().max(2000, "Keep the note under 2,000 letters.").optional(),
      email: z.string().trim().toLowerCase().email().optional(),
      person: uuid.optional(),
    }),
    z.object({
      do: z.literal("approve"),
      claimId: uuid,
      note: z.string().max(2000),
      report: z.string().regex(/^[0-9a-f]{64}$/, "Unknown report."),
    }),
    z.object({ do: z.literal("reject"), claimId: uuid, reason: z.string().max(2000) }),
    z.object({
      do: z.literal("score"),
      reportId: uuid,
      verdict: z.enum(["real", "fake"]),
      shownTotal: z.number().int().nullable(),
    }),
    z.object({ do: z.literal("keep-pro"), userId: uuid, date: z.iso.date("Unknown date.") }),
    z.object({ do: z.literal("move-session"), askId: uuid, to: z.iso.datetime({ offset: true }) }),
    z.object({ do: z.literal("keep-session"), askId: uuid }),
    z.object({
      do: z.literal("decide-session"),
      bookingId: uuid,
      as: z.enum(["held", "missed", "not_held"]),
    }),
    z.object({ do: z.literal("place"), userId: uuid, cohortId: uuid }),
    z.object({
      do: z.literal("answer"),
      reportId: uuid,
      karmanWas: z.enum(["wrong", "right"]),
      words: z.string().max(2000),
    }),
    z.object({ do: z.literal("question"), reportId: uuid }),
    z.object({ do: z.literal("remix-back"), remixId: uuid }),
    z.object({ do: z.literal("send-again"), emailId: uuid }),
    z.object({ do: z.literal("task"), key: z.string().trim().min(3).max(320), taskId: uuid }),
  ]),
});
type How = z.output<typeof input>["how"];

/** What the log says for each, before the row's own name. */
const WORDS: Record<How["do"], string> = {
  done: "Done with",
  approve: "Approved the scholarship claim",
  reject: "Rejected the scholarship claim",
  score: "Checked the score report",
  "keep-pro": "Kept Pro open",
  "move-session": "Moved a session, asked by",
  "keep-session": "Left a session where it is, asked by",
  "decide-session": "Decided a session",
  place: "Placed in a class",
  answer: "Checked an AI answer",
  question: "Dealt with a reported question",
  "remix-back": "Put a remix back",
  "send-again": "Sent again",
  task: "Followed up with",
};

/** Instead of "The tutor isn't paid." when the pay of a session that was not held had left. */
const PAY_LEFT = {
  leaving:
    "The student keeps the hour. The tutor's pay is being paid out at this moment: look in Money, Tutor pay.",
  gone: "The student keeps the hour. The tutor's pay had already gone out: settle it with them.",
};
/** The same for a "done", by the kind of row it was. */
const DONE: Record<string, string> = {
  call: "Called",
  school: "Called",
  payment: "Dealt with the payment",
  tutor: "Told the tutor",
  broken: "Cleared",
  renewal: "Moved the payment",
  term: "Dealt with the school's time",
  people: "Saw",
  remix: "Kept a remix out",
};
const wordsFor = (id: string, how: How["do"], title: string) => {
  const front = how === "done" ? (DONE[id.split(":")[0]] ?? WORDS.done) : WORDS[how];
  // "Called Rebecca Okafor", "Saw 3 new people"; the others name the row after a colon
  return /^(Called|Saw|Done with|Followed up with)$/.test(front)
    ? `${front} ${title}`
    : `${front}: ${title}`;
};

async function calledBack(key: string): Promise<boolean> {
  const { error } = await adb()
    .from("crm_tasks")
    .update({ done_at: new Date().toISOString() })
    .eq("contact_key", key)
    .like("title", `${CALL_BACK}%`)
    .is("done_at", null);
  if (error) console.error("[admin/today] follow-up not closed:", error.message);
  return !error;
}

const UNSENT = {
  over: "That session has changed since, so nothing was sent.",
  off: "That email is off in Emails, so nothing was sent.",
  stopped: "They have stopped these emails since, so nothing was sent.",
};
/** An email the queue gave up on, once more. A no from the email service is said as it was given. */
async function sendAgain(emailId: string): Promise<Settled> {
  const r = await sendGivenUp(emailId);
  if (r === "gone") return { ok: false, error: "It was already sent, or it is waiting to go." };
  if (typeof r !== "string")
    return { ok: false, error: `It did not go. The reason given: ${r.failed}` };
  return r === "sent"
    ? { ok: true, message: "Sent." }
    : { ok: true, message: UNSENT[r], log: "Nothing was sent" };
}

async function work(id: string, how: How, admin: AdminUser): Promise<Settled> {
  switch (how.do) {
    case "done": {
      if (!subject.safeParse(id).success) return { ok: false, error: "Unknown row." };
      // the follow-up made with a school's request is done with the call
      if (id.startsWith("school:") && how.email && !(await calledBack(how.email)))
        return { ok: false, error: "That did not save. Try again in a minute." };
      if (!how.note) return { ok: true };
      if (how.person) return addNote({ userId: how.person, body: how.note });
      return how.email ? crmAddNote({ key: how.email, body: how.note }) : { ok: true };
    }
    case "approve":
      return actionApproveScholarship({
        claimId: how.claimId,
        note: how.note,
        report: how.report,
      });
    case "reject":
      return actionRejectScholarship({ claimId: how.claimId, reason: how.reason });
    case "score": {
      const r = await actionReviewReport({
        id: how.reportId,
        verdict: how.verdict,
        shownTotal: how.shownTotal,
      });
      return r.ok
        ? { ok: true, message: saidFor(how.verdict, r) }
        : { ok: false, error: failedFor(r) };
    }
    case "keep-pro": {
      const { data } = await adb()
        .from("users")
        .select("clerk_id")
        .eq("id", how.userId)
        .maybeSingle();
      const who = data as { clerk_id: string } | null;
      if (!who) return { ok: false, error: "That student was not found." };
      return keepProOpen({ clerkId: who.clerk_id, date: how.date, by: admin.userId });
    }
    case "move-session":
      return moveAsAsked(how.askId, how.to, admin.userId);
    case "keep-session":
      return keepWhereItIs(how.askId);
    case "decide-session":
      try {
        const done = await settleSession(how.bookingId, how.as);
        if (!done) return { ok: false, error: "That one is decided already." };
        return done === true ? { ok: true } : { ok: true, message: PAY_LEFT[done] };
      } catch (e) {
        console.error("[admin] a session was not decided:", (e as Error).message);
        return { ok: false, error: "That did not go through. Try again." };
      }
    case "place":
      return placeInClass({ userId: how.userId, cohortId: how.cohortId });
    case "answer":
      return decideAnswer({ reportId: how.reportId, karmanWas: how.karmanWas, words: how.words });
    case "question":
      return resolveStudentReport({ reportId: how.reportId });
    case "remix-back":
      return putRemixBack({ remixId: how.remixId });
    case "send-again":
      return sendAgain(how.emailId);
    case "task":
      return crmSetTaskDone({ key: how.key, id: how.taskId, done: true });
  }
}

export async function settleNeed(raw: unknown): Promise<SettleResult> {
  const v = input.safeParse(raw);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  let admin: AdminUser;
  try {
    admin = await requireAdmin();
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    throw err;
  }
  const { id, title, how } = v.data;
  const done = await work(id, how, admin);
  if (!done.ok) return done;
  const { log, ...r } = done;
  const kept = await logAdmin(
    admin,
    how.do === "done" ? SETTLED : how.do,
    id,
    log ? `${log}: ${title}` : wordsFor(id, how.do, title)
  );
  // a "done" lives only in the log: if it was not kept, the row would be back on the next visit
  if (how.do === "done" && !kept)
    return { ok: false, error: "That did not save. Try again in a minute." };
  return r;
}

/** Undo: the row comes back to the list. */
export async function unsettleNeed(raw: unknown): Promise<SettleResult> {
  const v = z.object({ id: subject }).safeParse(raw);
  if (!v.success) return { ok: false, error: "Unknown row." };
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "Only admins can do this." };
  }
  if (!(await unsettle(v.data.id))) return { ok: false, error: "That did not go through." };
  return { ok: true };
}

export interface ProClaimToDecide {
  id: string;
  who: string;
}

/** A guarantee claim that still waits, asked for only when he opens the row. */
export async function proClaimToDecide(raw: unknown): Promise<ProClaimToDecide | null> {
  const v = z.object({ claimId: uuid }).safeParse(raw);
  if (!v.success) return null;
  try {
    await requireAdmin();
    const claim = (await adminClaims()).find((c) => c.id === v.data.claimId);
    if (!claim || claim.status !== "submitted") return null;
    return {
      id: claim.id,
      who: claim.studentName ?? claim.email ?? "this student",
    };
  } catch (err) {
    if (!(err instanceof AdminRequiredError)) console.error("[admin] claim:", err);
    return null;
  }
}
