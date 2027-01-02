/*
 * Every word about the Pro guarantee: the portal checklist and claim, the refusal reasons, and the
 * sentences the site and the Terms build from offer.ts. Pure. Every number comes from offer.ts.
 * `PRO_TERMS` goes live without a lawyer's read (founder, 2026-12-19).
 */
import {
  GUARANTEE,
  PRO_GUARANTEE,
  PRO_GUARANTEE_EARLIER as EARLIER,
  PRO_NO_TARGET_FROM,
  PRO_PLAN,
  proGuaranteeBandLabel,
} from "@/lib/marketing/offer";
import type { ClaimRefusal, ItemKey, Phase, Remedy } from "./rules";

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

/** The most Pro guarantees, for a headline number. */
export const PRO_MAX_GAIN = G.bands[0].gain;

/** "one free month": what a missed target gives. Never money back (founder, 2026-12-27). */
export const PRO_FREE: string =
  G.freeProMonths === 1 ? "one free month" : `${G.freeProMonths} free months`;

/** The line on the Pro plan card and above the pay button. */
export const PRO_CARD_LINE = `Up to +${PRO_MAX_GAIN} points, or ${PRO_FREE} of Pro to try again.`;

/** What a Pro student does, step by step, as the site shows it: a short name, then the rule. The second to
 *  the fifth are the founder's own sentences (2026-12-27). The first says what the days are before it says when
 *  they start, for a parent who has read nothing else. */
export const PRO_STEPS = [
  {
    title: "Send the starting score",
    text: `Upload an official SAT score report from the last ${GUARANTEE.baselineMonths} months in the portal. The guarantee runs for ${G.windowDays} days, and day 1 is the day we accept it, usually the day you upload it.`,
  },
  {
    title: "Stay on Pro",
    text: `Keep your Pro plan active for ${G.windowDays} days straight.`,
  },
  {
    title: "Do the Daily 10",
    text: `Finish the Daily 10 on at least ${G.dailyTenDays} of those days.`,
  },
  {
    title: `Take ${G.fullExams} practice exams`,
    text: `Complete ${G.fullExams} full-length exams in the portal.`,
  },
  {
    title: "Take the SAT",
    text: `After the ${G.windowDays} days, take your exam either while you are still on Pro or within ${G.satAfterProDays} days of your Pro plan ending, and upload that score report within ${GUARANTEE.claimDays} days of the test.`,
  },
] as const;

/** The same rules as plain sentences. */
export const PRO_REQUIREMENTS = PRO_STEPS.map((s) => s.text);

/** What a missed target gives. */
export const PRO_REMEDY = `If the score doesn't go up as much as your plan's guarantee, you get ${PRO_FREE} of Pro on us, to try again for the next SAT.`;

/** What an approved claim brings, for the email that says so: "You get one free month of Pro on us, from
 *  January 8, 2027." */
export const saysMonths = (months: number, day: string) =>
  `You get ${months === 1 ? "one free month" : `${months} free months`} of Pro on us, from ${sayDay(day)}.`;

/** What loses it, and how often it is given, for a parent who reads how it works. */
export const PRO_ENDS = `If Pro stops during the ${G.windowDays} days, or they end with a step not done. It counts once per student.`;

/** The claim's words for a student who started under the earlier rules, which they keep: the family chooses
 *  (offer.ts, PRO_GUARANTEE_EARLIER). */
export const PRO_EARLIER_CLAIM = {
  owed: `Your score missed the target and every box is ticked. You started under our earlier rules, so you choose: your Pro payments for those ${G.windowDays} days back, or ${EARLIER.freeProMonths} more months of Pro free. Send your claim, and we will ask which one you want.`,
  /** The email's sentence for a family that chose its payments back. */
  back: `Your Pro payments for those ${G.windowDays} days go back to the way you paid.`,
  paid: {
    refund: `Approved. Your Pro payments for those ${G.windowDays} days go back to the way you paid.`,
    "pro-months": `Approved. Your account has ${EARLIER.freeProMonths} more months of Pro on us, after any Pro you already paid for. Good luck on the next SAT.`,
  } satisfies Record<Remedy, string>,
} as const;

/** One line for a plan card or a FAQ answer. */
export const PRO_ONE_LINE = `Pro carries a score guarantee on the official SAT: ${PRO_TARGETS}.`;

export const PRO_WORDS = {
  title: "Guarantee",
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
    "no-target": `A start of ${PRO_NO_TARGET_FROM} or higher has no guarantee.`,
    working: "Everything here is counted for you as you practice.",
    ready: "Every box is ticked. Take the SAT, then upload your new score report here.",
    lapsed: `Pro stopped during the ${G.windowDays} days, so this guarantee ended.`,
    missed: `The ${G.windowDays} days ended with a box open, so this guarantee ended.`,
    closed: "The time to send a final score has passed.",
    claimed: "",
  } satisfies Record<Phase, string>,
  /** The same moments, said to a parent (who reads, and sends nothing). */
  parentPhase: {
    "no-start": `Starts when your student uploads an SAT score report from the last ${GUARANTEE.baselineMonths} months, in their Account.`,
    review: "The score report is in review. This will update once it has been reviewed.",
    "no-target": `A start of ${PRO_NO_TARGET_FROM} or higher has no guarantee.`,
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
  /** Beside a Cohort seat that opens before the days this guarantee needs. */
  cohortFirst:
    "Your Cohort opens before the Pro guarantee could be reached. The Cohort has its own guarantee, and it shows here once your Cohort opens.",
  claim: {
    title: "Your claim",
    reached: "You reached your target. Well done.",
    owed: `Your score missed the target and every box is ticked, so you get ${PRO_FREE} of Pro on us. Try again for the next SAT.`,
    send: "Send claim",
    sending: "Sending",
    submitted: "Claim received. We check the score report and answer by email.",
    paid: `Approved. Your account has ${PRO_FREE} of Pro on us, after any Pro you already paid for. Good luck on the next SAT.`,
    refused: "Not approved: {reason}",
    /** Under a refused claim: the two ways on. */
    again: `If you believe this is an error, write to ${G.claimEmail}. If you have another score report, upload it here and send your claim again.`,
    sendAgain: "Send claim again",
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
    answered: "A claim for this score report has already been answered.",
    claimed: "A claim was already sent.",
  } satisfies Record<ClaimRefusal, string>,
} as const;

/**
 * The Terms section. Live without a lawyer's read, by the founder's choice (2026-12-19).
 */
export const PRO_TERMS = {
  title: "Pro Score Guarantee",
  content: `The ${PRO_PLAN.name} plan carries a score guarantee. The Free plan does not, and neither does ${PRO_PLAN.name} given by a school or a tutor's code. Targets, in points gained on the official SAT over the starting score: ${PRO_TARGETS}. A starting score of ${PRO_NO_TARGET_FROM} or higher has no target and no guarantee. Starting score: an official SAT score from the last ${GUARANTEE.baselineMonths} months, shown by the College Board score report PDF uploaded in the portal. A practice test, a PSAT or Karman's placement exam does not count. The guarantee period is the ${G.windowDays} days beginning the day we accept that report; work done before that day does not count. During the period the student must: keep a paid ${PRO_PLAN.name} subscription active without a gap; finish the Daily 10 on at least ${G.dailyTenDays} different days; and finish ${G.fullExams} full-length exams in the portal. The portal counts each of these and shows the count to the student; if every count is met, the requirements are met. Final score: an official SAT taken on or after the last day of the period, while the ${PRO_PLAN.name} plan is still active with no gap since the start, or within ${G.satAfterProDays} days of the day that plan ends, with its score report uploaded within ${GUARANTEE.claimDays} days of the test. If the final score is below the target and the requirements are met, the student gets ${PRO_FREE} of ${PRO_PLAN.name}, to prepare for the next SAT. ${PRO_PLAN.name} payments are not refunded under this guarantee. A score of ${GUARANTEE.topScore} always meets the target. The guarantee applies once per student, cannot be combined with the guarantee of a Cohort or Private purchase, and does not apply to a plan received free of charge. We check every score report for edits, the name on each report must match the student, and we may ask the student to show the score in their College Board account on a short video call. A report found to be altered ends the guarantee. Claims and questions: ${G.claimEmail}.`,
} as const;
