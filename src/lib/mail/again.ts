import "server-only";
/*
 * An email sent once for its key, and tried again when the provider refuses it: it then waits in the queue the
 * session emails use (failed_emails), five tries over about fifteen hours. One that never goes shows on the
 * admin's Today. Behind every email with a switch (post.ts), and the ones about what a family bought.
 */
import { enqueueFailedEmail } from "@/lib/integrations/resend/email-queue";
import { untypedAdmin } from "@/lib/school/db";
import type { Mail } from "./mail";
import { sendMail } from "./send";

interface Waiting {
  /** "student/week"; one with no switch has a name of its own. */
  id: string;
  key: string;
  to: string;
  mail: Mail;
  stop?: string;
}

/** Said the evening it happens, or not at all: hours later they are wrong. */
const SOON: ReadonlySet<string> = new Set([
  "student/sat-eve",
  "student/sat-done",
  "tutor/week-ahead",
]);
const SOON_MS = 3 * 3_600_000;
/** They name somebody whose record has just been deleted: tried once, and never kept to try again. */
const NOT_KEPT: ReadonlySet<string> = new Set(["parent/account-deleted", "tutor/account-deleted"]);

/** Sends it, once for its key. The key is claimed before it is sent, so two at once cannot both write. True when it
 *  went out now. One the provider refuses keeps its key and waits; throws when the log refuses, or when it cannot
 *  wait either (NOT_KEPT never does). */
export async function sendOnce(w: Waiting & { userId: string | null }): Promise<boolean> {
  const { userId, ...wait } = w;
  const db = untypedAdmin();
  const { error } = await db.from("mail_log").insert({ key: w.key, mail: w.id, user_id: userId });
  if (error?.code === "23505") return false;
  if (error) throw new Error(`mail log: ${error.message}`);
  let sent = false;
  try {
    sent = await sendMail(w.to, w.mail, { stop: w.stop });
    return sent;
  } catch (e) {
    console.error(`[mail] ${w.id} was refused`, e);
    if (NOT_KEPT.has(w.id) || !(await tryLater(wait, e))) throw e;
    return false;
  } finally {
    await db
      .from("mail_log")
      .update({ status: sent ? "sent" : "failed" })
      .eq("key", w.key);
  }
}

/** Puts it in the queue. False when that failed too. */
async function tryLater(w: Waiting, error: unknown): Promise<boolean> {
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

/** Whether the one with this key is in the queue. A read that fails says no, so nothing is promised that may not be. */
export async function isWaiting(key: string): Promise<boolean> {
  const { data, error } = await untypedAdmin()
    .from("failed_emails")
    .select("id")
    .eq("dedupe_key", `mail:${key}`)
    .is("succeeded_at", null)
    .limit(1);
  return !error && !!data?.length;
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
