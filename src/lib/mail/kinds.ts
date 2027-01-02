/*
 * What each email is for. Two kinds, because the law treats them apart (CAN-SPAM, the US law on email):
 * - about: something the reader has, did or asked for (a receipt, a session, homework, a plan that ends).
 * - offer: it advertises. It asks somebody to come back, try, or buy. It must carry Karman's postal address and a way
 *   to stop it, so while POSTAL_ADDRESS (marketing/offer.ts) is empty none of them goes out, whatever its switch says
 *   (post.ts, send.ts), and Admin, Emails says why.
 * Every email is in one of the two lists, by the name it has among the samples; kinds.test.ts fails for a new one that
 * is in neither. An `offer` names the words that make it one; an `about` that also nudges has them in MIXED.
 */
import { POSTAL_ADDRESS } from "@/lib/marketing/offer";

export const OFFERS = {
  "student/come-back": "Pick up where you left off. Start small: the Challenge, 2 questions.",
  "student/level-check-waiting":
    "Studying without a score is guessing. Your level check is still waiting.",
} as const satisfies Record<string, string>;
export type OfferId = keyof typeof OFFERS;

/** About something the reader has, with one sentence that nudges. The subject and the first lines are the news, which
 *  is what the law goes by. A rewrite that puts the nudge first makes it an offer. */
export const MIXED: Readonly<Record<string, string>> = {
  "parent/hours-low": "Add hours before then and nothing changes: same tutor, same schedule.",
  "parent/seat-to-pay":
    "Review and pay. It is sent because their student asked for it at that moment, to one person, once.",
  "student/workshop-off": "The next workshop is Sunday, so save one if you can make it.",
  "student/plan-canceled": "Changed your mind? You can keep it any time before then.",
  "parent/plan-canceled": "Changed your mind? You can keep it any time before then.",
  "tutor/tutor-plan-ended": "Start again whenever you like.",
  "student/seat-ended":
    "Your account is now on the Free plan, with 50 practice questions in total.",
  "student/scores-out": "If you want to take it again, your plan starts from your real score.",
};

export const ABOUT: ReadonlySet<string> = new Set([
  "parent/account-deleted",
  "parent/account-ready",
  "parent/bank-failed",
  "parent/bought",
  "parent/card-failed",
  "parent/chat-waiting",
  "parent/claim-answered",
  "parent/class-moved",
  "parent/class-off",
  "parent/class-placed",
  "parent/class-tutor",
  "parent/connected",
  "parent/exam-done",
  "parent/finish-setup",
  "parent/guarantee-behind",
  "parent/guarantee-on",
  "parent/hours-low",
  "parent/late-homework",
  "parent/missed-session",
  "parent/new-tutor",
  "parent/own-added",
  "parent/own-canceled",
  "parent/own-missed",
  "parent/own-moved",
  "parent/paid-twice",
  "parent/payment-coming",
  "parent/plan-back",
  "parent/plan-canceled",
  "parent/plan-ended",
  "parent/plan-paused",
  "parent/pro-started",
  "parent/refunded",
  "parent/renewal-coming",
  "parent/request-declined",
  "parent/sat-week",
  "parent/scores-out",
  "parent/seat-reserved",
  "parent/seat-to-pay",
  "parent/session-booked",
  "parent/session-canceled",
  "parent/session-moved",
  "parent/trial-ending",
  "parent/tutor-absent",
  "parent/week",
  "parent/week-quiet",
  "student/announcement",
  "student/booked",
  "student/canceled",
  "student/card-failed",
  "student/chat-waiting",
  "student/claim-approved",
  "student/claim-refused",
  "student/class-moved",
  "student/class-off",
  "student/class-placed",
  "student/class-tutor",
  "student/exam-done",
  "student/first-class",
  "student/homework",
  "student/level-check-done",
  "student/missed-class",
  "student/missed-session",
  "student/moved",
  "student/new-tutor",
  "student/nudge",
  "student/own-added",
  "student/own-canceled",
  "student/own-missed",
  "student/own-moved",
  "student/parent-asked",
  "student/payment-coming",
  "student/plan-back",
  "student/plan-canceled",
  "student/plan-closed",
  "student/plan-ended",
  "student/plan-paused",
  "student/reminder",
  "student/renewal-coming",
  "student/report-refused",
  "student/sat-done",
  "student/sat-eve",
  "student/sat-week",
  "student/scholarship-answer",
  "student/school-ending",
  "student/school-homework",
  "student/scores-out",
  "student/seat-ended",
  "student/skill-up",
  "student/trial-ending",
  "student/tutor-absent",
  "student/week",
  "student/welcome-free",
  "student/welcome-plan",
  "student/workshop-off",
  "timed/parent-alerts",
  "timed/parent-daily",
  "timed/session-reminder",
  "timed/student-daily",
  "tutor/account-deleted",
  "tutor/application-accepted",
  "tutor/application-declined",
  "tutor/application-received",
  "tutor/chat-paused",
  "tutor/chat-waiting",
  "tutor/class-given",
  "tutor/class-gone",
  "tutor/class-handed",
  "tutor/class-moved",
  "tutor/class-off",
  "tutor/new-student",
  "tutor/paid",
  "tutor/school-call",
  "tutor/school-invite",
  "tutor/school-removed",
  "tutor/school-role",
  "tutor/school-time-ends",
  "tutor/status-due",
  "tutor/student-joined",
  "tutor/student-left",
  "tutor/student-refunded",
  "tutor/student-slipping",
  "tutor/tutor-booked",
  "tutor/tutor-canceled",
  "tutor/tutor-card-failed",
  "tutor/tutor-moved",
  "tutor/tutor-plan-ended",
  "tutor/week-ahead",
  "tutor/welcome-team",
  "tutor/welcome-tutor",
]);

export const isOffer = (id: string): id is OfferId => id in OFFERS;
/** Why an email does not go out now, or null when it may. */
export const heldBack = (id: string, address: string = POSTAL_ADDRESS): "address" | null =>
  isOffer(id) && !address.trim() ? "address" : null;

/** The words of an email that is plain text only (a tutor's status, a note to a buyer), with the address under them. */
export const withAddress = (text: string) =>
  POSTAL_ADDRESS.trim() ? `${text.trimEnd()}\n\n${POSTAL_ADDRESS}` : text;
