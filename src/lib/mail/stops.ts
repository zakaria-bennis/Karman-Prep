import "server-only";
/*
 * What a reader turned off (mail_stops): a row with no list is every email that can be stopped, which is what the link
 * in an email does; a row with a list is those. No row: nothing.
 */
import { untypedAdmin } from "@/lib/school/db";
import { MAIL_IDS, SWITCHED, type MailId } from "./switches";

/** In the list of somebody who deleted their sign-in: nothing that goes out by the clock is for them any more, also what
 *  has no stop link (run.ts). Their record stays until the founder deletes it, so nothing else would tell. */
export const CLOSED = "closed";
export async function closedAccount(userId: string): Promise<void> {
  const { error } = await untypedAdmin()
    .from("mail_stops")
    .upsert({ user_id: userId, mails: [CLOSED, ...MAIL_IDS] }, { onConflict: "user_id" });
  if (error) throw new Error(`mail stops: ${error.message}`);
}

/** "all", or the ones by name. Throws when it cannot be read: a choice is never guessed. */
export async function stoppedBy(userId: string): Promise<"all" | readonly string[]> {
  const { data, error } = await untypedAdmin()
    .from("mail_stops")
    .select("mails")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`mail stops: ${error.message}`);
  return data ? ((data as { mails: string[] | null }).mails ?? "all") : [];
}
export const isStopped = (stopped: "all" | readonly string[], id: MailId) =>
  stopped === "all" || stopped.includes(id);

/** Turns one on or off. Someone who had stopped them all and turns one on keeps the others off. */
export async function chooseMail(userId: string, id: MailId, on: boolean): Promise<void> {
  const had = await stoppedBy(userId);
  if (had === "all" && !on) return;
  const front = id.split("/")[0];
  const before =
    had === "all" ? MAIL_IDS.filter((m) => SWITCHED[m].stop && m.startsWith(`${front}/`)) : had;
  const rest = before.filter((m) => m !== id);
  const { error } = await untypedAdmin()
    .from("mail_stops")
    .upsert({ user_id: userId, mails: on ? rest : [...rest, id] }, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
}

/** Every one of them back on. */
export async function resumeUpdates(userId: string): Promise<void> {
  const { error } = await untypedAdmin().from("mail_stops").delete().eq("user_id", userId);
  if (error) throw error;
}

export async function stopUpdates(userId: string): Promise<void> {
  const { error } = await untypedAdmin()
    .from("mail_stops")
    .upsert({ user_id: userId, mails: null }, { onConflict: "user_id" });
  if (error) throw error;
}
