/*
 * The guarantee of the Cohort, Private 10 and Private 20, for its page in Settings and its claim (offer.ts,
 * GUARANTEE; the Pro guarantee has its own rules, pro-guarantee/rules.ts). Pure: from what was counted, where
 * the student stands, and whether a final score is owed anything. Nothing here weighs "good faith": a claim is
 * turned back only by a rule that was plainly not met, and anything less plain is shown to the admin, who decides.
 */
import { z } from "zod";
import { GUARANTEE, MARCH_PROGRAM, PRIVATE_PACKAGES, guaranteedGain } from "@/lib/marketing/offer";
import { centralDay } from "@/lib/dates/test-day";
import {
  promiseStatus,
  weeklyTests,
  type PromiseInput,
  type PromisePlan,
  type PromiseState,
  type Requirement,
} from "@/lib/parent/promise";
import { addDays } from "@/lib/pro-guarantee/rules";
import type { StartState } from "./official-start";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Under half the target, half of it or more, or (from a start with no target) no higher score. */
export type ClaimResult = "full" | "half" | "higher";
export const CLAIM_REMEDIES = ["refund", "free", "pro-months"] as const;
export type ClaimRemedy = (typeof CLAIM_REMEDIES)[number];
/** What a family may choose for each result. */
export const CHOICES: Record<ClaimResult, readonly ClaimRemedy[]> = {
  full: ["refund", "free"],
  half: ["refund", "free"],
  higher: ["pro-months"],
};

export interface GuaranteeClaim {
  id: string;
  status: "submitted" | "approved" | "refused";
  finalScore: number;
  result: ClaimResult;
  remedy: ClaimRemedy | null;
  /** The reason the admin recorded, shown to the family when refused. */
  reason: string | null;
  sentAt: string;
  reportId: string | null;
}

/** One round gauge. */
export interface Gauge {
  key: "classes" | "tests" | "practice";
  /** Null with nothing to count yet (no practice has come due). */
  count: number | null;
  of: number;
  done: boolean;
}

export interface FinalReport {
  id: string;
  total: number | null;
  /** The SAT's own day. */
  testDate: string | null;
  /** The Central day the report was sent. */
  sentDay: string;
  fake: boolean;
}

export type ClaimRefusal =
  | "plan"
  | "no-start"
  | "work"
  | "unread"
  | "fake"
  | "sat-early"
  | "sat-other"
  | "sat-late"
  | "sent-late"
  | "kept"
  | "answered"
  | "claimed";

export interface GuaranteeView {
  plan: PromisePlan;
  startState: "in" | "review" | "none" | "unknown";
  startWhy: StartState["reviewWhy"];
  start: number | null;
  /** Null before a start, and from a start where the guarantee is a higher score. */
  target: number | null;
  state: PromiseState;
  gauges: Gauge[];
  /** The requirements that need something or are missed. */
  behind: Pick<Requirement, "key" | "state" | "say">[];
  /** The Cohort's own SAT; null for Private, or when it is not known. */
  satDay: string | null;
  /** Private: the last day for the SAT, once every session is booked or held. */
  satBy: string | null;
  /** The SAT has come, so the new score report is asked for. */
  afterSat: boolean;
  report: Omit<FinalReport, "fake"> | null;
  /** Why the newest final report is owed nothing; null when owed, or with no report. */
  why: ClaimRefusal | null;
  result: ClaimResult | null;
  claim: GuaranteeClaim | null;
}

export interface GuaranteeRead {
  counts: Omit<PromiseInput, "baseline">;
  start: StartState;
  /** The purchase a claim is made on, and the SAT day it follows; null without one. */
  purchase: { plan: PromisePlan; satDay: string | null } | null;
  /** The newest final report the student sent. */
  report: FinalReport | null;
  /** The claim that stands, else the latest refused one. */
  claim: GuaranteeClaim | null;
}

export const startStateOf = (s: StartState): GuaranteeView["startState"] =>
  s.unknown ? "unknown" : s.start ? "in" : s.inReview ? "review" : "none";

export function targetOf(plan: PromisePlan, start: number): number | null {
  const gain = guaranteedGain(start, GUARANTEE.trackOf[plan]);
  return gain === null ? null : Math.min(GUARANTEE.topScore, start + gain);
}

/** What a final score comes to: null when the guarantee was kept. */
export function resultOf(plan: PromisePlan, start: number, final: number): ClaimResult | null {
  if (final >= GUARANTEE.topScore) return null;
  const target = targetOf(plan, start);
  if (target === null) return final > start ? null : "higher";
  if (final >= target) return null;
  return final - start >= (target - start) / 2 ? "half" : "full";
}

const heldDays = (r: GuaranteeRead) =>
  r.counts.held.map((h) => centralDay(new Date(h.startsAt))).sort();

/** Whether this final report is owed something. */
export function claimOf(
  r: GuaranteeRead,
  report: FinalReport
): { owed: true; result: ClaimResult } | { owed: false; why: ClaimRefusal } {
  const no = (why: ClaimRefusal) => ({ owed: false as const, why });
  const { plan } = r.counts;
  if (r.claim && r.claim.status !== "refused") return no("claimed");
  if (r.claim?.reportId === report.id) return no("answered");
  if (!r.purchase) return no("plan");
  if (!r.start.start) return no("no-start");
  if (report.fake) return no("fake");
  if (report.total === null || !report.testDate || !ISO_DAY.test(report.testDate))
    return no("unread");
  const result = resultOf(plan, r.start.start.score, report.total);
  if (!result) return no("kept");
  const last = heldDays(r).at(-1);
  if (plan === "cohort") {
    if (r.purchase.satDay && report.testDate !== r.purchase.satDay) return no("sat-other");
  } else {
    if (!last) return no("work");
    if (report.testDate < last) return no("sat-early");
    if (report.testDate > addDays(last, GUARANTEE.private.satWithinDays)) return no("sat-late");
  }
  if (report.sentDay > addDays(report.testDate, GUARANTEE.claimDays)) return no("sent-late");
  const { requirements } = promiseStatus({ ...r.counts, baseline: "in" });
  if (
    requirements.some((q) => q.state === "missed" || (q.key === "practice" && q.state === "warn"))
  )
    return no("work");
  return { owed: true, result };
}

function gaugesOf(counts: GuaranteeRead["counts"], reqs: readonly Requirement[]): Gauge[] {
  const cohort = counts.plan === "cohort";
  const of = (key: Gauge["key"]) => reqs.find((q) => q.key === key)!;
  const weeks = weeklyTests(counts, cohort ? { most: MARCH_PROGRAM.weeks } : {});
  const sessions = cohort
    ? GUARANTEE.minClassesAttended
    : PRIVATE_PACKAGES.find((p) => p.id === counts.plan)!.hours;
  const tests = cohort ? MARCH_PROGRAM.fullLengthTests : weeks.weeks + (weeks.over ? 0 : 1);
  const classes = Math.min(sessions, of("classes").count ?? 0);
  const taken = of("tests").count ?? 0;
  const practice = of("practice").count ?? null;
  return [
    { key: "classes", count: classes, of: sessions, done: classes >= sessions },
    { key: "tests", count: taken, of: tests, done: weeks.over && taken >= tests },
    {
      key: "practice",
      count: practice,
      of: GUARANTEE.practicePct,
      done: practice !== null && practice >= GUARANTEE.practicePct,
    },
  ];
}

export function viewOf(r: GuaranteeRead): GuaranteeView {
  const { counts, start, purchase } = r;
  const startState = startStateOf(start);
  const status = promiseStatus({ ...counts, baseline: startState });
  const today = centralDay(new Date(counts.now));
  const cohort = counts.plan === "cohort";
  const score = start.start?.score ?? null;
  const last = counts.until ? centralDay(new Date(counts.until)) : null;
  const verdict = r.report ? claimOf(r, r.report) : null;
  return {
    plan: counts.plan,
    startState,
    startWhy: start.reviewWhy,
    start: score,
    target: score === null ? null : targetOf(counts.plan, score),
    state: status.state,
    gauges: gaugesOf(counts, status.requirements),
    behind: status.requirements
      .filter((q) => q.state === "missed" || q.state === "warn")
      .map(({ key, state, say }) => ({ key, state, say })),
    satDay: cohort ? (purchase?.satDay ?? null) : null,
    satBy: cohort || !last ? null : addDays(last, GUARANTEE.private.satWithinDays),
    afterSat:
      (purchase?.satDay ? today >= purchase.satDay : false) ||
      (!cohort && last !== null && today >= last),
    report: r.report && {
      id: r.report.id,
      total: r.report.total,
      testDate: r.report.testDate,
      sentDay: r.report.sentDay,
    },
    why: verdict && !verdict.owed ? verdict.why : null,
    result: verdict?.owed ? verdict.result : null,
    claim: r.claim,
  };
}

/** The student's claim: the final report they sent. */
export const guaranteeClaimSchema = z.object({ reportId: z.string().uuid() }).strict();

/** An admin's decision. An approval says what the family chose, a refusal why. */
export const guaranteeDecisionSchema = z.discriminatedUnion("decision", [
  z
    .object({
      id: z.string().uuid(),
      decision: z.literal("approved"),
      remedy: z.enum(CLAIM_REMEDIES),
      reason: z.string().trim().max(1000).optional(),
    })
    .strict(),
  z
    .object({
      id: z.string().uuid(),
      decision: z.literal("refused"),
      reason: z.string().trim().min(3).max(1000),
    })
    .strict(),
]);
export type GuaranteeDecision = z.infer<typeof guaranteeDecisionSchema>;
