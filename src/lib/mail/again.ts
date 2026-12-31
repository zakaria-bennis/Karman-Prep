import "server-only";
/*
 * An email with a switch (post.ts) that the provider refused is tried again: it waits in the queue the session
 * emails use (failed_emails), five tries over about fifteen hours. One that never goes shows on the admin's Today.
 */
import { enqueueFailedEmail } from "@/lib/integrations/resend/email-queue";
import { untypedAdmin } from "@/lib/school/db";
import type { Mail } from "./mail";
import { sendMail } from "./send";
import type { MailId } from "./switches";

interface Waiting {
  id: MailId;
  key: string;
  to: string;
  mail: Mail;
  stop?: string;
}

/** Said the evening it happens, or not at all: hours later they are wrong. */
const SOON: ReadonlySet<MailId> = new Set([
  "student/sat-eve",
  "student/sat-done",
  "tutor/week-ahead",
]);
const SOON_MS = 3 * 3_600_000;

/** Puts it in the queue. False when that failed too. */
export async function tryLater(w: Waiting, error: unknown): Promise<boolean> {
  try {
    await enqueueFailedEmail({
      kind: "mail",
      payload: { ...w },
      dedupeKey: `mail:${w.key}`,
      error,
    });
    return true;
  } catch (e) {
    console.error(`[mail] ${w.id} could not wait to be sent again`, e);
    return false;
  }
}

/** One more try, from the queue. Throws when it did not go. */
export async function sendAgain(payload: Record<string, unknown>, since: string): Promise<void> {
  const w = payload as unknown as Waiting;
  if (SOON.has(w.id) && Date.now() - Date.parse(since) > SOON_MS)
    throw new Error("It was too late to send it.");
  if (!(await sendMail(w.to, w.mail, { stop: w.stop, once: w.key })))
    throw new Error("Email is switched off.");
  await untypedAdmin().from("mail_log").update({ status: "sent" }).eq("key", w.key);
}
