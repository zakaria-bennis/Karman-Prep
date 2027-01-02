import "server-only";
/*
 * A status's emails: one copy for each parent's address. One that did not go is kept in status_email_log ("missed"), so
 * the tutor sees which, and can send that one again. A missed one is claimed ("again") before it is sent: two presses,
 * or two tabs, never send it twice. One claimed and never answered for counts as missed again after a while.
 * When it can't be told whether any went, the words are kept there too ("unsure"): they may be what the parents have.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { withAddress } from "@/lib/mail/kinds";
import { EMAIL_ON, FROM, resend } from "@/lib/integrations/resend/client";
import type { TutorCaller } from "./access";
import { sendFromLinkedMail } from "./links";
import { mailOnce, OTHER_WORDS, UNSURE } from "./mail-once";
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

/** Names a session's email to one parent for the sender: it sends one, and refuses other words under its name. */
async function onceKey(bookingId: string, to: Inbox): Promise<string> {
  const address = new TextEncoder().encode(to.email.trim().toLowerCase());
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", address));
  return `status/${bookingId}/${[...hash.slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** `other`: the parent has this status already, in the words of an earlier press. `lost`: it may have gone. */
export type Went =
  | { ok: true; id: string | null; other?: boolean }
  | { ok: false; error: string; lost?: boolean };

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
        () => null
      ));
    return went
      ? { ok: true, id: null }
      : { ok: false, error: "linked send failed", lost: went === null };
  }
  if (!EMAIL_ON) return { ok: false, error: "email is off" };
  const once = { idempotencyKey: await onceKey(bookingId, to) };
  const res = await mailOnce(() =>
    resend.emails.send(
      {
        from: `${caller.name} via Karman <${FROM}>`,
        to: [to.email],
        subject: status.subject,
        text: withAddress(status.text),
        ...(caller.email ? { replyTo: caller.email } : {}),
      },
      once
    )
  );
  if (res.data?.id) return { ok: true, id: res.data.id };
  if (res.error?.name === OTHER_WORDS) return { ok: true, id: null, other: true };
  return { ok: false, error: res.error?.message?.slice(0, 300) ?? "send failed", lost: res.lost };
}

interface About {
  bookingId: string;
  tutorId: string;
  studentId: string;
}
/** How long the sender knows an email by its name: after that, the same name is a new email. */
const KNOWN_MS = 24 * 60 * 60_000;

/** Earlier presses of this status that may have gone: how, and the words if all of them had the same. */
type Earlier = { words: Status | null; way: MailWay };

async function earlierOf(db: SupabaseClient, bookingId: string): Promise<Earlier | null> {
  const { data } = await db
    .from("status_email_log")
    .select("channels_used, error_message")
    .eq("booking_id", bookingId)
    .eq("status", "unsure")
    .gt("sent_at", new Date(Date.now() - KNOWN_MS).toISOString())
    .order("sent_at", { ascending: false });
  const rows = (data ?? []) as { channels_used: MailWay[]; error_message: string }[];
  if (!rows.length) return null;
  const karmans = rows.filter((r) => r.channels_used[0] === "email");
  const words = new Set(karmans.map((r) => r.error_message));
  return {
    words: words.size === 1 ? (JSON.parse([...words][0]) as Status) : null,
    way: karmans.length ? "email" : "linked",
  };
}

/** Nothing can tell a tutor's own mailbox that a second one is the same. */
const LOOK_FIRST =
  "We couldn't tell if it was sent. Look in your own Sent mail before you press Send again.";
/** After a press that was refused. */
const EARLIER_ONE: Record<MailWay, string> = {
  email:
    "We couldn't tell if your earlier one did. Press Send again today: the parents get it only once.",
  linked:
    "We couldn't tell if your earlier one did. Look in your own Sent mail before you press Send again.",
};

/** A status to every parent, each their own copy. `none`: it reached nobody, and why; `unsure`: or this press may have,
 *  so nothing that went with it is taken back. `words`: the ones the parents have by email. Null: an
 *  earlier press's, and it can't be told which. */
export async function mailEveryone(
  db: SupabaseClient,
  caller: TutorCaller,
  about: About,
  inboxes: readonly Inbox[],
  status: Status,
  asked: readonly MailWay[]
): Promise<{
  mailed: MailWay[];
  missed: string[];
  id: string | null;
  error: string | null;
  words: Status | null;
  none?: { error: string; unsure: boolean };
}> {
  const out = { mailed: [] as MailWay[], missed: [] as string[], id: null as string | null };
  let error: string | null = null;
  if (!inboxes.length || !asked.length) return { ...out, error, words: status };
  const earlier = await earlierOf(db, about.bookingId);
  // one that may have gone from Karman is asked for there again: another way would be a second letter
  const ways: readonly MailWay[] = EMAIL_ON && earlier?.way === "email" ? ["email"] : asked;
  const lost: { to: Inbox; way: MailWay }[] = [];
  /** In the words on the screen now. */
  let now = false;
  let left = [...inboxes];
  for (const way of ways) {
    const refused: Inbox[] = [];
    for (const to of left) {
      const went = await mailStatus(db, caller, about.bookingId, to, status, way);
      if (went.ok) {
        out.id ??= went.id;
        now ||= !went.other;
        if (!out.mailed.includes(way)) out.mailed.push(way);
        continue;
      }
      error = went.error;
      if (went.lost) lost.push({ to, way });
      else refused.push(to);
    }
    left = refused;
  }
  if (out.mailed.length) {
    // it went to one parent, so it stays sent: the others are kept, each to be sent again by itself
    await keepMissed(db, about, left, ways[ways.length - 1], error);
    for (const { to, way } of lost) await keepMissed(db, about, [to], way, error);
    const missed = [...left, ...lost.map((x) => x.to)].map((x) => x.email);
    return { ...out, missed, error, words: now ? status : (earlier?.words ?? null) };
  }
  const { error: unkept } = await db.from("status_email_log").insert({
    booking_id: about.bookingId,
    tutor_user_id: about.tutorId,
    student_user_id: about.studentId,
    recipient_emails: inboxes.map((x) => x.email),
    channels_used: lost.length ? [lost[0].way] : [],
    status: lost.length ? "unsure" : "failed",
    error_message: lost.length
      ? JSON.stringify({ subject: status.subject, text: status.text })
      : error,
    sent_at: new Date().toISOString(),
  });
  if (unkept) console.error("[status] an email that did not go was not kept:", unkept.message);
  const unsure = (way: MailWay) => (way === "linked" ? LOOK_FIRST : UNSURE);
  const none = lost.length
    ? { error: unsure(lost[0].way), unsure: true }
    : earlier
      ? { error: `This press didn't go out. ${EARLIER_ONE[earlier.way]}`, unsure: false }
      : {
          error:
            "The email to the parents didn't go out, so nothing was sent. Press Send to try again.",
          unsure: false,
        };
  return { ...out, error, words: status, none };
}

/** The status went to one parent and not to these: kept, so each can be sent again. */
export async function keepMissed(
  db: SupabaseClient,
  about: About,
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

const UNSURE_ONE =
  "We couldn't tell if that email went. Press it again today: they get it only once.";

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
  if (went.ok) return { ok: true };
  return went.lost && one.way === "email" ? { ok: false, error: UNSURE_ONE } : again;
}
