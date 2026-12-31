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

/** Sends it, once for its key. The key is claimed before it is sent, so two at once cannot both write. True when it
 *  went out now. One the provider refuses keeps its key and waits; throws when the log refuses, or when it cannot
 *  wait either, and then gives the key back, so whoever tries again can send it. */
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
    if (await tryLater(wait, e)) return false;
    const { error: kept } = await db.from("mail_log").delete().eq("key", w.key);
    if (kept) console.error(`[mail] ${w.id} could not give its key back`, kept.message);
    throw e;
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

/** One more try, from the queue. Throws when it did not go. */
export async function sendAgain(payload: Record<string, unknown>, since: string): Promise<void> {
  const w = payload as unknown as Waiting;
  if (SOON.has(w.id) && Date.now() - Date.parse(since) > SOON_MS)
    throw new Error("It was too late to send it.");
  if (!(await sendMail(w.to, w.mail, { stop: w.stop, once: w.key })))
    throw new Error("Email is switched off.");
  await untypedAdmin().from("mail_log").update({ status: "sent" }).eq("key", w.key);
}
