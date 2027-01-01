"use server";

// A status an outside tutor has sent, emailed again as it is: the parents' address was wrong, or they never got it
// (SendAgain.tsx). Only words that went out are sent, read here and never from the page; its homework is set already.
import { createHash } from "node:crypto";
import { z } from "zod";
import { EMAIL_ON } from "@/lib/integrations/resend/client";
import { isTimeZone } from "@/lib/parent/daily-email-schedule";
import { takeAsk } from "@/lib/question-ask/limit";
import { codeStudent } from "@/lib/tutor-portal/code-student";
import { goneStatus, sentAgain } from "@/lib/tutor-portal/own-status-kept";
import {
  addressRefused,
  mailParents,
  NOT_NOW,
  saveAddress,
  SENT_A_DAY,
  subjectOf,
} from "@/lib/tutor-portal/own-status-mail";
import type { Done } from "./actions";

const input = z.object({
  studentClerkId: z.string().min(1).max(64),
  /** The session it was about; else the letter is found by its words. */
  sessionId: z.string().uuid().optional(),
  text: z.string().min(1).max(3800),
  zone: z.string().refine(isTimeZone).optional().catch(undefined),
  email: z.string().trim().toLowerCase().email().max(254),
  /** One press and its repeats, until it has gone. */
  press: z.string().uuid(),
});

export async function actionSendStatusAgain(
  raw: z.infer<typeof input>
): Promise<Done<{ at: string }>> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Check the parents' email address." };
  if (!EMAIL_ON) return { ok: false, error: "Email is off here. Copy it into your own email." };
  const { studentClerkId, sessionId, text, zone, email, press } = parsed.data;
  const who = await codeStudent(studentClerkId);
  if (typeof who === "string") return { ok: false, error: who };
  const of = { tutorUserId: who.caller.userId, studentUserId: who.studentUserId };
  const went = await goneStatus(of, sessionId ? { sessionId } : { text }).catch(() => null);
  if (!went) return { ok: false, error: "That status wasn't found among the ones sent." };
  const taken = await takeAsk(`status-sent:${who.caller.clerkId}`, SENT_A_DAY);
  if (!taken.ok) return { ok: false, error: NOT_NOW };
  const refused = await addressRefused(who, email);
  if (refused) {
    await taken.giveBack();
    return { ok: false, error: refused };
  }
  const subject = await subjectOf(who, { sessionId, start: sessionId ? undefined : went.at, zone });
  // two presses at once are one email; once it has gone it can go again: a session's time is new then, and a letter
  // keeps its day, or the parents' report would show it a second time
  const once = createHash("sha256")
    .update(JSON.stringify([went.id, went.kind === "session" ? went.at : press, email]))
    .digest("hex");
  const sent = await mailParents(who.caller, { email, subject, text: went.text, once });
  if (!sent.data?.id) {
    await taken.giveBack();
    return {
      ok: false,
      error: sent.lost
        ? "We couldn't tell if it was sent. Press Send again today: the parents get it only once."
        : "It didn't send. Check the address and try again.",
    };
  }
  await saveAddress(who.studentUserId, email);
  const at = new Date().toISOString();
  if (!(await sentAgain(of, went, at))) console.error("[tutor] a status sent again was not marked");
  return { ok: true, value: { at } };
}
