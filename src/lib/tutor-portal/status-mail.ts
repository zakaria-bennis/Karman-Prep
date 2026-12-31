import "server-only";
/*
 * A status's emails: one copy for each parent's address. One that did not go is kept in status_email_log ("missed"), so
 * the tutor sees which, and can send that one again. A missed one is claimed ("again") before it is sent: two presses,
 * or two tabs, never send it twice.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { EMAIL_ON, FROM, resend } from "@/lib/integrations/resend/client";
import type { TutorCaller } from "./access";
import { sendFromLinkedMail } from "./links";
import type { Status } from "./status";

export type MailWay = "email" | "linked";
export interface Inbox {
  id: string;
  email: string;
}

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
        text: status.text,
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
      channels_used: [way],
      status: "missed",
      error_message: why,
      sent_at: new Date().toISOString(),
    }))
  );
  if (error) console.error("[status] an email that did not go was not kept:", error.message);
}

type Missed = { id: string; recipient_emails: string[] | null; channels_used: string[] | null };

/** A session's emails that have not gone, to parents who are still connected. */
async function missedOf(db: SupabaseClient, bookingId: string, parents: readonly Inbox[]) {
  const { data } = await db
    .from("status_email_log")
    .select("id, recipient_emails, channels_used")
    .eq("booking_id", bookingId)
    .eq("status", "missed");
  return ((data ?? []) as Missed[]).flatMap((row) => {
    const to = parents.find((p) => same(p.email, row.recipient_emails?.[0] ?? ""));
    const way: MailWay = row.channels_used?.[0] === "linked" ? "linked" : "email";
    return to ? [{ row: row.id, to, way }] : [];
  });
}

export const missedEmails = async (
  db: SupabaseClient,
  bookingId: string,
  parents: readonly Inbox[]
): Promise<string[]> => (await missedOf(db, bookingId, parents)).map((m) => m.to.email);

/** Sends the status, in the words that went out, to the one parent it did not reach. */
export async function mailMissed(
  db: SupabaseClient,
  caller: TutorCaller,
  bookingId: string,
  parents: readonly Inbox[],
  email: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const again = { ok: false as const, error: "That email didn't go. Try again in a minute." };
  const one = (await missedOf(db, bookingId, parents)).find((m) => same(m.to.email, email));
  if (!one) return { ok: false, error: "That email isn't waiting any more. Refresh the page." };
  const { data } = await db
    .from("bookings")
    .select("status_draft, status_pending")
    .eq("id", bookingId)
    .maybeSingle();
  const kept = data as {
    status_draft: { student_performance_progress?: string } | null;
    status_pending: { subject?: string } | null;
  } | null;
  const text = kept?.status_draft?.student_performance_progress;
  if (!text) return again;
  const { data: mine } = await db
    .from("status_email_log")
    .update({ status: "again" })
    .eq("id", one.row)
    .eq("status", "missed")
    .select("id");
  if (!mine?.length) return { ok: false, error: "That email is on its way already." };
  const status = { subject: kept.status_pending?.subject || "Session status", text };
  const went = await mailStatus(db, caller, bookingId, one.to, status, one.way);
  const { error } = await db
    .from("status_email_log")
    .update(
      went.ok
        ? {
            status: "sent",
            resend_message_id: went.id,
            error_message: null,
            sent_at: new Date().toISOString(),
          }
        : { status: "missed", error_message: went.error }
    )
    .eq("id", one.row);
  if (error) console.error("[status] an email sent again was not noted:", error.message);
  return went.ok ? { ok: true } : again;
}
