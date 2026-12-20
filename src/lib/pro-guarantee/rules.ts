/*
 * The Pro guarantee's rules (offer.ts, PRO_GUARANTEE; founder, 2026-12-19). Pure: given the saved
 * start and what the portal counted, where the student stands, and whether a final score is owed
 * anything. No "good faith" judgment anywhere: every box is a count, and boxes ticked plus a missed
 * target means the claim is owed. The database is store.ts; the words are words.ts.
 *
 * Days are Karman's calendar days (Central, dates/test-day.ts). The start day is day 1 and the
 * last day is day `windowDays`.
 */
import { z } from "zod";
import {
  GUARANTEE,
  PRO_GUARANTEE,
  PRO_GUARANTEE_REFUND_CAP,
  proGuaranteedGain,
} from "@/lib/marketing/offer";

const DAY = 86_400_000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The YYYY-MM-DD day `days` after `day`. */
export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** Whole days from `a` to `b` (negative when b is earlier). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAY);
}

/** The saved start (pro_guarantees), as the rules need it. */
export interface ProStart {
  id: string;
  score: number;
  /** The Central day the start locked: day 1. */
  startDay: string;
  /** The Central day Pro was found not active inside the days, or null. A gap ends the guarantee. */
  lapsedDay: string | null;
}

/** What the portal counted. Days and exam days are Central days; any day may be passed in, only
 *  the ones inside the window count. */
export interface ProFacts {
  dailyTenDays: readonly string[];
  examDays: readonly string[];
  today: string;
}

export const REMEDIES = ["refund", "pro-months"] as const;
export type Remedy = (typeof REMEDIES)[number];
export const CLAIM_STATUSES = ["submitted", "paid", "refused"] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

export interface ProClaim {
  id: string;
  status: ClaimStatus;
  remedy: Remedy;
  finalScore: number;
  sentAt: string;
  decidedAt: string | null;
  /** The reason an admin recorded, shown to the family when refused. */
  reason: string | null;
  /** Dollars refunded, for a paid refund. */
  amount: number | null;
}

export type ItemKey = "pro" | "daily" | "exams";
export interface Item {
  key: ItemKey;
  count: number;
  of: number;
  done: boolean;
}

export type Phase =
  /** No start score yet: nothing counts. */
  | "no-start"
  /** A start report was sent and is waiting for our check. */
  | "review"
  /** The start is too high for a points target. */
  | "no-target"
  /** Inside the days, working. */
  | "working"
  /** Every box ticked: take the SAT and send the report. */
  | "ready"
  /** Pro lapsed inside the days. */
  | "lapsed"
  /** The days ended with a box not ticked. */
  | "missed"
  /** Too late to send a final score. */
  | "closed"
  /** A claim was sent; see `claim`. */
  | "claimed";

export interface Standing {
  phase: Phase;
  start: number | null;
  gain: number | null;
  target: number | null;
  startDay: string | null;
  lastDay: string | null;
  /** Days left in the window, today included; 0 once it is over. */
  daysLeft: number;
  /** The last day the SAT may be taken, and null before a start. */
  satBy: string | null;
  items: Item[];
  claim: ProClaim | null;
}

const EMPTY_ITEMS: Item[] = [
  { key: "pro", count: 0, of: PRO_GUARANTEE.windowDays, done: false },
  { key: "daily", count: 0, of: PRO_GUARANTEE.dailyTenDays, done: false },
  { key: "exams", count: 0, of: PRO_GUARANTEE.fullExams, done: false },
];

export const NO_STANDING: Standing = {
  phase: "no-start",
  start: null,
  gain: null,
  target: null,
  startDay: null,
  lastDay: null,
  daysLeft: 0,
  satBy: null,
  items: EMPTY_ITEMS,
  claim: null,
};

/** The window of a start: its last day and the last SAT day. */
export function windowOf(startDay: string): { lastDay: string; satBy: string } {
  const lastDay = addDays(startDay, PRO_GUARANTEE.windowDays - 1);
  return { lastDay, satBy: addDays(lastDay, PRO_GUARANTEE.satWithinDays) };
}

const inside = (day: string, from: string, to: string) => day >= from && day <= to;

/** Where a student with a saved start stands. */
export function standingOf(
  start: ProStart,
  facts: ProFacts,
  claim: ProClaim | null = null
): Standing {
  const { lastDay, satBy } = windowOf(start.startDay);
  const gain = proGuaranteedGain(start.score);
  // Pro counts day by day until it lapses or the window ends
  const proUntil = [facts.today, lastDay, ...(start.lapsedDay ? [start.lapsedDay] : [])].sort()[0]!;
  const proDays = Math.max(
    0,
    Math.min(
      PRO_GUARANTEE.windowDays,
      daysBetween(start.startDay, proUntil) + (start.lapsedDay ? 0 : 1)
    )
  );
  const daily = new Set(facts.dailyTenDays.filter((d) => inside(d, start.startDay, lastDay))).size;
  const exams = facts.examDays.filter((d) => inside(d, start.startDay, lastDay)).length;
  const items: Item[] = [
    {
      key: "pro",
      count: proDays,
      of: PRO_GUARANTEE.windowDays,
      done: !start.lapsedDay && facts.today >= lastDay,
    },
    {
      key: "daily",
      count: Math.min(daily, PRO_GUARANTEE.dailyTenDays),
      of: PRO_GUARANTEE.dailyTenDays,
      done: daily >= PRO_GUARANTEE.dailyTenDays,
    },
    {
      key: "exams",
      count: Math.min(exams, PRO_GUARANTEE.fullExams),
      of: PRO_GUARANTEE.fullExams,
      done: exams >= PRO_GUARANTEE.fullExams,
    },
  ];
  const over = facts.today > lastDay;
  const allDone = items.every((i) => i.done);
  const phase: Phase = claim
    ? "claimed"
    : gain === null
      ? "no-target"
      : start.lapsedDay
        ? "lapsed"
        : allDone
          ? facts.today > addDays(satBy, GUARANTEE.claimDays)
            ? "closed"
            : "ready"
          : over
            ? "missed"
            : "working";
  return {
    phase,
    start: start.score,
    gain,
    target: gain === null ? null : Math.min(GUARANTEE.topScore, start.score + gain),
    startDay: start.startDay,
    lastDay,
    daysLeft: over ? 0 : daysBetween(facts.today, lastDay) + 1,
    satBy,
    items,
    claim,
  };
}

/** A final score report, as the claim rule reads it. */
export interface FinalReport {
  total: number | null;
  /** The SAT's own day. */
  testDate: string | null;
  /** The Central day the report was sent. */
  sentDay: string;
  /** An admin judged the report fake. */
  fake: boolean;
}

export type ClaimRefusal =
  | "no-target"
  | "work"
  | "unread"
  | "fake"
  | "sat-early"
  | "sat-late"
  | "sent-late"
  | "kept"
  | "claimed";

/** Whether this final report is owed the remedy. `owed: true` means every rule is met and the
 *  target was missed; otherwise why not. Nothing else is weighed. */
export function claimOf(
  standing: Standing,
  report: FinalReport
): { owed: true; gained: number } | { owed: false; why: ClaimRefusal; gained: number | null } {
  const no = (why: ClaimRefusal, gained: number | null = null) => ({
    owed: false as const,
    why,
    gained,
  });
  if (standing.claim) return no("claimed");
  if (standing.target === null || standing.start === null || !standing.lastDay || !standing.satBy)
    return no("no-target");
  if (!standing.items.every((i) => i.done)) return no("work");
  if (report.fake) return no("fake");
  if (report.total === null || !report.testDate || !ISO_DAY.test(report.testDate))
    return no("unread");
  const gained = report.total - standing.start;
  if (report.testDate < standing.lastDay) return no("sat-early", gained);
  if (report.testDate > standing.satBy) return no("sat-late", gained);
  if (report.sentDay > addDays(report.testDate, GUARANTEE.claimDays))
    return no("sent-late", gained);
  if (report.total >= standing.target) return no("kept", gained);
  return { owed: true, gained };
}

/**
 * "What was paid" (founder's worry, 2026-12-19: the payout is capped). The Pro payments whose
 * invoice was paid from the start day through the last day, plus the latest one paid before the
 * start day when it covers the start (a three-month payer who uploads their report a week in still
 * paid for those days). Never more than `refundMonths` monthly payments. Cents.
 */
export function refundCents(
  paid: readonly { paidDay: string; cents: number; periodEndDay: string | null }[],
  startDay: string
): number {
  const { lastDay } = windowOf(startDay);
  const within = paid.filter((p) => inside(p.paidDay, startDay, lastDay));
  const covering = paid
    .filter((p) => p.paidDay < startDay && p.periodEndDay !== null && p.periodEndDay > startDay)
    .sort((a, b) => b.paidDay.localeCompare(a.paidDay))[0];
  const sum = [...within, ...(covering ? [covering] : [])].reduce((n, p) => n + p.cents, 0);
  return Math.max(0, Math.min(sum, PRO_GUARANTEE_REFUND_CAP * 100));
}

/** The student's claim: the final report they sent and what they choose. */
export const claimSchema = z
  .object({ reportId: z.string().uuid(), remedy: z.enum(REMEDIES) })
  .strict();

/** An admin's decision on a claim. A refusal always carries its reason; a paid refund its amount
 *  in dollars and the Stripe refund it was paid with. */
export const decisionSchema = z.discriminatedUnion("decision", [
  z
    .object({
      id: z.string().uuid(),
      decision: z.literal("paid"),
      amount: z.number().min(0).max(PRO_GUARANTEE_REFUND_CAP).optional(),
      reference: z.string().trim().max(200).optional(),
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
export type Decision = z.infer<typeof decisionSchema>;
