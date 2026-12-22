/*
 * Every word about the Pro guarantee: the portal checklist and claim, the refusal reasons, and the
 * sentences the site and the Terms build from offer.ts. Pure. Every number comes from offer.ts.
 * `PRO_TERMS` goes live without a lawyer's read (founder, 2026-12-19).
 */
import {
  GUARANTEE,
  PRO_GUARANTEE,
  PRO_NO_TARGET_FROM,
  PRO_PLAN,
  proGuaranteeBandLabel,
} from "@/lib/marketing/offer";
import type { ClaimRefusal, ItemKey, Phase } from "./rules";

const G = PRO_GUARANTEE;

/** "March 4, 2027" for a YYYY-MM-DD day. */
export function sayDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "+100 points from a start of 1200 or lower, and +50 from 1210 to 1400". */
export const PRO_TARGETS = G.bands
  .map((b, i) =>
    i === 0
      ? `+${b.gain} points from a start of ${proGuaranteeBandLabel(i)}`
      : `+${b.gain} from ${proGuaranteeBandLabel(i)}`
  )
  .join(", and ");

/** The most Pro promises, for a headline number. */
export const PRO_MAX_GAIN = G.bands[0].gain;

/** The line on the Pro plan card and above the pay button. */
export const PRO_CARD_LINE = `Up to +${PRO_MAX_GAIN} points, or your money back.`;

/** What a Pro student does, as the site lists it. */
export const PRO_REQUIREMENTS = [
  `Upload an official SAT score report from the last ${GUARANTEE.baselineMonths} months. That day your ${G.windowDays} days begin.`,
  `Keep Pro active for all ${G.windowDays} days.`,
  `Finish the Daily 10 on at least ${G.dailyTenDays} of those days.`,
  `Finish ${G.fullExams} full-length exams in the portal.`,
  `Take the SAT after those days, while you are still on Pro or within ${G.satAfterProDays} days of Pro ending, and upload that score report within ${GUARANTEE.claimDays} days of the test.`,
] as const;

/** What comes back. */
export const PRO_REMEDY = `If the score misses the target, you choose: your Pro payments for those ${G.windowDays} days back, or ${G.freeProMonths} more months of Pro free.`;

/** One line for a plan card or a FAQ answer. */
export const PRO_ONE_LINE = `Pro carries a score guarantee on the official SAT: ${PRO_TARGETS}. If the score misses, your Pro payments come back.`;

export const PRO_WORDS = {
  title: "Guarantee",
  /** The promise, once a start is in. {gain} {target} */
  promise: "+{gain} points, to {target}",
  startLabel: "Starting score",
  targetLabel: "Target",
  ended: "Last day",
  lastDay: "Last day: {date}",
  satBy: `Take the SAT while you are on Pro, or within ${G.satAfterProDays} days after.`,
  satByDate: "Take the SAT by {date}.",
  items: {
    pro: "Pro active",
    daily: "Daily 10 days",
    exams: "Full-length exams",
  } satisfies Record<ItemKey, string>,
  itemUnit: {
    pro: "days",
    daily: "days",
    exams: "exams",
  } satisfies Record<ItemKey, string>,
  phase: {
    "no-start": `Upload your SAT score report to start. It must be from the last ${GUARANTEE.baselineMonths} months.`,
    review: "Your score report is in review. This will update once it has been reviewed.",
    "no-target": `A start of ${PRO_NO_TARGET_FROM} or higher has no points target.`,
    working: "Everything here is counted for you as you practice.",
    ready: "Every box is ticked. Take the SAT, then upload your new score report here.",
    lapsed: `Pro stopped during the ${G.windowDays} days, so this guarantee ended.`,
    missed: `The ${G.windowDays} days ended with a box open, so this guarantee ended.`,
    closed: "The time to send a final score has passed.",
    claimed: "",
  } satisfies Record<Phase, string>,
  /** The same moments, said to a parent (who reads, and sends nothing). */
  parentPhase: {
    "no-start": `Starts when your student uploads an SAT score report from the last ${GUARANTEE.baselineMonths} months, in their Settings.`,
    review: "The score report is in review. This will update once it has been reviewed.",
    "no-target": `A start of ${PRO_NO_TARGET_FROM} or higher has no points target.`,
    working: "Everything here is counted from your student's own practice.",
    ready:
      "Every box is ticked. Next is the SAT, then the new score report, sent from the student portal.",
    lapsed: `Pro stopped during the ${G.windowDays} days, so this guarantee ended.`,
    missed: `The ${G.windowDays} days ended with a box open, so this guarantee ended.`,
    closed: "The time to send a final score has passed.",
    claimed: "",
  } satisfies Record<Phase, string>,
  /** The final report as it was read. */
  read: "We read a {total}.",
  readDate: "Test date: {date}.",
  /** The headline once the final report is in. */
  missedTarget: "Your new score is under the target.",
  noStartButton: "Upload score report",
  claim: {
    title: "Your claim",
    reached: "You reached your target. Well done.",
    owed: "Your score missed the target and every box is ticked. Choose what you'd like back.",
    refund: "Money back",
    refundNote: `Your Pro payments for the ${G.windowDays} days. Your Pro plan ends.`,
    months: `${G.freeProMonths} more months of Pro`,
    monthsNote: "Free, starting the day we approve it.",
    send: "Send claim",
    sending: "Sending",
    submitted: "Claim received. We check the score report and answer by email.",
    paidRefund:
      "Paid. Your refund went back to your original payment method, and your Pro plan has ended.",
    paidMonths: `Approved. ${G.freeProMonths} more months of Pro are on your account.`,
    refused: "Not approved: {reason}",
    errors: {
      signin: "Sign in again to send your claim.",
      save: "That didn't send. Try again in a moment.",
    },
  },
  /** Why a final score is owed nothing, in the student's words. */
  why: {
    "no-target": "This guarantee has no points target.",
    work: "A box is still open, so there is nothing to claim.",
    unread: "We couldn't read that score report. Type the scores in, then send your claim.",
    fake: "That score report was not accepted.",
    "sat-early": `That SAT was taken before your ${G.windowDays} days ended.`,
    "sat-late": `That SAT was taken more than ${G.satAfterProDays} days after your Pro plan ended.`,
    "sent-late": `That score report was sent more than ${GUARANTEE.claimDays} days after the test.`,
    kept: "You reached your target. Well done.",
    claimed: "A claim was already sent.",
  } satisfies Record<ClaimRefusal, string>,
} as const;

/**
 * The Terms section. Live without a lawyer's read, by the founder's choice (2026-12-19).
 */
export const PRO_TERMS = {
  title: "Pro Score Guarantee",
  content: `The ${PRO_PLAN.name} plan carries a score guarantee. The Free plan does not, and neither does ${PRO_PLAN.name} given by a school or a tutor's code. Targets, in points gained on the official SAT over the starting score: ${PRO_TARGETS}. A starting score of ${PRO_NO_TARGET_FROM} or higher has no target and no guarantee. Starting score: an official SAT score from the last ${GUARANTEE.baselineMonths} months, shown by the College Board score report PDF uploaded in the portal. A practice test, a PSAT or Karman's placement exam does not count. The guarantee period is the ${G.windowDays} days beginning the day we accept that report; work done before that day does not count. During the period the student must: keep a paid ${PRO_PLAN.name} subscription active without a gap; finish the Daily 10 on at least ${G.dailyTenDays} different days; and finish ${G.fullExams} full-length exams in the portal. The portal counts each of these and shows the count to the student; if every count is met, the requirements are met. Final score: an official SAT taken on or after the last day of the period, while the ${PRO_PLAN.name} plan is still active with no gap since the start, or within ${G.satAfterProDays} days of the day that plan ends, with its score report uploaded within ${GUARANTEE.claimDays} days of the test. If the final score is below the target and the requirements are met, the family chooses one remedy: a refund of the ${PRO_PLAN.name} payments made for the guarantee period, never more than was paid; or ${G.freeProMonths} more months of ${PRO_PLAN.name} at no charge. A score of ${GUARANTEE.topScore} always meets the target. Refunds go back to the original payment method, and a refund ends the ${PRO_PLAN.name} subscription. The guarantee applies once per student, cannot be combined with the guarantee of a Cohort or Private purchase, and does not apply to a plan received free of charge. We check every score report for edits, the name on each report must match the student, and we may ask the student to show the score in their College Board account on a short video call. A report found to be altered ends the guarantee. Claims and questions: ${G.claimEmail}.`,
} as const;
