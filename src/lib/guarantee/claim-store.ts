import "server-only";
/*
 * The Cohort's and Private's guarantee, its database side (migration 20261231180000_guarantee_claims.sql). The
 * rules are claim-rules.ts and the counts facts.ts; this file reads what they need and saves the claim and its
 * answer. A read that fails throws: nothing is shown or decided on half the facts.
 */
import { centralDay } from "@/lib/dates/test-day";
import { twice } from "@/lib/db/twice";
import { GUARANTEE } from "@/lib/marketing/offer";
import { isPromisePlan, type PromisePlan } from "@/lib/parent/promise";
import { getClaimPurchases, getPlan, taughtPurchases } from "@/lib/plans";
import type { ClaimPurchase } from "@/lib/plans/claim-window";
import type { PlanDataSource } from "@/lib/plans/plan-data";
import { requestPlanSource } from "@/lib/plans/request-source";
import { grantFreePro, paidThrough } from "@/lib/pro-guarantee/free-months";
import { sayDay } from "@/lib/pro-guarantee/words";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import {
  CHOICES,
  claimOf,
  countsLost,
  openLines,
  viewOf,
  type ClaimRefusal,
  type ClaimRemedy,
  type FinalReport,
  type Gauge,
  type GuaranteeClaim,
  type GuaranteeDecision,
  type GuaranteeRead,
  type GuaranteeView,
  type Takes,
} from "./claim-rules";
import { givesFor } from "./claim-words";
import { guaranteeCounts } from "./facts";
import { boughtLate, paidFor } from "./first-class";
import { loadOfficialStart } from "./official-start";

export interface Student {
  /** users.id */
  id: string;
  clerkId: string;
}

async function read<T>(
  query: PromiseLike<{ data: unknown; error: { message: string } | null }>
): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(`guarantee claims: ${error.message}`);
  return data as T;
}

interface ClaimRow {
  id: string;
  plan_id: PromisePlan;
  status: GuaranteeClaim["status"];
  final_score: number;
  final_report_id: string | null;
  result: GuaranteeClaim["result"];
  remedy: GuaranteeClaim["remedy"];
  reason: string | null;
  created_at: string;
}
const CLAIM_COLUMNS =
  "id, plan_id, status, final_score, final_report_id, result, remedy, reason, created_at";
const claimFrom = (r: ClaimRow): GuaranteeClaim => ({
  id: r.id,
  plan: r.plan_id,
  status: r.status,
  finalScore: r.final_score,
  result: r.result,
  remedy: r.remedy,
  reason: r.reason,
  sentAt: r.created_at,
  reportId: r.final_report_id,
});

/** Every claim the student sent, newest first. */
const claimsOf = async (db: UntypedAdmin, clerkId: string): Promise<ClaimRow[]> =>
  (await read<ClaimRow[] | null>(
    db
      .from("guarantee_claims")
      .select(CLAIM_COLUMNS)
      .eq("student_clerk_id", clerkId)
      .order("created_at", { ascending: false })
  )) ?? [];

interface ReportRow {
  id: string;
  created_at: string;
  read_total: number | null;
  read_test_date: string | null;
  student_total: number | null;
  student_test_date: string | null;
  corrected_at: string | null;
  review_verdict: "real" | "fake" | null;
}

/** The final reports the student sent, newest first: from the portal, or by their seat's link. */
async function finalReports(db: UntypedAdmin, clerkId: string): Promise<FinalReport[]> {
  const seats = await read<{ id: string }[] | null>(
    db.from("seat_reservations").select("id").eq("clerk_user_id", clerkId)
  );
  const mine = [
    `student_clerk_id.eq.${clerkId}`,
    ...(seats?.length ? [`reservation_id.in.(${seats.map((s) => s.id).join(",")})`] : []),
  ].join(",");
  const rows = await read<ReportRow[] | null>(
    db
      .from("score_reports")
      .select(
        "id, created_at, read_total, read_test_date, student_total, student_test_date, corrected_at, review_verdict"
      )
      .eq("kind", "after")
      .or(mine)
      .order("created_at", { ascending: false })
      .limit(20)
  );
  return (rows ?? []).map((r) => ({
    id: r.id,
    total: r.corrected_at ? r.student_total : r.read_total,
    testDate: r.corrected_at ? r.student_test_date : r.read_test_date,
    sentAt: r.created_at,
    fake: r.review_verdict === "fake",
  }));
}

/** One program the student's guarantee may be about, and the final reports sent for it, newest first. */
interface Covered {
  plan: PromisePlan;
  /** Null for a plan that was given, not bought. */
  purchase: ClaimPurchase | null;
  /** Its claim days are not over. */
  open: boolean;
  reports: FinalReport[];
}

/** The purchase a report was sent for: of those whose claim was open at that moment, the one that ends on the
 *  report's SAT, whichever plan it is; else Private's, since a Cohort ends on one SAT only; else the first. A report
 *  sent in time keeps the claim, however late the claim itself is read, answered or sent again. */
async function purchaseFor(clerkId: string, report: FinalReport, source: PlanDataSource) {
  const open = await getClaimPurchases(clerkId, source, new Date(report.sentAt));
  return (
    open.find((p) => p.satDay === report.testDate) ??
    (report.testDate ? open.find((p) => p.plan !== "cohort") : null) ??
    open[0] ??
    null
  );
}

/** Every program the student's guarantee may be about, the one to settle first in front: those whose claim days are
 *  over but with a report sent in time, then those still open, then the plan they are on without a purchase. */
async function programsOf(
  clerkId: string,
  claim: ClaimRow | null,
  reports: readonly FinalReport[],
  now: Date
): Promise<{ programs: Covered[]; takes: Takes }> {
  const source = requestPlanSource();
  const [open, plan, owners] = await Promise.all([
    getClaimPurchases(clerkId, source, now),
    getPlan(clerkId, source, now),
    Promise.all(reports.map((r) => purchaseFor(clerkId, r, source))),
  ]);
  const onPlan = isPromisePlan(plan.planId) ? plan.planId : null;
  // what ownerFor takes (score-reports/store.ts), so the page never offers an upload that would be refused
  const takes: Takes = {
    start: onPlan !== null || Boolean(plan.cohortOpens),
    final: open.length > 0 || onPlan !== null,
  };
  const over = new Map(
    owners.flatMap((p) => (p && !open.some((o) => o.id === p.id) ? [[p.id, p] as const] : []))
  );
  const programs = [...over.values(), ...open].map(
    (purchase): Covered => ({
      plan: purchase.plan,
      purchase,
      open: open.includes(purchase),
      reports: reports.filter((_, i) => owners[i]?.id === purchase.id),
    })
  );
  const unowned = reports.filter((_, i) => !owners[i]);
  if (!open.length && onPlan)
    programs.push({ plan: onPlan, purchase: null, open: true, reports: unowned });
  if (!programs.length && claim)
    programs.push({ plan: claim.plan_id, purchase: null, open: false, reports: unowned });
  return { programs, takes };
}

/** What makes the student's purchases one for the founder to weigh, for Admin. */
function purchasesEye(bought: number, purchase: ClaimPurchase | null): string[] {
  const { paidSat, satDay } = purchase ?? {};
  return [
    ...(bought > 1 ? [`bought ${bought} programs`] : []),
    ...(paidSat && satDay && paidSat !== satDay
      ? [
          `paid for the SAT of ${sayDay(paidSat)}, and their class ends on the SAT of ${sayDay(satDay)}`,
        ]
      : []),
  ];
}

async function readAll(student: Student, now: Date) {
  const db = untypedAdmin();
  const [claims, reports] = await Promise.all([
    claimsOf(db, student.clerkId),
    finalReports(db, student.clerkId),
  ]);
  // the guarantee is once a student, so a claim that stands is theirs whichever program is read
  const stands = claims.find((c) => c.status !== "refused") ?? null;
  const [{ programs, takes }, bought] = await Promise.all([
    programsOf(student.clerkId, stands ?? claims[0] ?? null, reports, now),
    taughtPurchases(student.clerkId, requestPlanSource()),
  ]);
  if (!programs.length) return null;
  const start = await loadOfficialStart(db, student.clerkId);
  const today = centralDay(now);
  const satOf = (p: Covered) => p.purchase?.satDay ?? null;
  const read = async (of: Covered) => {
    // the programs before it, whose classes and work are not this one's: also one whose claim days are over by now
    const then = of.purchase
      ? await getClaimPurchases(
          student.clerkId,
          requestPlanSource(),
          new Date(of.purchase.boughtAt)
        )
      : [];
    const { counts, classAt, before, eye } = await guaranteeCounts(
      db,
      student,
      of.plan,
      now.getTime(),
      of.purchase && {
        ...of.purchase,
        after:
          [...then.map((p) => p.satDay), ...programs.map(satOf)]
            .flatMap((d) => d ?? [])
            .filter((d) => d < (satOf(of) ?? "9999"))
            .sort()
            .at(-1) ?? null,
      }
    );
    // while another program's claim days run, its report can be sent from this page, and a refusal is shown on it
    const others = programs.filter((p) => p !== of);
    const elsewhere = (c: ClaimRow) =>
      others.some((p) => !p.open && p.reports.some((r) => r.id === c.final_report_id));
    const claim = stands ?? claims.find((c) => !elsewhere(c)) ?? null;
    const waits = others.find((p) => p.open && !p.reports.length && (satOf(p) ?? "9999") < today);
    const history = [...purchasesEye(bought.length, of.purchase), ...eye];
    const { late, eye: paidEye } =
      of.purchase?.plan === "cohort"
        ? boughtLate({
            paid: await paidFor(db, of.purchase),
            firstAt: classAt,
            satDay: of.purchase.satDay,
            plain: !history.length,
          })
        : { late: false, eye: [] };
    // every class counts from the first (founder, 2026-12-31): one they had no seat for yet is not excused by code
    const seatEye =
      before && !late && !history.length
        ? [
            `${before === 1 ? "1 class was" : `${before} classes were`} held before their seat was given`,
          ]
        : [];
    const all: GuaranteeRead = {
      counts,
      start,
      purchase: of.purchase,
      eye: [...history, ...paidEye, ...seatEye],
      // one that was sent and taken in is answered, not taken back
      late: late && !stands,
      earlierSat: stands ? null : ((waits && satOf(waits)) ?? null),
      report: of.reports[0] ?? null,
      claim: claim && claimFrom(claim),
      answered: claims.flatMap((c) => (c.status === "refused" ? [c.final_report_id] : [])),
      takes: { ...takes, final: takes.final && (of.open || !!waits) },
    };
    return { of, all };
  };
  const every = await Promise.all(programs.map(read));
  const verdictOf = ({ all }: (typeof every)[number]) => all.report && claimOf(all, all.report);
  const begun = ({ all }: (typeof every)[number]) =>
    all.counts.firstAt !== null && Date.parse(all.counts.firstAt) <= now.getTime();
  // the program the page is about: one whose report is still to settle, then the one running, then one that waits
  // for its report. A finished program never hides the next once that has begun, or once nothing can come of it
  const shown =
    every.find((x) => {
      if (stands?.status === "submitted")
        return x.of.reports.some((r) => r.id === stands.final_report_id);
      // once its claim days are over, a claim never sent gives way to a program that has begun
      if (!x.of.open && every.some((next) => next.of.open && begun(next))) return false;
      const verdict = verdictOf(x);
      return verdict && (verdict.owed || (verdict.why === "unread" && x.of.open));
    }) ??
    every.find((x) => begun(x) && (satOf(x.of) ?? "9999") >= today) ??
    every.find((x) => x.of.open && !verdictOf(x) && !countsLost(x.all)) ??
    every.find((x) => x.of.open && !verdictOf(x)) ??
    every[0];
  /** As it stood for the program this report was sent for. */
  const readFor = (reportId: string) =>
    (every.find((x) => x.of.reports.some((r) => r.id === reportId)) ?? shown).all;
  return { all: shown.all, reports, readFor };
}

/** Whether the Guarantee page stays for someone who bought a taught plan, once its claim days are over: they sent a
 *  claim, or a report in time for one. Never fails the portal: unread, the folder is not shown. */
export async function guaranteeStays(
  clerkId: string,
  bought: { plan: string | null; bought: boolean } | null | undefined
): Promise<boolean> {
  if (!bought?.bought || bought.plan) return false;
  try {
    const db = untypedAdmin();
    if ((await claimsOf(db, clerkId)).length) return true;
    const source = requestPlanSource();
    for (const report of await finalReports(db, clerkId))
      if (await purchaseFor(clerkId, report, source)) return true;
    return false;
  } catch (e) {
    console.error("[guarantee] folder not read:", e instanceof Error ? e.message : e);
    return false;
  }
}

/** The facts a student's guarantee is judged by, read fresh; null when no such guarantee is theirs. The parent's page
 *  reads them too, so it never disagrees with the student's. */
export const readGuarantee = async (
  student: Student,
  now: Date = new Date()
): Promise<GuaranteeRead | null> => (await readAll(student, now))?.all ?? null;

/** Where a student stands, read fresh; null when no such guarantee is theirs. */
export async function loadGuarantee(
  student: Student,
  now: Date = new Date()
): Promise<GuaranteeView | null> {
  const read = await readGuarantee(student, now);
  return read && viewOf(read);
}

export type SendResult = { ok: true } | { ok: false; why: ClaimRefusal | "report" | "save" };

/** The student's claim: saved when the rules say it is owed, or leave it to the founder (`standing.eye`). */
export async function sendGuaranteeClaim(
  student: Student,
  input: { reportId: string },
  now: Date = new Date()
): Promise<SendResult> {
  const got = await readAll(student, now);
  if (!got) return { ok: false, why: "plan" };
  const report = got.reports.find((r) => r.id === input.reportId);
  if (!report) return { ok: false, why: "report" };
  // the start could not be read: nothing is judged on that
  if (got.all.start.unknown) return { ok: false, why: "save" };
  const all = got.readFor(report.id);
  const verdict = claimOf(all, report);
  if (!verdict.owed) return { ok: false, why: verdict.why };
  const view = viewOf(all);
  const { error } = await untypedAdmin()
    .from("guarantee_claims")
    .insert({
      student_clerk_id: student.clerkId,
      plan_id: view.plan,
      start_score: view.start,
      target: view.target,
      final_score: report.total,
      final_report_id: report.id,
      result: verdict.result,
      standing: {
        gauges: view.gauges,
        behind: openLines(all),
        eye: verdict.eye,
        testDate: report.testDate,
      },
    });
  if (error) return { ok: false, why: error.code === "23505" ? "claimed" : "save" };
  return { ok: true };
}

/** A claim as an admin sees it. */
export interface GuaranteeClaimForAdmin extends GuaranteeClaim {
  studentId: string | null;
  studentName: string | null;
  email: string | null;
  startScore: number;
  target: number | null;
  /** The total read from the report itself; the claim's own is the student's, when they typed it in. */
  finalRead: number | null;
  testDate: string | null;
  gauges: Gauge[];
  /** What was still open when it was sent, in words. */
  behind: string[];
  /** Why the rules did not decide it alone; empty when they did. */
  eye: string[];
  /** Approved with free Pro that was never added: the page offers to add it. */
  owesMonths: boolean;
}

export async function adminGuaranteeClaims(): Promise<GuaranteeClaimForAdmin[]> {
  const db = untypedAdmin();
  type Full = ClaimRow & {
    student_clerk_id: string;
    start_score: number;
    target: number | null;
    standing: {
      gauges?: Gauge[];
      behind?: string[];
      eye?: string[];
      testDate?: string | null;
    } | null;
    score_reports: { read_total: number | null } | null;
  };
  const rows =
    (await read<Full[] | null>(
      db
        .from("guarantee_claims")
        .select(
          `${CLAIM_COLUMNS}, student_clerk_id, start_score, target, standing, score_reports ( read_total )`
        )
        .order("created_at", { ascending: false })
        .limit(200)
    )) ?? [];
  if (!rows.length) return [];
  const users = await read<
    | {
        id: string;
        clerk_id: string;
        first_name: string | null;
        last_name: string | null;
        email: string | null;
      }[]
    | null
  >(
    db
      .from("users")
      .select("id, clerk_id, first_name, last_name, email")
      .in("clerk_id", [...new Set(rows.map((r) => r.student_clerk_id))])
  );
  const free = rows.filter((r) => r.status === "approved" && r.remedy === "pro-months");
  const added = await monthsAdded(
    db,
    free.map((r) => r.id)
  );
  const who = new Map((users ?? []).map((u) => [u.clerk_id, u]));
  const order = { submitted: 0, approved: 1, refused: 2 } as const;
  return rows
    .map((r): GuaranteeClaimForAdmin => {
      const u = who.get(r.student_clerk_id);
      return {
        ...claimFrom(r),
        studentId: u?.id ?? null,
        studentName: u ? [u.first_name, u.last_name].filter(Boolean).join(" ") || null : null,
        email: u?.email ?? null,
        startScore: r.start_score,
        target: r.target,
        finalRead: r.score_reports?.read_total ?? null,
        testDate: r.standing?.testDate ?? null,
        gauges: r.standing?.gauges ?? [],
        behind: r.standing?.behind ?? [],
        eye: r.standing?.eye ?? [],
        owesMonths: free.includes(r) && !added.has(r.id),
      };
    })
    .sort((a, b) => order[a.status] - order[b.status]);
}

const monthsRef = (claimId: string) => `guarantee:${claimId}`;

/** Which claims' free Pro was really added, read from the plans themselves. */
async function monthsAdded(db: UntypedAdmin, claimIds: readonly string[]): Promise<Set<string>> {
  if (!claimIds.length) return new Set();
  const rows = await read<{ source_ref: string }[] | null>(
    db
      .from("plan_grants")
      .select("source_ref")
      .eq("source", "admin")
      .in("source_ref", claimIds.map(monthsRef))
  );
  const got = new Set(rows?.map((r) => r.source_ref));
  return new Set(claimIds.filter((id) => got.has(monthsRef(id))));
}

type Decided = Pick<ClaimRow, "id" | "status" | "plan_id" | "result" | "remedy"> & {
  student_clerk_id: string;
};
const decidedClaim = (db: UntypedAdmin, id: string) =>
  read<Decided | null>(
    db
      .from("guarantee_claims")
      .select("id, status, plan_id, result, remedy, student_clerk_id")
      .eq("id", id)
      .maybeSingle()
  ).catch(() => null);

/** Tells the family what an approved claim brings. */
async function tellApproved(claim: Decided, remedy: ClaimRemedy, from: Date | null) {
  const { tellGuaranteeAnswer } = await import("./claim-tell");
  return tellGuaranteeAnswer(claim.id, claim.student_clerk_id, {
    gives: givesFor(
      { remedy, result: claim.result, plan: claim.plan_id },
      from ? centralDay(from) : undefined
    ),
  });
}

/** Adds the free Pro of an approved claim, once: a plan is kept once for its reference, so a second press, or one
 *  whose answer was lost, finds the first. */
async function addMonths(claim: Decided, from: Date): Promise<boolean> {
  try {
    await twice(() =>
      grantFreePro(claim.student_clerk_id, monthsRef(claim.id), GUARANTEE.highStartProMonths, from)
    );
    return true;
  } catch (e) {
    console.error("[guarantee] free Pro not granted:", e instanceof Error ? e.message : e);
    return false;
  }
}

export interface DecideResult {
  ok: boolean;
  error?: string;
  /** The student's email did not go out. */
  untold?: boolean;
  /** Approved, but the free Pro was not added yet: finishGuaranteeClaim adds it. */
  unadded?: boolean;
}

/**
 * An admin approves a waiting claim with what the family chose, or refuses it with the reason; the family is told
 * by email (`untold` when the student's did not go out). No money moves here: a refund is made in Stripe by
 * hand, and a free seat or free sessions are given on the person's page. Only the free Pro is added here; when
 * that fails nobody is told yet, and the Claims page offers it again.
 */
export async function decideGuaranteeClaim(
  d: GuaranteeDecision,
  adminClerkId: string,
  now: Date = new Date()
): Promise<DecideResult> {
  const db = untypedAdmin();
  const claim = await decidedClaim(db, d.id);
  if (!claim) return { ok: false, error: "That claim was not found." };
  if (claim.status !== "submitted") return { ok: false, error: "That claim is already decided." };
  const remedy = d.decision === "approved" ? d.remedy : null;
  if (remedy && !CHOICES[claim.result].includes(remedy))
    return { ok: false, error: "That is not one of the things this result gives." };
  let from: Date | null = null;
  if (remedy === "pro-months") {
    try {
      from = await paidThrough(claim.student_clerk_id, now);
    } catch (e) {
      console.error("[guarantee] plan not read:", e instanceof Error ? e.message : e);
      return { ok: false, error: "Their plan did not load, so nothing was changed. Try again." };
    }
  }
  const { data: saved, error } = await db
    .from("guarantee_claims")
    .update({
      status: d.decision,
      remedy,
      reason: d.reason || null,
      decided_by: adminClerkId,
      decided_at: now.toISOString(),
    })
    .eq("id", d.id)
    .eq("status", "submitted")
    .select("id");
  if (error || !saved?.length) return { ok: false, error: "That didn't save. Try again." };
  if (from && !(await addMonths(claim, from))) return { ok: true, unadded: true };
  let told: boolean;
  if (d.decision === "refused") {
    const { tellGuaranteeAnswer } = await import("./claim-tell");
    told = await tellGuaranteeAnswer(claim.id, claim.student_clerk_id, { reason: d.reason });
  } else told = await tellApproved(claim, d.remedy, from);
  return told ? { ok: true } : { ok: true, untold: true };
}

/** Adds the free Pro an approved claim is still owed, and then tells the family. */
export async function finishGuaranteeClaim(
  id: string,
  now: Date = new Date()
): Promise<DecideResult> {
  const db = untypedAdmin();
  const claim = await decidedClaim(db, id);
  if (!claim) return { ok: false, error: "That claim was not found." };
  if (claim.status !== "approved" || claim.remedy !== "pro-months")
    return { ok: false, error: "That claim gives no free Pro." };
  let from: Date;
  try {
    // added meanwhile: nothing more to give
    if ((await monthsAdded(db, [id])).size) return { ok: true };
    from = await paidThrough(claim.student_clerk_id, now);
  } catch (e) {
    console.error("[guarantee] plan not read:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Their plan did not load, so nothing was changed. Try again." };
  }
  if (!(await addMonths(claim, from)))
    return { ok: false, error: "The free Pro was not added. Try again in a moment." };
  return (await tellApproved(claim, claim.remedy, from))
    ? { ok: true }
    : { ok: true, untold: true };
}
