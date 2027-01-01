import "server-only";
/*
 * A status's emails: one copy for each parent's address. One that did not go is kept in status_email_log ("missed"), so
 * the tutor sees which, and can send that one again. A missed one is claimed ("again") before it is sent: two presses,
 * or two tabs, never send it twice. One claimed and never answered for counts as missed again after a while.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { withAddress } from "@/lib/mail/kinds";
import { EMAIL_ON, FROM, resend } from "@/lib/integrations/resend/client";
import type { TutorCaller } from "./access";
import { sendFromLinkedMail } from "./links";
import type { Status } from "./status";

export type MailWay = "email" | "linked";
export interface Inbox {
  id: string;
  email: string;
}

/** How long a claim holds: a sender cut off half way leaves it behind. */
const CLAIM_MS = 5 * 60_000;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The parents' addresses, each once: two accounts with one address get one copy. */
export function inboxesOf(parents: readonly { id: string; email: string | null }[]): Inbox[] {
  const all: Inbox[] = [];
  for (const { id, email } of parents)
    if (email && !all.some((x) => same(x.email, email))) all.push({ id, email });
  return all;
}

/** Names this email to the sender: asked twice for the same one, it sends it once. */
async function onceKey(bookingId: string, to: Inbox, status: Status): Promise<string> {
  const words = new TextEncoder().encode(`${to.email}\n${status.subject}\n${status.text}`);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", words));
  return `status/${bookingId}/${[...hash.slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export type Went = { ok: true; id: string | null } | { ok: false; error: string };

export async function mailStatus(
  db: SupabaseClient,
  caller: TutorCaller,
  bookingId: string,
  to: Inbox,
  status: Status,
  way: MailWay
): Promise<Went> {
  if (way === "linked") {
    const { data } = await db
      .from("tutor_settings")
      .select("mail_provider")
      .eq("tutor_user_id", caller.userId)
      .maybeSingle();
    const provider = (data as { mail_provider: "google" | "microsoft" | null } | null)
      ?.mail_provider;
    const went =
      !!provider &&
      (await sendFromLinkedMail(caller.userId, provider, { to: to.email, ...status }).catch(
        () => false
      ));
    return went ? { ok: true, id: null } : { ok: false, error: "linked send failed" };
  }
  if (!EMAIL_ON) return { ok: false, error: "email is off" };
  const res = await resend.emails
    .send(
      {
        from: `${caller.name} via Karman <${FROM}>`,
        to: [to.email],
        subject: status.subject,
        text: withAddress(status.text),
        ...(caller.email ? { replyTo: caller.email } : {}),
      },
      { idempotencyKey: await onceKey(bookingId, to, status) }
    )
    .catch((e: unknown) => ({ data: null, error: { message: String(e) } }));
  return res.data?.id
    ? { ok: true, id: res.data.id }
    : { ok: false, error: res.error?.message?.slice(0, 300) ?? "send failed" };
}

/** The status went to one parent and not to these: kept, so each can be sent again. */
export async function keepMissed(
  db: SupabaseClient,
  about: { bookingId: string; tutorId: string; studentId: string },
  missed: readonly Inbox[],
  way: MailWay,
  why: string | null
): Promise<void> {
  if (missed.length === 0) return;
  const { error } = await db.from("status_email_log").insert(
    missed.map((m) => ({
      booking_id: about.bookingId,
      tutor_user_id: about.tutorId,
      student_user_id: about.studentId,
      recipient_emails: [m.email],
      // with whose it is, so a corrected address still finds them
      channels_used: [way, m.id],
      status: "missed",
      error_message: why,
      sent_at: new Date().toISOString(),
    }))
  );
  if (error) console.error("[status] an email that did not go was not kept:", error.message);
}

interface Missed {
  id: string;
  status: "missed" | "again";
  sent_at: string;
  recipient_emails: string[] | null;
  channels_used: string[] | null;
}

/** A session's emails that have not gone, to parents who are still connected. Throws when they cannot be read. */
async function missedOf(db: SupabaseClient, bookingId: string, parents: readonly Inbox[]) {
  const { data, error } = await db
    .from("status_email_log")
    .select("id, status, sent_at, recipient_emails, channels_used")
    .eq("booking_id", bookingId)
    .in("status", ["missed", "again"]);
  if (error) throw new Error(`the emails that did not go: ${error.message}`);
  return ((data ?? []) as Missed[]).flatMap((row) => {
    if (row.status === "again" && Date.parse(row.sent_at) > Date.now() - CLAIM_MS) return [];
    const to =
      parents.find((p) => p.id === row.channels_used?.[1]) ??
      parents.find((p) => same(p.email, row.recipient_emails?.[0] ?? ""));
    const way: MailWay = row.channels_used?.[0] === "linked" ? "linked" : "email";
    return to ? [{ row, to, way }] : [];
  });
}

/** Null: it could not be read, which is not the same as none. */
export const missedEmails = async (
  db: SupabaseClient,
  bookingId: string,
  parents: readonly Inbox[]
): Promise<string[] | null> => {
  try {
    return (await missedOf(db, bookingId, parents)).map((m) => m.to.email);
  } catch (e) {
    console.error("[status]", e);
    return null;
  }
};

/** Sends the status, in the words that went out, to the one parent it did not reach. */
export async function mailMissed(
  db: SupabaseClient,
  caller: TutorCaller,
  bookingId: string,
  parents: readonly Inbox[],
  email: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const again = { ok: false as const, error: "That email didn't go. Try again in a minute." };
  const all = await missedOf(db, bookingId, parents).catch(() => null);
  if (!all) return again;
  const one = all.find((m) => same(m.to.email, email));
  if (!one) return { ok: false, error: "That email isn't waiting any more. Refresh the page." };
  const { data } = await db
    .from("bookings")
    .select("status_draft, status_pending")
    .eq("id", bookingId)
    .maybeSingle();
  const kept = data as {
    status_draft: { student_performance_progress?: string } | null;
    status_pending: { subject?: string; text?: string } | null;
  } | null;
  // the second when the portal copy did not save: the words are still where they were written
  const text = kept?.status_draft?.student_performance_progress ?? kept?.status_pending?.text;
  if (!text) return again;
  const { data: mine } = await db
    .from("status_email_log")
    .update({ status: "again", sent_at: new Date().toISOString() })
    .eq("id", one.row.id)
    .eq("status", one.row.status)
    .eq("sent_at", one.row.sent_at)
    .select("id");
  if (!mine?.length) return { ok: false, error: "That email is on its way already." };
  const status = { subject: kept?.status_pending?.subject || "Session status", text };
  const went = await mailStatus(db, caller, bookingId, one.to, status, one.way);
  const { error } = await db
    .from("status_email_log")
    .update(
      went.ok
        ? {
            status: "sent",
            recipient_emails: [one.to.email],
            resend_message_id: went.id,
            error_message: null,
            sent_at: new Date().toISOString(),
          }
        : { status: "missed", error_message: went.error }
    )
    .eq("id", one.row.id);
  if (error) console.error("[status] an email sent again was not noted:", error.message);
  return went.ok ? { ok: true } : again;
}
