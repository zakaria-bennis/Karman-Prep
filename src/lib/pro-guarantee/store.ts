import "server-only";
/*
 * The Pro guarantee's database side (migration 20261219230000_pro_guarantee.sql). The rules are
 * rules.ts; this file reads what the portal counted and saves the start and the claim.
 *
 * - Who is covered: a student whose own plan is Pro, paid by subscription (never a free grant, a
 *   school seat or the testing switch). A Cohort or Private student has that plan's guarantee instead.
 * - The start: saved once, the day a "before" score report counts (read with a total, an SAT taken
 *   within GUARANTEE.baselineMonths, not judged fake): right away when it is sent, as the Cohort's
 *   does (founder, 2026-12-08), or when an admin marks an unread report real. A report judged fake
 *   voids the start it set.
 * - A gap: each read inside the window checks Pro is still paid; the first day it is not is saved
 *   as lapsed_day and the guarantee ends.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { centralDay } from "@/lib/dates/test-day";
import { GUARANTEE, PRO_GUARANTEE, proRulesFor } from "@/lib/marketing/offer";
import { twice } from "@/lib/db/twice";
import { getPlan, grantPlan } from "@/lib/plans";
import { requestPlanSource } from "@/lib/plans/request-source";
import { dailyTenDays } from "@/lib/student/daily-ten";
import { createAdminClient } from "@/lib/supabase/server";
import {
  NO_STANDING,
  addDays,
  claimOf,
  standingOf,
  windowOf,
  type ClaimRefusal,
  type Decision,
  type ProClaim,
  type ProStart,
  type Remedy,
  type Standing,
} from "./rules";
import { PRO_EARLIER_CLAIM, saysMonths } from "./words";

/** The tables are newer than the generated types. */
const db = () => createAdminClient() as unknown as SupabaseClient;

/** Whether the student's own plan is Pro and a subscription pays for it; null when the plan could not be
 *  read, on two tries: that is never "not paid", which ends a guarantee for good. */
async function paidPro(clerkId: string, now: Date): Promise<boolean | null> {
  try {
    const plan = await twice(() => getPlan(clerkId, requestPlanSource(), now));
    return (
      plan.planId === PRO_GUARANTEE.planId &&
      plan.sources.some((s) => s.kind === "subscription" && s.planId === PRO_GUARANTEE.planId)
    );
  } catch (e) {
    console.error("[pro-guarantee] plan not read:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** When the Pro they pay for now runs out, or `now` when they pay for none. Throws when it cannot be read. */
async function paidThrough(clerkId: string, now: Date): Promise<Date> {
  const plan = await twice(() => getPlan(clerkId, requestPlanSource(), now));
  const ends = plan.sources.flatMap((s) =>
    s.kind === "subscription" && s.planId === PRO_GUARANTEE.planId && s.endsAt
      ? [Date.parse(s.endsAt)]
      : []
  );
  return new Date(Math.max(now.getTime(), ...ends));
}

/** True when it was read that they do. */
export const onPaidPro = async (clerkId: string, now: Date = new Date()): Promise<boolean> =>
  (await paidPro(clerkId, now)) === true;

interface StartRow {
  id: string;
  student_clerk_id: string;
  start_score: number;
  start_report_id: string;
  start_day: string;
  lapsed_day: string | null;
  pro_ended_day: string | null;
}
const START_COLUMNS =
  "id, student_clerk_id, start_score, start_report_id, start_day, lapsed_day, pro_ended_day";
const startOf = (r: StartRow): ProStart => ({
  id: r.id,
  score: r.start_score,
  startDay: r.start_day,
  lapsedDay: r.lapsed_day,
  proEndedDay: r.pro_ended_day,
});

/** Their live start. Throws when it cannot be read: nothing is saved or ended on a guess. */
async function liveStart(clerkId: string, again = false): Promise<StartRow | null> {
  const ask = db()
    .from("pro_guarantees")
    .select(START_COLUMNS)
    .eq("student_clerk_id", clerkId)
    .is("voided_at", null);
  // while a page is drawn, the same read asked twice is answered from the first one. A read with its own
  // signal really goes out: needed after a save
  const { data, error } = await (
    again ? ask.abortSignal(new AbortController().signal) : ask
  ).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as StartRow | null) ?? null;
}

/** True when the student has a live Pro start: the final report may still go in after Pro ends. */
export async function hasProStart(clerkId: string): Promise<boolean> {
  return (await liveStart(clerkId).catch(() => null)) !== null;
}

interface ClaimRow {
  id: string;
  status: ProClaim["status"];
  final_score: number;
  created_at: string;
  decided_at: string | null;
  reason: string | null;
  remedy: Remedy;
}
const CLAIM_COLUMNS = "id, status, final_score, created_at, decided_at, reason, remedy";
/** What a claim gives when it is sent, as the table stores it: free Pro. "refund" is kept for a student who
 *  started under the earlier rules (offer.ts PRO_GUARANTEE_EARLIER): the family says which, and the
 *  admin records it with the decision. */
const REMEDY: Remedy = "pro-months";
const claimFrom = (r: ClaimRow): ProClaim => ({
  id: r.id,
  status: r.status,
  finalScore: r.final_score,
  sentAt: r.created_at,
  decidedAt: r.decided_at,
  reason: r.reason,
  remedy: r.remedy,
});

/** The student's claim that stands (waiting or paid), else their latest refused one. Throws as well. */
async function claimFor(clerkId: string): Promise<ProClaim | null> {
  const { data, error } = await db()
    .from("pro_guarantee_claims")
    .select(CLAIM_COLUMNS)
    .eq("student_clerk_id", clerkId)
    .order("created_at", { ascending: false })
    .limit(CLAIMS_MOST);
  if (error) throw new Error(error.message);
  return standingClaim((data ?? []) as ClaimRow[]);
}

const CLAIMS_MOST = 5;
/** `rows` newest first. */
function standingClaim(rows: readonly ClaimRow[]): ProClaim | null {
  const row = rows.find((r) => r.status !== "refused") ?? rows[0];
  return row ? claimFrom(row) : null;
}

/** The live start and the claim in one read: a claim always names the start it was made on. */
async function startAndClaim(
  clerkId: string
): Promise<{ row: StartRow | null; claim: ProClaim | null }> {
  const { data, error } = await db()
    .from("pro_guarantees")
    .select(`${START_COLUMNS}, voided_at, pro_guarantee_claims(${CLAIM_COLUMNS})`)
    .eq("student_clerk_id", clerkId)
    .limit(20);
  if (error) throw new Error(error.message);
  type Read = StartRow & { voided_at: string | null; pro_guarantee_claims: ClaimRow[] | null };
  const starts = (data ?? []) as unknown as Read[];
  const claims = starts
    .flatMap((s) => s.pro_guarantee_claims ?? [])
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return {
    row: starts.find((s) => s.voided_at === null) ?? null,
    claim: standingClaim(claims.slice(0, CLAIMS_MOST)),
  };
}

interface ReportRow {
  id: string;
  student_clerk_id: string | null;
  kind: "before" | "after";
  created_at: string;
  read_total: number | null;
  read_test_date: string | null;
  student_total: number | null;
  student_test_date: string | null;
  corrected_at: string | null;
  review_verdict: "real" | "fake" | null;
}
const REPORT_COLUMNS =
  "id, student_clerk_id, kind, created_at, read_total, read_test_date, student_total, student_test_date, corrected_at, review_verdict";

/** The day `months` months before `day`, as Postgres counts (a shorter month's last day stands in). */
function monthsBefore(day: string, months: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const first = new Date(Date.UTC(y!, m! - 1 - months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d!, last));
  return first.toISOString().slice(0, 10);
}

/** Whether a "before" report counts as a Pro start by what was READ from it (never by what the
 *  student typed): a total in range, from an SAT on or before the day it was sent and within the
 *  written months. `total` overrides the read total when an admin read the report by eye. */
export function reportCountsAsStart(
  r: Pick<ReportRow, "kind" | "created_at" | "read_total" | "read_test_date" | "review_verdict">,
  total: number | null = r.read_total
): boolean {
  if (r.kind !== "before" || r.review_verdict === "fake") return false;
  if (total === null || total < 400 || total > 1600 || !r.read_test_date) return false;
  const sent = centralDay(new Date(r.created_at));
  return (
    r.read_test_date <= sent && r.read_test_date >= monthsBefore(sent, GUARANTEE.baselineMonths)
  );
}

/**
 * Saves the Pro start from a "before" report, when the student pays for Pro, the report counts and
 * no start or claim exists yet. Safe to call for any report: it does nothing otherwise. `adminTotal`
 * is the total an admin was shown when marking an unread report real.
 */
export async function lockStartFromReport(
  reportId: string,
  opts: { adminTotal?: number | null; now?: Date } = {}
): Promise<"locked" | "none"> {
  const now = opts.now ?? new Date();
  const { data } = await db()
    .from("score_reports")
    .select(REPORT_COLUMNS)
    .eq("id", reportId)
    .maybeSingle();
  const r = data as ReportRow | null;
  if (!r?.student_clerk_id) return "none";
  const total = opts.adminTotal ?? r.read_total;
  if (!reportCountsAsStart(r, total)) return "none";
  if (!(await onPaidPro(r.student_clerk_id, now))) return "none";
  // once per student: a claim that was sent, whatever came of it, ends it
  const [live, claim] = await Promise.all([
    liveStart(r.student_clerk_id),
    claimFor(r.student_clerk_id),
  ]);
  if (live || claim) return "none";
  const { error } = await db()
    .from("pro_guarantees")
    .insert({
      student_clerk_id: r.student_clerk_id,
      start_score: total,
      start_report_id: r.id,
      start_day: centralDay(now),
    });
  // the unique index answers a double send: the first one stands
  if (error) return "none";
  return "locked";
}

/** A student on paid Pro with no start may have sent a report that counts before they paid for Pro (on
 *  another plan, say): the newest one starts the guarantee now, while its SAT is still recent enough. */
async function startFromEarlier(
  clerkId: string,
  reports: readonly ReportRow[],
  now: Date
): Promise<StartRow | null> {
  const oldest = monthsBefore(centralDay(now), GUARANTEE.baselineMonths);
  const report = reports.find((r) => reportCountsAsStart(r) && r.read_test_date! >= oldest);
  if (!report) return null;
  await lockStartFromReport(report.id, { now });
  // read back, whoever saved it
  return liveStart(clerkId, true);
}

/**
 * The Stripe webhook's word that a Pro plan ended: inside the 90 days, with no other paid Pro plan
 * standing, today is saved as the gap. The same mark loadProGuarantee makes when the page is read;
 * this one does not wait for a visit. Never throws.
 */
export async function markProLapse(clerkId: string, now: Date = new Date()): Promise<boolean> {
  try {
    const row = await liveStart(clerkId);
    const today = centralDay(now);
    if (!row || row.lapsed_day || row.pro_ended_day) return false;
    // still paid, or not known: a gap not marked here is noticed when the page is next read
    if ((await paidPro(clerkId, now)) !== false) return false;
    // inside the days it is a gap; after them it is only the day Pro ended
    const column = today > windowOf(row.start_day).lastDay ? "pro_ended_day" : "lapsed_day";
    const { data } = await db()
      .from("pro_guarantees")
      .update({ [column]: today })
      .eq("id", row.id)
      .is(column, null)
      .select("id");
    return !!data?.length;
  } catch (e) {
    console.error("[pro-guarantee] lapse not marked:", e instanceof Error ? e.message : e);
    return false;
  }
}

/** A report judged fake voids the Pro start it set. */
export async function voidStartOfReport(reportId: string, adminClerkId: string): Promise<void> {
  await db()
    .from("pro_guarantees")
    .update({
      voided_at: new Date().toISOString(),
      voided_by: adminClerkId,
      void_reason: "The starting score report was judged not real.",
    })
    .eq("start_report_id", reportId)
    .is("voided_at", null);
}

/** What the guarantee screens need for one student. */
export interface ProGuaranteeView {
  /** Shown at all: the student pays for Pro, or has a start or a claim from when they did. */
  covered: boolean;
  standing: Standing;
  /** The newest final ("after") report the student sent, for the claim step. */
  finalReport: { id: string; total: number | null; testDate: string | null } | null;
  /** Why the newest final report is not owed anything, when it is not; null when owed or none. */
  finalWhy: ClaimRefusal | null;
  /** Whether they still pay for Pro could not be read: shown as it last stood, and no claim is taken. */
  planUnread?: boolean;
  /** Their Daily 10s or exams could not be read: the counts are not known, and no claim is judged on them. */
  workUnread?: boolean;
}

const NOT_COVERED: ProGuaranteeView = {
  covered: false,
  standing: NO_STANDING,
  finalReport: null,
  finalWhy: null,
};

const shown = (r: ReportRow) => ({
  id: r.id,
  total: r.corrected_at ? r.student_total : r.read_total,
  testDate: r.corrected_at ? r.student_test_date : r.read_test_date,
});

/** The days of these finished exams. */
export const daysOfExams = (exams: readonly { completed_at: string }[]) =>
  exams.map((s) => centralDay(new Date(s.completed_at)));

async function examDays(clerkId: string): Promise<string[]> {
  const { data, error } = await db()
    .from("exam_sittings")
    .select("completed_at")
    .eq("student_id", clerkId)
    .not("completed_at", "is", null);
  if (error) throw new Error(error.message);
  return daysOfExams((data ?? []) as { completed_at: string }[]);
}

/**
 * Where a student stands, read fresh. Also the one place a gap is noticed: inside the window, a
 * student found not paying for Pro gets today saved as lapsed_day. A plan that could not be read saves
 * nothing. Never throws: what cannot be read shows as not covered.
 */
export async function loadProGuarantee(
  clerkId: string,
  now: Date = new Date(),
  /** The days of the student's finished Daily 10s and exams, where the caller reads them anyway. */
  worked?: { daily: Promise<readonly string[]>; exams: Promise<readonly string[]> }
): Promise<ProGuaranteeView> {
  try {
    const today = centralDay(now);
    const [paid, saved, reports] = await Promise.all([
      paidPro(clerkId, now),
      startAndClaim(clerkId),
      db()
        .from("score_reports")
        .select(REPORT_COLUMNS)
        .eq("student_clerk_id", clerkId)
        .order("created_at", { ascending: false })
        .limit(20)
        .then((r) => (r.data ?? []) as ReportRow[]),
    ]);
    const { claim } = saved;
    const row =
      saved.row ?? (paid && !claim ? await startFromEarlier(clerkId, reports, now) : null);
    if (!row) {
      if (!paid)
        return claim
          ? { ...NOT_COVERED, covered: true, standing: { ...NO_STANDING, phase: "claimed", claim } }
          : NOT_COVERED;
      // the newest starting report waits for our check only while nobody has read it. One that was
      // read and does not count (an SAT too long ago, say) never will: the student can send another
      const newest = reports.find((r) => r.kind === "before" && r.review_verdict !== "fake");
      const waiting = !!newest && newest.read_total === null && newest.review_verdict === null;
      return {
        ...NOT_COVERED,
        covered: true,
        standing: {
          ...NO_STANDING,
          phase: claim ? "claimed" : waiting ? "review" : "no-start",
          claim,
        },
      };
    }
    let start = startOf(row);
    const { lastDay } = windowOf(start.startDay);
    if (paid === false && !start.lapsedDay && today <= lastDay) {
      await db()
        .from("pro_guarantees")
        .update({ lapsed_day: today })
        .eq("id", row.id)
        .is("lapsed_day", null);
      start = { ...start, lapsedDay: today };
    }
    if (paid === false && !start.lapsedDay && !start.proEndedDay && today > lastDay) {
      await db()
        .from("pro_guarantees")
        .update({ pro_ended_day: today })
        .eq("id", row.id)
        .is("pro_ended_day", null);
      start = { ...start, proEndedDay: today };
    }
    const done = await Promise.all([
      worked?.daily ?? dailyTenDays(clerkId),
      worked?.exams ?? examDays(clerkId),
    ]).catch(() => null);
    const [daily, exams] = done ?? [[], []];
    const standing = standingOf(
      start,
      { dailyTenDays: daily, examDays: exams, today },
      claim && claim.status !== "refused" ? claim : null
    );
    const final = reports.find((r) => r.kind === "after") ?? null;
    const verdict = final
      ? claimOf(standing, {
          ...{ total: shown(final).total, testDate: shown(final).testDate },
          sentDay: centralDay(new Date(final.created_at)),
          fake: final.review_verdict === "fake",
        })
      : null;
    return {
      covered: true,
      // a refused claim is still shown, with its reason, while nothing newer stands
      standing: claim?.status === "refused" ? { ...standing, claim } : standing,
      finalReport: final ? shown(final) : null,
      finalWhy: verdict && !verdict.owed ? verdict.why : null,
      ...(paid === null ? { planUnread: true } : {}),
      ...(done === null ? { workUnread: true } : {}),
    };
  } catch (e) {
    console.error("[pro-guarantee] could not be read:", e instanceof Error ? e.message : e);
    return NOT_COVERED;
  }
}

export type SendClaimResult = { ok: true } | { ok: false; why: ClaimRefusal | "report" | "save" };

/** The student's claim: saved only when the rules say it is owed. */
export async function sendClaim(
  clerkId: string,
  input: { reportId: string },
  now: Date = new Date()
): Promise<SendClaimResult> {
  const view = await loadProGuarantee(clerkId, now);
  // a claim is judged only once it is known that Pro was paid for all along, and what was finished
  const row = await liveStart(clerkId).catch(() => undefined);
  if (view.planUnread || view.workUnread || row === undefined) return { ok: false, why: "save" };
  if (!view.covered || !row) return { ok: false, why: "no-target" };
  const { data } = await db()
    .from("score_reports")
    .select(REPORT_COLUMNS)
    .eq("id", input.reportId)
    .eq("student_clerk_id", clerkId)
    .eq("kind", "after")
    .maybeSingle();
  const report = data as ReportRow | null;
  if (!report) return { ok: false, why: "report" };
  // a refused claim does not stand in the way of the rules; a waiting or paid one does
  const standing =
    view.standing.claim?.status === "refused" ? { ...view.standing, claim: null } : view.standing;
  const verdict = claimOf(standing, {
    ...{ total: shown(report).total, testDate: shown(report).testDate },
    sentDay: centralDay(new Date(report.created_at)),
    fake: report.review_verdict === "fake",
  });
  if (!verdict.owed) return { ok: false, why: verdict.why };
  const { error } = await db()
    .from("pro_guarantee_claims")
    .insert({
      guarantee_id: row.id,
      student_clerk_id: clerkId,
      final_report_id: report.id,
      final_score: shown(report).total,
      remedy: REMEDY,
      standing: { ...standing, claim: undefined, gained: verdict.gained },
    });
  if (error) return { ok: false, why: error.code === "23505" ? "claimed" : "save" };
  return { ok: true };
}

/** A claim as an admin sees it. */
export interface ClaimForAdmin extends ProClaim {
  studentClerkId: string;
  studentName: string | null;
  email: string | null;
  startScore: number;
  startDay: string;
  finalReportId: string;
  startReportId: string;
  /** The total read from the final report itself; null when none could be read. The claim's own final
   *  score is the student's, when they typed it in. */
  finalRead: number | null;
  /** The counts as they stood when the claim was sent. */
  items: Standing["items"];
  target: number | null;
  /** The Pro they pay for now: the day it is paid through, and whether it then charges again. */
  paid: { through: string; renews: boolean } | null;
}

export async function adminClaims(): Promise<ClaimForAdmin[]> {
  const { data, error } = await db()
    .from("pro_guarantee_claims")
    .select(
      `${CLAIM_COLUMNS}, student_clerk_id, final_report_id, standing, pro_guarantees ( start_score, start_day, start_report_id ), score_reports ( read_total )`
    )
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    console.error("[pro-guarantee] admin list failed:", error.message);
    return [];
  }
  type Full = ClaimRow & {
    student_clerk_id: string;
    final_report_id: string;
    standing: Partial<Standing> | null;
    pro_guarantees: { start_score: number; start_day: string; start_report_id: string } | null;
    score_reports: { read_total: number | null } | null;
  };
  const rows = (data ?? []) as unknown as Full[];
  const ids = [...new Set(rows.map((r) => r.student_clerk_id))];
  const [users, plans] = ids.length
    ? await Promise.all([
        db().from("users").select("clerk_id, first_name, last_name, email").in("clerk_id", ids),
        db()
          .from("subscriptions")
          .select("user_id, billing_term, current_period_end, cancel_at_period_end")
          .eq("plan_id", PRO_GUARANTEE.planId)
          .in("status", ["active", "trialing", "past_due"])
          .in("user_id", ids)
          .gt("current_period_end", new Date().toISOString())
          .order("current_period_end"),
      ])
    : [{ data: [] }, { data: [] }];
  // the latest one stands, when there are two
  const paid = new Map(
    (
      (plans.data ?? []) as {
        user_id: string;
        billing_term: string;
        current_period_end: string;
        cancel_at_period_end: boolean;
      }[]
    ).map((s) => [
      s.user_id,
      {
        through: s.current_period_end,
        // the 12-month plan is one payment
        renews: s.billing_term !== "year" && !s.cancel_at_period_end,
      },
    ])
  );
  const who = new Map(
    (
      (users.data ?? []) as {
        clerk_id: string;
        first_name: string | null;
        last_name: string | null;
        email: string | null;
      }[]
    ).map((u) => [u.clerk_id, u])
  );
  const order = { submitted: 0, paid: 1, refused: 2 } as const;
  return rows
    .map((r): ClaimForAdmin => {
      const u = who.get(r.student_clerk_id);
      return {
        ...claimFrom(r),
        studentClerkId: r.student_clerk_id,
        studentName: u ? [u.first_name, u.last_name].filter(Boolean).join(" ") || null : null,
        email: u?.email ?? null,
        startScore: r.pro_guarantees?.start_score ?? 0,
        startDay: r.pro_guarantees?.start_day ?? "",
        finalReportId: r.final_report_id,
        finalRead: r.score_reports?.read_total ?? null,
        startReportId: r.pro_guarantees?.start_report_id ?? "",
        items: r.standing?.items ?? [],
        target: r.standing?.target ?? null,
        paid: paid.get(r.student_clerk_id) ?? null,
      };
    })
    .sort((a, b) => order[a.status] - order[b.status]);
}

/**
 * An admin approves or refuses a waiting claim; the reason is recorded, and the student is told by email
 * (`untold` when that did not go out). Approving grants the free Pro
 * here, from the day the Pro they already paid for ends (today, when none is running): a free month beside
 * paid time would be worth nothing. No money moves: a student who started under the earlier rules may have chosen their
 * payments back, which the admin refunds in Stripe by hand, so for them the choice must be said.
 */
export async function decideClaim(
  d: Decision,
  adminClerkId: string,
  now: Date = new Date()
): Promise<{ ok: boolean; error?: string; untold?: boolean }> {
  const { data } = await db()
    .from("pro_guarantee_claims")
    .select("id, status, student_clerk_id, pro_guarantees ( start_day )")
    .eq("id", d.id)
    .maybeSingle();
  const claim = data as unknown as {
    id: string;
    status: string;
    student_clerk_id: string;
    pro_guarantees: { start_day: string } | null;
  } | null;
  if (!claim) return { ok: false, error: "That claim was not found." };
  if (claim.status !== "submitted") return { ok: false, error: "That claim is already decided." };
  const startDay = claim.pro_guarantees?.start_day;
  if (d.decision === "paid" && !startDay)
    return { ok: false, error: "The start of this guarantee did not load. Try again." };
  const rules = startDay ? proRulesFor(startDay) : null;
  const remedy = d.decision === "paid" ? d.remedy : undefined;
  if (d.decision === "paid" && rules?.earlier && !remedy)
    return { ok: false, error: "They started under the earlier rules: say which they chose." };
  if (remedy === "refund" && !rules?.earlier)
    return { ok: false, error: "Only a student from the earlier rules may choose money back." };
  const gives = d.decision === "paid" && rules && remedy !== "refund" ? rules.freeProMonths : 0;
  let from = now;
  if (gives) {
    try {
      from = await paidThrough(claim.student_clerk_id, now);
    } catch (e) {
      console.error("[pro-guarantee] plan not read:", e instanceof Error ? e.message : e);
      return { ok: false, error: "Their plan did not load, so nothing was changed. Try again." };
    }
  }
  const { data: saved, error } = await db()
    .from("pro_guarantee_claims")
    .update({
      status: d.decision,
      ...(remedy ? { remedy } : {}),
      reason: d.reason || null,
      decided_by: adminClerkId,
      decided_at: now.toISOString(),
    })
    .eq("id", d.id)
    .eq("status", "submitted")
    .select("id");
  if (error || !saved?.length) return { ok: false, error: "That didn't save. Try again." };
  if (gives) {
    try {
      await grantPlan({
        userId: claim.student_clerk_id,
        planId: "pro",
        source: "admin",
        sourceRef: `pro-guarantee:${claim.id}`,
        startsAt: from.toISOString(),
        expiresAt: `${addDays(centralDay(from), gives * 31)}T12:00:00.000Z`,
      });
    } catch (e) {
      console.error("[pro-guarantee] free Pro not granted:", e instanceof Error ? e.message : e);
      return {
        ok: false,
        error:
          "Approved, but the free Pro was not added and no email went out. Add it by hand and write to them.",
      };
    }
  }
  // loaded here, not with the portal, which reads this file on every load
  const { tellClaimAnswer } = await import("./tell");
  const told = await tellClaimAnswer(
    claim.id,
    claim.student_clerk_id,
    d.decision === "refused"
      ? { reason: d.reason }
      : { gives: gives ? saysMonths(gives, centralDay(from)) : PRO_EARLIER_CLAIM.back }
  );
  return told ? { ok: true } : { ok: true, untold: true };
}
