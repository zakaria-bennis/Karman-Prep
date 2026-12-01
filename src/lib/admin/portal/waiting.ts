import "server-only";
/*
 * What waits on the founder, counted: the menu's small numbers and Today's "Needs you" figures read
 * the same counts. Only things he must act on are counted (founder, in the brief: "alerts that tell
 * him only what needs him"). A count that cannot be read is null and shows as a dash.
 */
import { SCHOOL_CALL_SOURCE } from "@/lib/marketing/school-call";
import { adb, count, rows } from "./db";
import type { AdminPlace } from "@/app/admin/_portal/nav";

export interface Waiting {
  /** Parent messages the assistant marked as needing him. */
  messages: number | null;
  /** Scholarship claims submitted and not decided. */
  claims: number | null;
  /** Score reports uploaded and not yet reviewed. */
  scoreReports: number | null;
  /** Questions students reported, not resolved. */
  reports: number | null;
  /** Chat messages and direct messages held for a look. */
  chatFlags: number | null;
  /** School call requests with no school made from them. */
  schoolRequests: number | null;
  /** Private call requests and cohort applications from the last 14 days. */
  newLeads: number | null;
  /** Paid seat reservations not yet placed in a class. */
  toPlace: number | null;
  /** Emails that gave up and webhooks that failed. */
  broken: number | null;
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
  ] = await Promise.all([
    count(
      db
        .from("family_message_triage")
        .select("*", { count: "exact", head: true })
        .eq("state", "needs_you")
    ),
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
    count(
      db.from("seat_reservations").select("*", { count: "exact", head: true }).eq("status", "paid")
    ),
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
  ]);
  const add = (a: number | null, b: number | null) =>
    a === null && b === null ? null : (a ?? 0) + (b ?? 0);
  return {
    messages,
    claims,
    scoreReports,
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
    claims: n(w.claims, w.scoreReports),
    questions: n(w.reports),
    schools: n(w.schoolRequests),
    classes: n(w.toPlace),
    settings: n(w.chatFlags, w.broken),
  };
}
