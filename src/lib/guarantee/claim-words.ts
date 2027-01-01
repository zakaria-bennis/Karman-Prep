/*
 * Every word of the Cohort's and Private's Guarantee page in Settings, its claim, and the answer. Pure; every
 * number comes from offer.ts. The Pro guarantee's words are pro-guarantee/words.ts.
 */
import { monthsInWords } from "@/lib/marketing/number-words";
import { GUARANTEE as G } from "@/lib/marketing/offer";
import { monthDay, type PromisePlan, type Requirement } from "@/lib/parent/promise";
import { saysMonths } from "@/lib/pro-guarantee/words";
import type {
  ClaimRefusal,
  ClaimRemedy,
  ClaimResult,
  Gauge,
  GuaranteeClaim,
  GuaranteeView,
} from "./claim-rules";

const P = G.private;
const isCohort = (plan: PromisePlan) => plan === "cohort";

/** "the next cohort free", or "5 free sessions": what a family may take instead of money. */
export const freeInstead = (plan: PromisePlan) =>
  plan === "cohort" ? "the next cohort free" : `${P.packages[plan].freeSessions} free sessions`;

export const gaugeName = (key: Gauge["key"], plan: PromisePlan) =>
  key === "classes"
    ? isCohort(plan)
      ? "Classes attended"
      : "Sessions attended"
    : key === "tests"
      ? "Weekly tests"
      : "Weekly practice";

/** What the family gets at each result, offer.ts's own words. */
export const outcomesFor = (plan: PromisePlan) =>
  G.outcomes.map((o) => ({
    result: o.result,
    remedy: o.remedy.replace("the next cohort free", freeInstead(plan)),
  }));

/** From a start with no target. */
export const HIGHER = `From a start of ${G.noGuaranteeFrom} we guarantee a higher score, or ${monthsInWords(G.highStartProMonths)} of Pro free.`;

/** What to do about a requirement that needs something: said to the student, or about them to a parent (`name`).
 *  Null once it is missed for good. */
export function todoFor(
  { key, state, makeUp }: Pick<Requirement, "key" | "state" | "makeUp">,
  plan: PromisePlan,
  name?: string
): string | null {
  if (state === "missed") return null;
  const needs = (what: string) =>
    name ? `${name} needs to ${what}` : `${what[0].toUpperCase()}${what.slice(1)}`;
  switch (key) {
    case "baseline":
      return `${needs("upload an official SAT score report, or take the placement exam")}.`;
    case "classes":
      return `${needs(`attend every ${isCohort(plan) ? "class" : "session"} that is left`)}.`;
    case "tests": {
      if (!makeUp) return `${needs("complete a full-length test every week that is left")}.`;
      const by = `by ${monthDay(makeUp.by)}`;
      return `${needs(
        makeUp.tests > 1
          ? `complete two full-length tests ${by}: this week's test and the missed one`
          : `complete one more full-length test ${by}, to make up the missed one`
      )}. Otherwise the guarantee ends.`;
    }
    case "practice":
      return `${needs("complete the work that is past due")}. It still counts.`;
  }
}

const send = (plan: PromisePlan) =>
  isCohort(plan)
    ? `Upload your score report from the SAT your cohort ends on, within ${G.claimDays} days of the test.`
    : `Upload your score report within ${G.claimDays} days of the test.`;

/** A Cohort paid for after its first class (first-class.ts): said on the payment page, then in the place of the
 *  guarantee, to the student and the parent alike. */
export const NO_GUARANTEE_LATE = {
  before: "This Cohort has already begun, so the score guarantee does not cover it.",
  after:
    "This Cohort was paid for after its first class, so the score guarantee does not cover it.",
} as const;

export const CLAIM_WORDS = {
  start: "Start",
  target: "Target",
  higher: "Higher",
  then: "Then the official SAT",
  privateSat: `within ${P.satWithinDays} days of your last session`,
  noStart: `Upload your SAT score report to start. It must be from the last ${G.baselineMonths} months. No SAT score yet? Take the placement exam in Homework.`,
  reviewReport: "Your score report is in review. This will update once it has been reviewed.",
  reviewOther: "Your starting score is in review. This will update once it has been reviewed.",
  /** The guarantee is over, under what was missed: for the student and the parent alike. */
  lost: `The score guarantee has ended because this requirement was not met. Classes, tests and tutoring continue as before. If you believe this is an error, write to ${G.claimEmail}.`,
  short: "If your score falls short",
  terms: "Terms",
  send,
  /** While a later program is shown and an earlier one's report can still be sent. */
  earlier: `Upload your score report from the {day} SAT, within ${G.claimDays} days of the test.`,
  newScore: "New score",
  owed: {
    full: "Your score rose by less than half of the guaranteed points. Send your claim, and we will ask which you choose:",
    half: "Your score rose by at least half of the guaranteed points, but did not reach the target. Send your claim, and we will ask which you choose:",
    higher: `Your score did not go up, so you get ${monthsInWords(G.highStartProMonths)} of Pro free. Send your claim.`,
  } satisfies Record<ClaimResult, string>,
  /** Instead of `owed` when the founder weighs the claim by hand: nothing is told as decided. */
  byHand: "Send your claim. Karman support reviews it and answers by email.",
  claim: {
    title: "Your claim",
    submitted:
      "Your claim was received. Karman support reviews the score report and answers by email.",
    refused: "Not approved: {reason}",
    /** Under a refused claim: the way on, and the second one while a report can still be uploaded. */
    again: `If you believe this is an error, write to ${G.claimEmail}.`,
    better: "If you have another score report, upload it here and send your claim again.",
    send: "Send claim",
    sendAgain: "Send claim again",
    sending: "Sending",
    errors: {
      signin: "Sign in again to send your claim.",
      save: "Your claim was not sent. Try again in a moment.",
      report: "That score report was not found. Upload it again.",
    },
  },
} as const;

/** What the family may choose, for the owed sentence. */
export const chooseFor = (result: ClaimResult, plan: PromisePlan): string =>
  result === "higher"
    ? ""
    : `${result === "full" ? "the full price back" : "half the price back"}, or ${freeInstead(plan)}.`;

/** Why a final score is owed nothing, in the student's words. */
export function whyFor(why: ClaimRefusal): string {
  const write = `If you believe this is an error, write to ${G.claimEmail}.`;
  switch (why) {
    case "kept":
      return "Congratulations. Your score reached the target we guaranteed, so no claim is due.";
    case "plan":
      return `We found no payment for this plan on your account. Write to ${G.claimEmail}.`;
    case "no-start":
      return `There is no starting score on record, so the final score cannot be compared. Write to ${G.claimEmail}.`;
    case "work":
      return `A requirement of the guarantee was not met, so a claim cannot be made. ${write}`;
    case "unread":
      return "The score report could not be read. Enter the scores by hand, then send your claim.";
    case "fake":
      return `The score report was not accepted. ${write}`;
    case "sat-other":
      return `The score report is not from the SAT your Cohort ends on. ${write}`;
    case "sat-early":
      return `The SAT was taken before your last session. ${write}`;
    case "sat-late":
      return `The SAT was taken more than ${P.satWithinDays} days after your last session. ${write}`;
    case "sent-late":
      return `The score report was sent more than ${G.claimDays} days after the test. ${write}`;
    case "answered":
      return "A claim for this score report has already been answered.";
    case "claimed":
      return "A claim has already been sent.";
    case "late":
      return NO_GUARANTEE_LATE.after;
  }
}

/** What an approved claim brings, for the page and the email. */
export function givesFor(
  c: { remedy: ClaimRemedy; result: ClaimResult; plan: PromisePlan },
  /** The day the free Pro starts. */
  from?: string
): string {
  if (c.remedy === "pro-months")
    return from
      ? saysMonths(G.highStartProMonths, from)
      : `You get ${monthsInWords(G.highStartProMonths)} of Pro free.`;
  if (c.remedy === "refund")
    return `${c.result === "half" ? "Half of what you paid" : "The full amount you paid"} is refunded to your original payment method.`;
  return isCohort(c.plan) ? "You get the next cohort free." : `You get ${freeInstead(c.plan)}.`;
}

/** The line under the gauges: the SAT that closes it. */
export const satLine = (
  v: Pick<GuaranteeView, "satDay" | "satBy" | "plan">,
  day: (d: string) => string
) =>
  v.satDay
    ? day(v.satDay)
    : v.satBy
      ? `by ${day(v.satBy)}`
      : isCohort(v.plan)
        ? "the one your cohort ends on"
        : CLAIM_WORDS.privateSat;

/** What was counted when a claim was sent, in a line for the admin. */
export const countsLine = (c: { plan: PromisePlan; gauges: readonly Gauge[] }) =>
  c.gauges
    .map((g) =>
      g.key === "practice"
        ? `${gaugeName(g.key, c.plan)} ${g.count === null ? "none due" : `${g.count}%`}`
        : `${gaugeName(g.key, c.plan)} ${g.count} of ${g.of}`
    )
    .join(", ");

/** What an approved claim came to, for the admin, with what is theirs to do. */
export const choseLine = (
  remedy: ClaimRemedy,
  c: { plan: PromisePlan; result: ClaimResult; owesMonths: boolean }
) =>
  remedy === "pro-months"
    ? `${monthsInWords(G.highStartProMonths)} of Pro ${c.owesMonths ? "not added yet, and the family was not told" : "added"}`
    : remedy === "refund"
      ? `chose ${c.result === "half" ? "half the price" : "the full price"} back (refund it in Stripe)`
      : `chose ${freeInstead(c.plan)} (add it on their page)`;

/** What a claim came to, in a line for the parent. */
export const claimSay = (
  c: Pick<GuaranteeClaim, "status" | "remedy" | "result" | "reason" | "plan">
) => ({
  status: c.status,
  say:
    c.status === "refused"
      ? (c.reason ?? "")
      : c.status === "approved" && c.remedy
        ? givesFor({ remedy: c.remedy, result: c.result, plan: c.plan })
        : CLAIM_WORDS.claim.submitted,
});
