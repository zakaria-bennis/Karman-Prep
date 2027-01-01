// Small reads behind a status (./status-server.ts): the parents, where one went, and the session that comes after it.
import type { SupabaseClient } from "@supabase/supabase-js";
import { livedZone } from "@/lib/mail/session-at";
import { CLASS_TIERS } from "@/lib/tutor-pay/class-rules";
import { saysNext } from "./status";
import { changedNext } from "./status-due";
import type { Channel } from "./status-server";

export async function parentsOf(d: SupabaseClient, studentUserId: string) {
  const { data } = await d
    .from("parent_student_links")
    .select("parent:users!parent_student_links_parent_user_id_fkey(id, email, time_zone)")
    .eq("student_user_id", studentUserId);
  type P = { id: string; email: string | null; time_zone: string | null };
  type Row = { parent: P | P[] | null };
  return ((data ?? []) as Row[]).flatMap((r) =>
    Array.isArray(r.parent) ? r.parent : r.parent ? [r.parent] : []
  );
}

/** Where a sent status went. */
export async function wentTo(d: SupabaseClient, bookingId: string): Promise<Channel[] | undefined> {
  const { data } = await d
    .from("status_email_log")
    .select("channels_used")
    .eq("booking_id", bookingId)
    .neq("status", "failed")
    .order("sent_at", { ascending: false })
    .limit(1);
  return ((data ?? []) as { channels_used: Channel[] }[])[0]?.channels_used;
}

export const WENT_OUT = "This session's status already went out.";
const SENDING = "Another page is sending this now.";
export const NOT_HELD = "This session wasn't held, so it has no status.";
/** Why there is nothing more to send: it has gone, or its session is off. */
export type Over = "sent" | "off";

/** Why a send can't be claimed. Another page's press may still be on its way, so it is waited for a little: until it is done it
 *  hasn't gone. */
export async function whyNotClaimed(
  d: SupabaseClient,
  bookingId: string
): Promise<{ ok: false; error: string; over?: Over }> {
  for (let n = 0; n < 8; n++) {
    const { data } = await d
      .from("bookings")
      .select("status, recap_email_sent, recap_sent_at")
      .eq("id", bookingId)
      .maybeSingle();
    const b = data as {
      status: string;
      recap_email_sent: boolean | null;
      recap_sent_at: string | null;
    } | null;
    if (b?.recap_sent_at && b.recap_email_sent) return { ok: false, error: WENT_OUT, over: "sent" };
    if (b?.status === "cancelled")
      return { ok: false, error: "This session was canceled, so nothing was sent.", over: "off" };
    if (b?.status === "no_show") return { ok: false, error: NOT_HELD, over: "off" };
    if (b && !b.recap_email_sent) return { ok: false, error: "That didn't send. Try again." };
    await new Promise((r) => setTimeout(r, 500));
  }
  return { ok: false, error: SENDING };
}

/** The family's clock: the parents', else the student's own, else the tutor's. */
export function familyClock(
  parents: readonly { time_zone: string | null }[],
  student: string | null,
  tutor: string
): { family: string | null; zone: string; zoneNamed: boolean; several: boolean } {
  const zones = [...new Set(parents.flatMap((p) => livedZone(p.time_zone) ?? []))];
  const family = zones[0] ?? livedZone(student) ?? null;
  const several = zones.length > 1;
  return { family, zone: family ?? tutor, zoneNamed: !family || several, several };
}

/** The student's next Private session with this tutor, other than the one the status is about: ended early, that one
 *  must not be promised to the parents again. Throws when it can't be read. */
export async function nextSession(
  d: SupabaseClient,
  bookingId: string,
  of: { studentId: string; tutorId: string }
): Promise<{ start: string; end: string } | null> {
  const { data, error } = await d
    .from("bookings")
    .select("id, scheduled_start, scheduled_end")
    .eq("student_id", of.studentId)
    .eq("tutor_id", of.tutorId)
    .is("cohort_id", null)
    .not("plan_tier", "in", CLASS_TIERS)
    .eq("status", "scheduled")
    .gt("scheduled_end", new Date().toISOString())
    .neq("id", bookingId)
    .order("scheduled_start")
    .limit(1);
  if (error) throw new Error("the next session could not be read");
  const next = ((data ?? []) as { scheduled_start: string; scheduled_end: string }[])[0];
  return next ? { start: next.scheduled_start, end: next.scheduled_end } : null;
}

/** The words to send, when the next session in them is not the one that stands now: put right, with the day their
 *  homework is due. Null when they still hold. */
export async function nextPutRight(
  d: SupabaseClient,
  bookingId: string,
  of: { studentId: string; tutorId: string; zone: string },
  text: string,
  dueOn: string | undefined
): Promise<{ text: string; due: string } | null> {
  if (!saysNext(text)) return null;
  const [next, parents, { data }] = await Promise.all([
    nextSession(d, bookingId, of),
    parentsOf(d, of.studentId),
    d.from("users").select("time_zone").eq("id", of.studentId).maybeSingle(),
  ]);
  const student = (data as { time_zone: string | null } | null)?.time_zone ?? null;
  const clock = familyClock(parents, student, of.zone);
  return changedNext(text, next, { ...clock, tutorZone: of.zone, due: dueOn });
}
