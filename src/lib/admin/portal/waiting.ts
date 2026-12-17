import "server-only";
/*
 * What waits on the founder, counted: the menu's small numbers and Today's "Needs you" figures read
 * the same counts. Only things he must act on are counted (founder, in the brief: "alerts that tell
 * him only what needs him"). A count that cannot be read is null and shows as a dash.
 */
import { SCHOOL_CALL_SOURCE } from "@/lib/marketing/school-call";
import { adb, count, rows } from "./db";
import { seatsToPlace } from "./to-place";
import type { AdminPlace } from "@/app/admin/_portal/nav";

export interface Waiting {
  /** Parent messages the assistant marked as needing him. */
  messages: number | null;
  /** Scholarship claims submitted and not decided. */
  claims: number | null;
  /** Score reports uploaded and not yet reviewed. */
  scoreReports: number | null;
  /** Guarantee starts an admin voided with nothing in their place: the family sees "In review"
   *  until he sets one (guarantee_needs_start, migration 20261208230000). */
  startsToSet: number | null;
  /** Questions students reported, not resolved. */
  reports: number | null;
  /** Chat messages and direct messages held for a look. */
  chatFlags: number | null;
  /** School call requests with no school made from them. */
  schoolRequests: number | null;
  /** Private call requests and cohort applications from the last 14 days. */
  newLeads: number | null;
  /** Cohort students waiting for a class (classes.ts seatsToPlace). */
  toPlace: number | null;
  /** Emails that gave up and webhooks that failed. */
  broken: number | null;
}

/** Parent conversations waiting on him: the ones the assistant marked "needs you", and any with an
 *  open message the assistant has not read (it can be off, over its daily limit, or fail). The list
 *  itself is built the same way in ./inbox.ts. Null when it cannot be read. */
async function messagesWaiting(): Promise<number | null> {
  const db = adb();
  const [open, read] = await Promise.all([
    db
      .from("family_messages")
      .select("parent_user_id, student_user_id, created_at")
      .eq("author_role", "parent")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(2000),
    db
      .from("family_message_triage")
      .select("parent_user_id, student_user_id, state, updated_at")
      .limit(2000),
  ]);
  if (open.error || read.error) return null;
  type Key = { parent_user_id: string; student_user_id: string };
  const key = (r: Key) => `${r.parent_user_id}:${r.student_user_id}`;
  const readAt = new Map<string, string>();
  const waiting = new Set<string>();
  for (const t of (read.data ?? []) as (Key & { state: string; updated_at: string })[]) {
    readAt.set(key(t), t.updated_at);
    if (t.state === "needs_you") waiting.add(key(t));
  }
  for (const m of (open.data ?? []) as (Key & { created_at: string })[]) {
    const at = readAt.get(key(m));
    if (!at || m.created_at > at) waiting.add(key(m));
  }
  return waiting.size;
}

export async function loadWaiting(now = Date.now()): Promise<Waiting> {
  const db = adb();
  const since14 = new Date(now - 14 * 86_400_000).toISOString();
  const [
    messages,
    claims,
    scoreReports,
    reports,
    chat,
    dms,
    schoolRows,
    newLeads,
    toPlace,
    failedEmails,
    failedHooks,
    startsToSet,
  ] = await Promise.all([
    messagesWaiting(),
    count(
      db
        .from("scholarship_claims")
        .select("*", { count: "exact", head: true })
        .eq("status", "submitted")
    ),
    count(
      db.from("score_reports").select("*", { count: "exact", head: true }).is("reviewed_at", null)
    ),
    count(
      db.from("flagged_questions").select("*", { count: "exact", head: true }).eq("resolved", false)
    ),
    count(
      db
        .from("chat_messages")
        .select("*", { count: "exact", head: true })
        .eq("moderation_status", "flagged")
    ),
    count(
      db
        .from("direct_messages")
        .select("*", { count: "exact", head: true })
        .eq("moderation_status", "flagged")
    ),
    rows<{ details: Record<string, unknown> | null }>(
      db.from("marketing_leads").select("details").eq("source", SCHOOL_CALL_SOURCE).limit(500)
    ),
    count(
      db
        .from("marketing_leads")
        .select("*", { count: "exact", head: true })
        .or("source.eq.private,source.like.cohort-%")
        .gte("updated_at", since14)
    ),
    // the same list Classes shows under "To place": paid seats and Cohort plans with no class
    seatsToPlace().then((r) => (r ? r.length : null)),
    count(
      db
        .from("failed_emails")
        .select("*", { count: "exact", head: true })
        .not("given_up_at", "is", null)
        .is("succeeded_at", null)
    ),
    count(
      db
        .from("webhook_events")
        .select("*", { count: "exact", head: true })
        .not("error_message", "is", null)
        .eq("processed", false)
    ),
    Promise.resolve(db.rpc("guarantee_needs_start"))
      .then(({ data, error }) => (error || !Array.isArray(data) ? null : data.length))
      .catch(() => null),
  ]);
  const add = (a: number | null, b: number | null) =>
    a === null && b === null ? null : (a ?? 0) + (b ?? 0);
  return {
    messages,
    claims,
    scoreReports,
    startsToSet,
    reports,
    chatFlags: add(chat, dms),
    schoolRequests: schoolRows.filter((r) => !r.details?.schoolId).length,
    newLeads,
    toPlace,
    broken: add(failedEmails, failedHooks),
  };
}

/** The menu's small numbers. */
export function badgesOf(w: Waiting): Partial<Record<AdminPlace, number>> {
  const n = (...xs: Array<number | null>) => xs.reduce<number>((t, x) => t + (x ?? 0), 0);
  return {
    leads: n(w.messages, w.newLeads),
    claims: n(w.claims, w.scoreReports, w.startsToSet),
    questions: n(w.reports),
    schools: n(w.schoolRequests),
    classes: n(w.toPlace),
    settings: n(w.chatFlags, w.broken),
  };
}
