/*
 * The guarantee of the Cohort, Private 10 and Private 20, for its page in Settings and its claim (offer.ts,
 * GUARANTEE; the Pro guarantee has its own rules, pro-guarantee/rules.ts). Pure: from what was counted, where
 * the student stands, and whether a final score is owed anything. Nothing here weighs "good faith": a claim is
 * turned back only by a rule that was plainly not met, and anything less plain is shown to the admin, who decides.
 * That is for a plain history: one taught purchase and one class seat (seats.ts). For any other (`eye`), no claim is
 * refused on classes, tests, work or which SAT, nothing is called lost, and Admin is told why it needs an eye.
 */
import { z } from "zod";
import { GUARANTEE, MARCH_PROGRAM, PRIVATE_PACKAGES, guaranteedGain } from "@/lib/marketing/offer";
import { centralDay } from "@/lib/dates/test-day";
import { isClaimOpen } from "@/lib/plans/purchase-access";
import {
  asOfSat,
  packageGoesOn,
  promiseStatus,
  weeklyTests,
  type PromiseInput,
  type PromisePlan,
  type PromiseState,
  type PromiseStatus,
  type Requirement,
} from "@/lib/parent/promise";
import { addDays } from "@/lib/pro-guarantee/rules";
import { sayDay } from "@/lib/pro-guarantee/words";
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
  /** The plan it was sent for, which is what it is answered with, whatever the student is on now. */
  plan: PromisePlan;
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
  sentAt: string;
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
  | "claimed"
  | "late";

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
  behind: Pick<Requirement, "key" | "state" | "say" | "makeUp">[];
  /** The founder weighs this one by hand: the page keeps to the counts. */
  byHand: boolean;
  /** Paid for after the first class: no guarantee, and the page says only that. */
  late: boolean;
  /** The Cohort's own SAT; null for Private, or when it is not known. */
  satDay: string | null;
  /** Private: the last day for the SAT, once every session is booked or held. */
  satBy: string | null;
  /** The SAT has come, so the new score report is asked for. */
  afterSat: boolean;
  /** The SAT of an earlier program whose score report can still be sent, while a later one is shown. */
  earlierSat: string | null;
  report: Omit<FinalReport, "fake"> | null;
  /** Why the newest final report is owed nothing; null when owed, or with no report. */
  why: ClaimRefusal | null;
  result: ClaimResult | null;
  claim: GuaranteeClaim | null;
  /** The score reports the server takes from them now. */
  takes: Takes;
}

/** Whether a starting report, and the final one, can still be uploaded (score-reports/store.ts, ownerFor). */
export interface Takes {
  start: boolean;
  final: boolean;
}

export interface GuaranteeRead {
  counts: Omit<PromiseInput, "baseline">;
  start: StartState;
  /** The purchase a claim is made on, and the SAT day it follows; null without one. */
  purchase: { plan: PromisePlan; satDay: string | null; paidSat?: string | null } | null;
  /** Why the founder weighs this one, a line each; empty for a plain history. */
  eye: readonly string[];
  /** Paid for after the first class (first-class.ts): no guarantee, unless a claim stands. */
  late?: boolean;
  earlierSat?: string | null;
  /** The final report the claim is made with: the newest, or once the claim days are over the newest sent in time. */
  report: FinalReport | null;
  /** The claim that stands, else the latest refused one. */
  claim: GuaranteeClaim | null;
  /** The reports of every refused claim: each was answered. */
  answered: readonly (string | null)[];
  takes: Takes;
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

const heldDays = (counts: GuaranteeRead["counts"]) =>
  counts.held.map((h) => centralDay(new Date(h.startsAt))).sort();

/** Why a claim with this report needs the founder's eye, a line each for Admin; empty when the rules decide alone. */
function needsEye(r: GuaranteeRead, report: FinalReport, reqs: readonly Requirement[]): string[] {
  const { purchase } = r;
  const eye = [...r.eye];
  const classes = reqs.find((q) => q.key === "classes")!;
  if (r.counts.plan === "cohort" && !classes.count && classes.state !== "missed")
    eye.push("no class attended on record");
  // which SAT is theirs is sure only when the class still ends on the one the seat was paid for
  const sure = !eye.length && purchase?.paidSat === purchase?.satDay;
  if (
    r.counts.plan === "cohort" &&
    purchase?.satDay &&
    report.testDate !== purchase.satDay &&
    !sure
  )
    eye.push(`their class ends on the SAT of ${sayDay(purchase.satDay)}`);
  return eye;
}

/** Whether this final report is owed something. `eye`: not by the rules alone, the founder weighs it. */
export function claimOf(
  r: GuaranteeRead,
  report: FinalReport
): { owed: true; result: ClaimResult; eye: string[] } | { owed: false; why: ClaimRefusal } {
  const no = (why: ClaimRefusal) => ({ owed: false as const, why });
  const { plan } = r.counts;
  if (r.claim && r.claim.status !== "refused") return no("claimed");
  if (r.late) return no("late");
  if (r.answered.includes(report.id)) return no("answered");
  if (!r.purchase) return no("plan");
  if (!r.start.start) return no("no-start");
  if (report.fake) return no("fake");
  if (report.total === null || !report.testDate || !ISO_DAY.test(report.testDate))
    return no("unread");
  const sent = centralDay(new Date(report.sentAt));
  // a report cannot hold a test that had not happened when it was sent: the day was read or typed wrong
  if (report.testDate > sent) return no("unread");
  const result = resultOf(plan, r.start.start.score, report.total);
  if (!result) return no("kept");
  if (!isClaimOpen(report.testDate, new Date(report.sentAt))) return no("sent-late");
  const cohort = plan === "cohort";
  // a program still running has nothing to claim yet, also when the SAT that was paid for is not on record
  const { satDay, paidSat } = r.purchase;
  if (cohort && !r.eye.length && satDay && sent < satDay && report.testDate !== paidSat)
    return no("sat-other");
  const counts = asOfSat(r.counts, (cohort && r.purchase.satDay) || report.testDate);
  const { requirements } = promiseStatus({ ...counts, baseline: "in" });
  const eye = needsEye(r, report, requirements);
  if (eye.length) return { owed: true, result, eye };
  if (cohort) {
    if (r.purchase.satDay && report.testDate !== r.purchase.satDay) return no("sat-other");
  } else {
    // the package's own sessions come before the SAT; one added after it changes nothing
    if (packageGoesOn(counts, report.testDate)) return no("sat-early");
    const last = heldDays(counts).at(-1);
    if (!last) return no("work");
    if (report.testDate > addDays(last, GUARANTEE.private.satWithinDays)) return no("sat-late");
  }
  if (
    requirements.some((q) => q.state === "missed" || (q.key === "practice" && q.state === "warn"))
  )
    return no("work");
  return { owed: true, result, eye };
}

function gaugesOf(counts: GuaranteeRead["counts"], reqs: readonly Requirement[]): Gauge[] {
  const cohort = counts.plan === "cohort";
  const of = (key: Gauge["key"]) => reqs.find((q) => q.key === key)!;
  const weeks = weeklyTests(counts, cohort ? { most: MARCH_PROGRAM.weeks } : {});
  const sessions = cohort
    ? GUARANTEE.minClassesAttended
    : PRIVATE_PACKAGES.find((p) => p.id === counts.plan)!.hours;
  const tests = cohort
    ? Math.min(MARCH_PROGRAM.fullLengthTests, weeks.open)
    : weeks.weeks + (weeks.over ? 0 : 1);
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

/** The counts as they stood at the SAT, once it has come: the Cohort's own; for Private the report's, else the
 *  one on the account. */
function countsAt({ counts, purchase, report }: GuaranteeRead): GuaranteeRead["counts"] {
  const days = [
    counts.plan === "cohort" ? null : report?.testDate,
    purchase?.satDay ?? counts.satDay,
  ];
  return days.map((day) => asOfSat(counts, day)).find((c) => c !== counts) ?? counts;
}

const asCounted = (r: GuaranteeRead): PromiseStatus =>
  promiseStatus({ ...countsAt(r), baseline: startStateOf(r.start) });

/** Whether a requirement was missed for good, as counted: the family may not be told so (statusOf). */
export const countsLost = (r: GuaranteeRead): boolean => asCounted(r).state === "lost";

/** What is still open or missed, as it was counted, for Admin. */
export const openLines = (r: GuaranteeRead): string[] =>
  asCounted(r).requirements.flatMap((q) =>
    q.say && (q.state === "missed" || q.state === "warn") ? [q.say] : []
  );

/** Every requirement and how it stands, as a family may read it. A program that is over is done or a number, never on
 *  track; a history the founder weighs is only numbers: nothing is called missed or lost. */
export function statusOf(r: GuaranteeRead): PromiseStatus {
  const said = asCounted(r);
  const over = countsAt(r) !== r.counts || r.claim?.status === "approved";
  const byHand = r.eye.length > 0;
  if (!over && !byHand) return said;
  const requirements = said.requirements.map((q): Requirement => {
    if (q.key === "baseline") return q;
    // nor is it called on track or done before the founder has weighed it, or done with no class on record
    if (byHand && (over || q.state !== "later")) return { ...q, state: "count", say: "" };
    return over && (q.state === "ok" || q.state === "later")
      ? {
          ...q,
          state: q.state === "later" || (q.key === "classes" && !q.count) ? "count" : "met",
        }
      : q;
  });
  const left = (state: Requirement["state"]) => requirements.some((q) => q.state === state);
  return {
    requirements,
    state: left("missed")
      ? "lost"
      : left("warn")
        ? "attention"
        : left("count") || (byHand && said.state !== "starting")
          ? "open"
          : over
            ? "done"
            : said.state === "starting"
              ? "starting"
              : "on-track",
    missing: byHand ? [] : said.missing,
  };
}

/** The same for a parent, whose page counts toward the same numbers as the student's (viewOf): the sessions of the
 *  package and the tests until the SAT, never only the ones so far. */
export function parentStatusOf(r: GuaranteeRead): PromiseStatus {
  const status = statusOf(r);
  const gauges = gaugesOf(countsAt(r), status.requirements);
  return {
    ...status,
    requirements: status.requirements.map((q) => {
      const g = q.key === "practice" ? null : gauges.find((x) => x.key === q.key);
      return g?.count ? { ...q, value: `${g.count} of ${g.of}` } : q;
    }),
  };
}

export function viewOf(r: GuaranteeRead): GuaranteeView {
  const { start, purchase } = r;
  const counts = countsAt(r);
  const startState = startStateOf(start);
  const status = statusOf(r);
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
      .filter((q) => q.say && ["missed", "warn", "count"].includes(q.state))
      .map(({ key, state, say, makeUp }) => ({ key, state, say, ...(makeUp ? { makeUp } : {}) })),
    late: r.late === true,
    byHand: r.eye.length > 0 || (verdict?.owed === true && verdict.eye.length > 0),
    satDay: cohort ? (purchase?.satDay ?? counts.satDay ?? null) : null,
    satBy: cohort || !last ? null : addDays(last, GUARANTEE.private.satWithinDays),
    afterSat:
      (purchase?.satDay ? today >= purchase.satDay : false) ||
      (!cohort && last !== null && today >= last),
    earlierSat: r.earlierSat ?? null,
    report: r.report && {
      id: r.report.id,
      total: r.report.total,
      testDate: r.report.testDate,
      sentAt: r.report.sentAt,
    },
    why: verdict && !verdict.owed ? verdict.why : null,
    result: verdict?.owed ? verdict.result : null,
    claim: r.claim,
    takes: r.takes,
  };
}

/** The student's claim: the final report they sent. */
export const guaranteeClaimSchema = z.object({ reportId: z.string().uuid() }).strict();

/** An approved claim whose free Pro is still to be added. */
export const finishClaimSchema = z.object({ id: z.string().uuid() }).strict();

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
