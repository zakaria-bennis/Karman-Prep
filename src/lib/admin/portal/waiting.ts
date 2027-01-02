import "server-only";
/*
 * What waits on the founder, counted: the menu's small numbers and Today's "Needs you" figures read
 * the same counts. Only things he must act on are counted (founder, in the brief: "alerts that tell
 * him only what needs him"). A count that cannot be read is null and shows as a dash.
 */
import { SCHOOL_CALL_SOURCE, requestSettled } from "@/lib/marketing/school-call";
import { pausedForAdmin } from "@/lib/chat/pause";
import { readAllCounted } from "@/lib/db/read-all";
import { jobsInTrouble } from "@/lib/observability/jobs";
import { payWaiting } from "@/lib/tutor-pay/waiting";
import { settledAt } from "./activity";
import { adb, count, rows } from "./db";
import { reportsWaiting } from "./reports";
import { waitingForTutor } from "./private";
import { seatsToPlace } from "./to-place";
import { workshopsToSet } from "./workshops";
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
  /** Questions reported by a student, in an import or as a generated one, not dealt with. */
  reports: number | null;
  /** Chat messages and direct messages held for a look, and paused students with no tutor to review them. */
  chatFlags: number | null;
  /** School call requests with no school made from them, and not turned down. */
  schoolRequests: number | null;
  /** Private call requests and cohort applications he has not marked done. */
  newLeads: number | null;
  /** Private students who paid and have no tutor yet. */
  noTutor: number | null;
  /** Tutors' sessions whose pay waits for his yes. */
  tutorPay: number | null;
  /** Cohort students waiting for a class (classes.ts seatsToPlace). */
  toPlace: number | null;
  /** Emails that gave up, webhooks that failed and jobs that fail or stopped. */
  broken: number | null;
  /** Guarantee claims sent in and not decided. */
  proClaims: number | null;
  /** Remixes a student reported, taken out and not looked at. */
  remixes: number | null;
  /** Workshops of the next two weeks with no teacher or no link. */
  workshops: number | null;
  /** The tutor's answers a student said look wrong, not decided. */
  answers: number | null;
}

/** Rows he has not marked done on Today since they happened (admin_activity), or null when unread. */
async function unsettled(
  read: Promise<Array<{ id: string; at: string }>>,
  front: string,
  settled: Promise<ReadonlyMap<string, string>>
): Promise<number | null> {
  try {
    const [all, done] = await Promise.all([read, settled]);
    return all.filter((r) => {
      const at = done.get(`${front}${r.id}`);
      return !at || Date.parse(r.at) > Date.parse(at);
    }).length;
  } catch {
    return null;
  }
}

/** Parent conversations waiting on him: the ones the assistant marked "needs you", and any with an
 *  open message the assistant has not read (it can be off, over its daily limit, or fail). The list
 *  itself is built the same way in ./inbox.ts. Null when it cannot be read. */
export async function messagesWaiting(): Promise<number | null> {
  const db = adb();
  type Key = { parent_user_id: string; student_user_id: string };
  const all = await Promise.all([
    readAllCounted<Key & { created_at: string }>((from, to, count) =>
      db
        .from("family_messages")
        .select("parent_user_id, student_user_id, created_at", count)
        .eq("author_role", "parent")
        .eq("status", "open")
        .order("id")
        .range(from, to)
    ),
    readAllCounted<Key & { state: string; updated_at: string }>((from, to, count) =>
      db
        .from("family_message_triage")
        .select("parent_user_id, student_user_id, state, updated_at", count)
        .order("parent_user_id")
        .order("student_user_id")
        .range(from, to)
    ),
    // written to a tutor about a payment
    readAllCounted<Key>((from, to, count) =>
      db
        .from("tutor_parent_messages")
        .select("parent_user_id, student_user_id", count)
        .not("support_at", "is", null)
        .is("support_done_at", null)
        .order("id")
        .range(from, to)
    ),
  ]).catch(() => null);
  if (!all) return null;
  const [open, read, notes] = all;
  const key = (r: Key) => `${r.parent_user_id}:${r.student_user_id}`;
  const readAt = new Map<string, string>();
  const waiting = new Set<string>();
  for (const t of read) {
    readAt.set(key(t), t.updated_at);
    if (t.state === "needs_you") waiting.add(key(t));
  }
  for (const m of open) {
    const at = readAt.get(key(m));
    if (!at || m.created_at > at) waiting.add(key(m));
  }
  for (const n of notes) waiting.add(key(n));
  return waiting.size;
}

/** Private call requests and cohort applications he has not marked done on Today. */
export const callsWaiting = (settled = settledAt()) =>
  unsettled(
    readAllCounted((from, to, count) =>
      adb()
        .from("marketing_leads")
        .select("id, at:updated_at", count)
        .or("source.eq.private,source.like.cohort-%")
        .order("id")
        .range(from, to)
    ),
    "call:",
    settled
  );

export async function loadWaiting(now = Date.now()): Promise<Waiting> {
  const db = adb();
  const settled = settledAt();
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
    jobs,
    proClaims,
    programClaims,
    remixes,
    workshops,
    startsToSet,
    answers,
    paused,
    noTutor,
    tutorPay,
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
    reportsWaiting(settled),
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
    callsWaiting(settled),
    // the same list Classes shows under "To place": paid seats and Cohort plans with no class
    seatsToPlace().then((r) => (r ? r.length : null)),
    unsettled(
      readAllCounted((from, to, count) =>
        db
          .from("failed_emails")
          .select("id, at:given_up_at", count)
          .not("given_up_at", "is", null)
          .is("succeeded_at", null)
          .order("id")
          .range(from, to)
      ),
      "broken:email-",
      settled
    ),
    unsettled(
      readAllCounted((from, to, count) =>
        db
          .from("webhook_events")
          .select("id, at:received_at", count)
          .not("error_message", "is", null)
          .eq("processed", false)
          .order("id")
          .range(from, to)
      ),
      "broken:hook-",
      settled
    ),
    unsettled(jobsInTrouble(), "broken:job-", settled),
    count(
      db
        .from("pro_guarantee_claims")
        .select("*", { count: "exact", head: true })
        .eq("status", "submitted")
    ),
    count(
      db
        .from("guarantee_claims")
        .select("*", { count: "exact", head: true })
        .eq("status", "submitted")
    ),
    // one row a remix: a second student's report of the same one is the same thing to look at
    unsettled(
      readAllCounted((from, to, count) =>
        db
          .from("question_remixes")
          .select("id, at:created_at, question_remix_tries!inner(problem)", count)
          .eq("status", "pulled")
          .not("question_remix_tries.problem", "is", null)
          .order("id")
          .range(from, to)
      ),
      "remix:",
      settled
    ),
    workshopsToSet(now).then(
      (w) => w.list.length,
      () => null
    ),
    Promise.resolve(db.rpc("guarantee_needs_start"))
      .then(({ data, error }) => (error || !Array.isArray(data) ? null : data.length))
      .catch(() => null),
    count(
      db
        .from("ai_answer_reports")
        .select("*", { count: "exact", head: true })
        .eq("state", "waiting")
    ),
    pausedForAdmin().then(
      (all) => all.filter((s) => !s.tutor).length,
      () => null
    ),
    waitingForTutor().then(
      (all) => all.length,
      () => null
    ),
    payWaiting(now).then(
      (all) => all.reduce((n, t) => n + t.sessions, 0),
      () => null
    ),
  ]);
  const add = (...all: (number | null)[]) =>
    all.every((n) => n === null) ? null : all.reduce<number>((sum, n) => sum + (n ?? 0), 0);
  return {
    messages,
    claims,
    scoreReports,
    startsToSet,
    reports,
    chatFlags: add(add(chat, dms), paused),
    schoolRequests: schoolRows.filter((r) => !requestSettled(r.details)).length,
    newLeads,
    noTutor,
    tutorPay,
    toPlace,
    broken: add(failedEmails, failedHooks, jobs),
    proClaims: add(proClaims, programClaims),
    remixes,
    workshops,
    answers,
  };
}

/** The menu's small numbers. */
export function badgesOf(w: Waiting): Partial<Record<AdminPlace, number>> {
  const n = (...xs: Array<number | null>) => xs.reduce<number>((t, x) => t + (x ?? 0), 0);
  return {
    leads: n(w.messages, w.newLeads),
    claims: n(w.claims, w.proClaims, w.scoreReports, w.startsToSet),
    questions: n(w.reports, w.remixes),
    schools: n(w.schoolRequests),
    classes: n(w.toPlace),
    workshops: n(w.workshops),
    private: n(w.noTutor),
    money: n(w.tutorPay),
    ai: n(w.answers),
    settings: n(w.chatFlags, w.broken),
  };
}
