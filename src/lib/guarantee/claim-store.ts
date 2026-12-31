import "server-only";
/*
 * The Cohort's and Private's guarantee, its database side (migration 20261231180000_guarantee_claims.sql). The
 * rules are claim-rules.ts and the counts facts.ts; this file reads what they need and saves the claim and its
 * answer. A read that fails throws: nothing is shown or decided on half the facts.
 */
import { centralDay } from "@/lib/dates/test-day";
import { GUARANTEE } from "@/lib/marketing/offer";
import { isPromisePlan, type PromisePlan } from "@/lib/parent/promise";
import { getClaimPurchase, getPlan } from "@/lib/plans";
import { requestPlanSource } from "@/lib/plans/request-source";
import { grantFreePro, paidThrough } from "@/lib/pro-guarantee/free-months";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import {
  CHOICES,
  claimOf,
  viewOf,
  type ClaimRefusal,
  type FinalReport,
  type Gauge,
  type GuaranteeClaim,
  type GuaranteeDecision,
  type GuaranteeRead,
  type GuaranteeView,
} from "./claim-rules";
import { givesFor } from "./claim-words";
import { guaranteeCounts } from "./facts";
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
  status: r.status,
  finalScore: r.final_score,
  result: r.result,
  remedy: r.remedy,
  reason: r.reason,
  sentAt: r.created_at,
  reportId: r.final_report_id,
});

/** The claim that stands (waiting or approved), else the latest refused one. */
async function claimFor(db: UntypedAdmin, clerkId: string): Promise<ClaimRow | null> {
  const rows = await read<ClaimRow[] | null>(
    db
      .from("guarantee_claims")
      .select(CLAIM_COLUMNS)
      .eq("student_clerk_id", clerkId)
      .order("created_at", { ascending: false })
      .limit(20)
  );
  return rows?.find((r) => r.status !== "refused") ?? rows?.[0] ?? null;
}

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
    sentDay: centralDay(new Date(r.created_at)),
    fake: r.review_verdict === "fake",
  }));
}

/** The plan whose guarantee the student has: the purchase whose claim is still open, else the plan they are on. */
async function coveredBy(clerkId: string, claim: ClaimRow | null, now: Date) {
  const source = requestPlanSource();
  const purchase = await getClaimPurchase(clerkId, source, now);
  if (purchase) return { plan: purchase.plan, purchase };
  const { planId } = await getPlan(clerkId, source, now);
  if (isPromisePlan(planId)) return { plan: planId, purchase: null };
  return claim ? { plan: claim.plan_id, purchase: null } : null;
}

async function readAll(student: Student, now: Date) {
  const db = untypedAdmin();
  const claim = await claimFor(db, student.clerkId);
  const covered = await coveredBy(student.clerkId, claim, now);
  if (!covered) return null;
  const [counts, start, reports] = await Promise.all([
    guaranteeCounts(db, student, covered.plan, now.getTime()),
    loadOfficialStart(db, student.clerkId),
    finalReports(db, student.clerkId),
  ]);
  const all: GuaranteeRead = {
    counts,
    start,
    purchase: covered.purchase,
    report: reports[0] ?? null,
    claim: claim && claimFrom(claim),
  };
  return { all, reports };
}

/** Where a student stands, read fresh; null when no such guarantee is theirs. */
export async function loadGuarantee(
  student: Student,
  now: Date = new Date()
): Promise<GuaranteeView | null> {
  const got = await readAll(student, now);
  return got && viewOf(got.all);
}

export type SendResult = { ok: true } | { ok: false; why: ClaimRefusal | "report" | "save" };

/** The student's claim: saved only when the rules say it is owed. */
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
  const verdict = claimOf(got.all, report);
  if (!verdict.owed) return { ok: false, why: verdict.why };
  const view = viewOf(got.all);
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
        behind: view.behind.map((b) => b.say),
        testDate: report.testDate,
      },
    });
  if (error) return { ok: false, why: error.code === "23505" ? "claimed" : "save" };
  return { ok: true };
}

/** A claim as an admin sees it. */
export interface GuaranteeClaimForAdmin extends GuaranteeClaim {
  plan: PromisePlan;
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
}

export async function adminGuaranteeClaims(): Promise<GuaranteeClaimForAdmin[]> {
  const db = untypedAdmin();
  type Full = ClaimRow & {
    student_clerk_id: string;
    start_score: number;
    target: number | null;
    standing: { gauges?: Gauge[]; behind?: string[]; testDate?: string | null } | null;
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
  const who = new Map((users ?? []).map((u) => [u.clerk_id, u]));
  const order = { submitted: 0, approved: 1, refused: 2 } as const;
  return rows
    .map((r): GuaranteeClaimForAdmin => {
      const u = who.get(r.student_clerk_id);
      return {
        ...claimFrom(r),
        plan: r.plan_id,
        studentId: u?.id ?? null,
        studentName: u ? [u.first_name, u.last_name].filter(Boolean).join(" ") || null : null,
        email: u?.email ?? null,
        startScore: r.start_score,
        target: r.target,
        finalRead: r.score_reports?.read_total ?? null,
        testDate: r.standing?.testDate ?? null,
        gauges: r.standing?.gauges ?? [],
        behind: r.standing?.behind ?? [],
      };
    })
    .sort((a, b) => order[a.status] - order[b.status]);
}

/**
 * An admin approves a waiting claim with what the family chose, or refuses it with the reason; the family is told
 * by email (`untold` when the student's did not go out). No money moves here: a refund is made in Stripe by
 * hand, and a free seat or free sessions are given on the person's page. Only the free Pro is added here.
 */
export async function decideGuaranteeClaim(
  d: GuaranteeDecision,
  adminClerkId: string,
  now: Date = new Date()
): Promise<{ ok: boolean; error?: string; untold?: boolean }> {
  const db = untypedAdmin();
  const claim = await read<
    (Pick<ClaimRow, "id" | "status" | "plan_id" | "result"> & { student_clerk_id: string }) | null
  >(
    db
      .from("guarantee_claims")
      .select("id, status, plan_id, result, student_clerk_id")
      .eq("id", d.id)
      .maybeSingle()
  ).catch(() => null);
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
  if (from) {
    try {
      await grantFreePro(
        claim.student_clerk_id,
        `guarantee:${claim.id}`,
        GUARANTEE.highStartProMonths,
        from
      );
    } catch (e) {
      console.error("[guarantee] free Pro not granted:", e instanceof Error ? e.message : e);
      return {
        ok: false,
        error:
          "Approved, but the free Pro was not added and no email went out. Add it by hand and write to them.",
      };
    }
  }
  const { tellGuaranteeAnswer } = await import("./claim-tell");
  const told = await tellGuaranteeAnswer(
    claim.id,
    claim.student_clerk_id,
    d.decision === "refused"
      ? { reason: d.reason }
      : {
          gives: givesFor(
            { remedy: d.remedy, result: claim.result, plan: claim.plan_id },
            from ? centralDay(from) : undefined
          ),
        }
  );
  return told ? { ok: true } : { ok: true, untold: true };
}
