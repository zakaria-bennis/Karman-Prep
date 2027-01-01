import "server-only";
/*
 * Sends an email that has a switch (switches.ts): only while it is on, only once for its key, and never to someone
 * who stopped these emails (again.ts sends it and keeps its key).
 */
import { stopLink } from "@/lib/email-stop/link";
import { appUrl } from "@/lib/reserve/notify";
import { untypedAdmin } from "@/lib/school/db";
import { heldBack } from "./kinds";
import type { Mail } from "./mail";
import { sendOnce } from "./again";
import { isStopped, stoppedBy } from "./stops";
import { SWITCHED, isMailId, type MailId } from "./switches";

/** The emails that are on, and since when; one that advertises is off while there is no postal address (kinds.ts).
 *  Nothing from before then is written about. A failed read throws. */
export async function mailsOn(): Promise<Map<MailId, Date>> {
  const { data, error } = await untypedAdmin()
    .from("mail_switches")
    .select("mail, changed_at")
    .eq("is_on", true);
  if (error) throw new Error(`mail switches: ${error.message}`);
  return new Map(
    ((data ?? []) as { mail: string; changed_at: string }[]).flatMap((r) =>
      isMailId(r.mail) && !heldBack(r.mail) ? [[r.mail, new Date(r.changed_at)] as const] : []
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
  /** Who a reply goes to, when that isn't Karman. */
  replyTo?: string;
}

/** What it goes once for. */
export const keyOf = (p: Pick<Post, "id" | "about" | "userId" | "to">) =>
  `${p.id}:${p.about}:${p.userId ?? p.to?.toLowerCase()}`;

/** Sends one whose switch the caller has read. True when it went out now. One the provider refuses keeps its key
 *  and waits to be tried again (again.ts); throws when the log refuses, or when it cannot wait either. */
export async function post(p: Post): Promise<boolean> {
  if (!p.to) return false;
  const canStop = SWITCHED[p.id].stop && p.userId;
  if (canStop) {
    if (isStopped(await stoppedBy(p.userId!), p.id)) return false;
  }
  const stop =
    canStop && process.env.CRON_SECRET
      ? stopLink(appUrl(), "updates", p.userId!, process.env.CRON_SECRET)
      : undefined;
  return sendOnce({
    id: p.id,
    key: keyOf(p),
    userId: p.userId,
    to: p.to,
    mail: p.mail,
    stop,
    replyTo: p.replyTo,
  });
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
        key: keyOf({ ...p, to: null }),
        mail: p.id,
        user_id: p.userId,
        status: "failed",
      },
      { onConflict: "key", ignoreDuplicates: true }
    );
}
