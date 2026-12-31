import "server-only";
/*
 * Sends an email that has a switch (switches.ts): only while it is on, only once for its key, and never to someone
 * who stopped these emails. The key is claimed before it is sent, so two runs at once cannot both write.
 */
import { stopLink } from "@/lib/email-stop/link";
import { appUrl } from "@/lib/reserve/notify";
import { untypedAdmin } from "@/lib/school/db";
import type { Mail } from "./mail";
import { sendMail } from "./send";
import { tryLater } from "./again";
import { SWITCHED, isMailId, type MailId } from "./switches";

/** The emails that are on, and since when: nothing from before then is written about. A failed read throws. */
export async function mailsOn(): Promise<Map<MailId, Date>> {
  const { data, error } = await untypedAdmin()
    .from("mail_switches")
    .select("mail, changed_at")
    .eq("is_on", true);
  if (error) throw new Error(`mail switches: ${error.message}`);
  return new Map(
    ((data ?? []) as { mail: string; changed_at: string }[]).flatMap((r) =>
      isMailId(r.mail) ? [[r.mail, new Date(r.changed_at)] as const] : []
    )
  );
}

export interface Post {
  id: MailId;
  /** What it is about, "exam:<sitting>": with the email and the reader, it makes the key. */
  about: string;
  /** users.id; null for a buyer with no account. */
  userId: string | null;
  to: string | null;
  mail: Mail;
}

/** Sends one whose switch the caller has read. True when it went out now. One the provider refuses keeps its key
 *  and waits to be tried again (again.ts); throws when the log refuses, or when it cannot wait either. */
export async function post(p: Post): Promise<boolean> {
  if (!p.to) return false;
  const db = untypedAdmin();
  const canStop = SWITCHED[p.id].stop && p.userId;
  if (canStop) {
    const { data, error } = await db
      .from("mail_stops")
      .select("mails")
      .eq("user_id", p.userId)
      .maybeSingle();
    if (error) throw new Error(`mail stops: ${error.message}`);
    // no list: they stopped them all, with the link in one of them
    if (data && (data as { mails: string[] | null }).mails?.includes(p.id) !== false) return false;
  }
  const key = `${p.id}:${p.about}:${p.userId ?? p.to.toLowerCase()}`;
  const { error } = await db.from("mail_log").insert({ key, mail: p.id, user_id: p.userId });
  if (error?.code === "23505") return false;
  if (error) throw new Error(`mail log: ${error.message}`);
  const stop =
    canStop && process.env.CRON_SECRET
      ? stopLink(appUrl(), "updates", p.userId!, process.env.CRON_SECRET)
      : undefined;
  let sent = false;
  try {
    sent = await sendMail(p.to, p.mail, { stop });
    return sent;
  } catch (e) {
    console.error(`[mail] ${p.id} was refused`, e);
    if (!(await tryLater({ id: p.id, key, to: p.to, mail: p.mail, stop }, e))) throw e;
    return false;
  } finally {
    await db
      .from("mail_log")
      .update({ status: sent ? "sent" : "failed" })
      .eq("key", key);
  }
}

/** For the moment something happens (a payment, a role): reads the switch, sends, and never throws. */
export async function postNow(p: Post): Promise<void> {
  try {
    if ((await mailsOn()).has(p.id)) await post(p);
  } catch (e) {
    console.error(`[mail] ${p.id} was not sent`, e);
  }
}

/** Takes the key without sending: something else already said it. */
export async function markSaid(p: Pick<Post, "id" | "about"> & { userId: string }): Promise<void> {
  await untypedAdmin()
    .from("mail_log")
    .upsert(
      {
        key: `${p.id}:${p.about}:${p.userId}`,
        mail: p.id,
        user_id: p.userId,
        status: "failed",
      },
      { onConflict: "key", ignoreDuplicates: true }
    );
}

export async function stopUpdates(userId: string): Promise<void> {
  const { error } = await untypedAdmin()
    .from("mail_stops")
    .upsert({ user_id: userId, mails: null }, { onConflict: "user_id" });
  if (error) throw error;
}
