// Small reads behind a status (./status-server.ts): the parents, where one went, and the session that comes after it.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { livedZone } from "@/lib/mail/session-at";
import { CLASS_TIERS } from "@/lib/tutor-pay/class-rules";
import type { Channel } from "./status-server";
import type { NextSession } from "./types";

/** The next session the page has: the one its words were written for. */
export const nextInput = z
  .object({ id: z.string().max(64), start: z.string().max(40), end: z.string().max(40) })
  .nullable()
  .default(null);

/** Throws when they can't be read: that is not the same as having none. */
export async function parentsOf(d: SupabaseClient, studentUserId: string) {
  const { data, error } = await d
    .from("parent_student_links")
    .select("parent:users!parent_student_links_parent_user_id_fkey(id, email, time_zone)")
    .eq("student_user_id", studentUserId);
  if (error) throw new Error("the parents could not be read");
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

/** A send claims its status first. One cut off half way, its server stopped, leaves the claim behind: after a while it is
 *  handed back, so the status shows as not sent and can go. */
export const freeCutOff = (d: SupabaseClient, now = Date.now()) =>
  d
    .from("bookings")
    .update({ recap_email_sent: false })
    .eq("recap_email_sent", true)
    .is("recap_sent_at", null)
    .lt("updated_at", new Date(now - CUT_OFF_MS).toISOString())
    .gte("scheduled_start", new Date(now - 21 * 86_400_000).toISOString());
export const freed = async (d: SupabaseClient, bookingId: string): Promise<boolean> =>
  !!(await freeCutOff(d).eq("id", bookingId).select("id")).data?.length;
/** Longer than any send takes. */
const CUT_OFF_MS = 5 * 60_000;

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
): Promise<NextSession | null> {
  const { data, error } = await d
    .from("bookings")
    .select("id, scheduled_start, scheduled_end")
    .eq("student_id", of.studentId)
    .eq("tutor_id", of.tutorId)
    .is("cohort_id", null)
    .not("plan_tier", "in", CLASS_TIERS)
    .eq("status", "scheduled")
    // one that has begun is not the next one any more
    .gt("scheduled_start", new Date().toISOString())
    .neq("id", bookingId)
    .order("scheduled_start")
    .limit(1);
  if (error) throw new Error("the next session could not be read");
  const next = (
    (data ?? []) as { id: string; scheduled_start: string; scheduled_end: string }[]
  )[0];
  return next ? { id: next.id, start: next.scheduled_start, end: next.scheduled_end } : null;
}
