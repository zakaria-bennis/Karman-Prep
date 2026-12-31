/*
 * Every word of the Cohort's and Private's Guarantee page in Settings, its claim, and the answer. Pure; every
 * number comes from offer.ts. The Pro guarantee's words are pro-guarantee/words.ts.
 */
import { GUARANTEE as G } from "@/lib/marketing/offer";
import { TEST_TO_MAKE_UP, type PromisePlan, type Requirement } from "@/lib/parent/promise";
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
export const HIGHER = `From a start of ${G.noGuaranteeFrom} we guarantee a higher score, or ${G.highStartProMonths} months of Pro free.`;

/** What to do about a requirement that needs something: said to the student, or about them to a parent (`name`).
 *  Null once it is missed for good, or its weeks are over. */
export function todoFor(
  { key, state, say, over }: Pick<Requirement, "key" | "state" | "say" | "over">,
  plan: PromisePlan,
  name?: string
): string | null {
  if (state === "missed" || over) return null;
  switch (key) {
    case "baseline":
      return name
        ? `${name} uploads an SAT score report in the portal, or takes the placement exam there.`
        : "Upload an SAT score report, or take the placement exam.";
    case "classes": {
      const all = isCohort(plan) ? "every class that is left" : "every session that is left";
      return name ? `${name} needs to be at ${all}.` : `Go to ${all}.`;
    }
    case "tests":
      if (say === TEST_TO_MAKE_UP)
        return name
          ? `${name} takes two full-length tests this week: this week's, and the one missed.`
          : "Take two full-length tests this week: this week's, and the one you missed.";
      return name
        ? `${name} takes a full-length test every week that is left.`
        : "Take a full-length test every week that is left.";
    case "practice":
      return name
        ? `${name} finishes the work that is past due. It still counts.`
        : "Finish the work that is past due. It still counts.";
  }
}

const send = (plan: PromisePlan) =>
  isCohort(plan)
    ? `Upload your score report from the SAT your cohort ends on, within ${G.claimDays} days of the test.`
    : `Upload your score report within ${G.claimDays} days of the test.`;

export const CLAIM_WORDS = {
  start: "Start",
  target: "Target",
  higher: "Higher",
  then: "Then the official SAT",
  privateSat: `within ${P.satWithinDays} days of your last session`,
  noStart: `Upload your SAT score report to start. It must be from the last ${G.baselineMonths} months. No SAT score yet? Take the placement exam in Homework.`,
  reviewReport: "Your score report is in review. This will update once it has been reviewed.",
  reviewOther: "Your starting score is in review. This will update once it has been reviewed.",
  lost: `A requirement was missed, so this guarantee no longer covers you. If that looks wrong, write to ${G.claimEmail}.`,
  short: "If your score falls short",
  terms: "Terms",
  send,
  /** While a later program is shown and an earlier one's report can still be sent. */
  earlier: `Upload your score report from the {day} SAT, within ${G.claimDays} days of the test.`,
  newScore: "New score",
  owed: {
    full: "Your score rose less than half way to the target. Send your claim, and we will ask which one you want:",
    half: "Your score rose at least half way to the target, but missed it. Send your claim, and we will ask which one you want:",
    higher: `Your score did not go up, so you get ${G.highStartProMonths} months of Pro free. Send your claim.`,
  } satisfies Record<ClaimResult, string>,
  /** Instead of `owed` when the founder weighs the claim by hand: nothing is told as decided. */
  byHand: "Send your claim. We check it ourselves and answer by email.",
  claim: {
    title: "Your claim",
    submitted: "Claim received. We check the score report and answer by email.",
    refused: "Not approved: {reason}",
    /** Under a refused claim: the way on, and the second one while a report can still be uploaded. */
    again: `If you think we got it wrong, write to ${G.claimEmail}.`,
    better: "If you have a better score report, upload it here and send your claim again.",
    send: "Send claim",
    sendAgain: "Send claim again",
    sending: "Sending",
    errors: {
      signin: "Sign in again to send your claim.",
      save: "That didn't send. Try again in a moment.",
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
  const write = `If that looks wrong, write to ${G.claimEmail}.`;
  switch (why) {
    case "kept":
      return "You got the score we guaranteed. Well done.";
    case "plan":
      return `We found no payment for this plan on your account. Write to ${G.claimEmail}.`;
    case "no-start":
      return `There is no starting score yet, so there is nothing to compare. Write to ${G.claimEmail}.`;
    case "work":
      return `A requirement was missed, so there is nothing to claim. ${write}`;
    case "unread":
      return "We couldn't read that score report. Type the scores in, then send your claim.";
    case "fake":
      return `That score report was not accepted. ${write}`;
    case "sat-other":
      return `That is not the SAT your cohort ends on. ${write}`;
    case "sat-early":
      return `That SAT was taken before your last session. ${write}`;
    case "sat-late":
      return `That SAT was taken more than ${P.satWithinDays} days after your last session. ${write}`;
    case "sent-late":
      return `That score report was sent more than ${G.claimDays} days after the test. ${write}`;
    case "answered":
      return "We already answered a claim for this score report.";
    case "claimed":
      return "A claim was already sent.";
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
      : `You get ${G.highStartProMonths} free months of Pro on us.`;
  if (c.remedy === "refund")
    return `${c.result === "half" ? "Half of what you paid" : "Everything you paid"} goes back to the way you paid.`;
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
    ? `${G.highStartProMonths} months of Pro ${c.owesMonths ? "not added yet, and the family was not told" : "added"}`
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
