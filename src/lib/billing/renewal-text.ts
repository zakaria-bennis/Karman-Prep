// The founder's words about a renewing plan: a payment that failed, one that then went through, and a Pro that was
// canceled (alerts.ts sends them, once each). Pure.
import { about, who, type AlertText, type Buyer } from "./alert-text";

/** The line of a failed renewal that says which plan it was: how it is found again (tutor-affiliate/stopped.ts). */
export const subscriptionLine = (id: string) => `Subscription ${id}.`;

/** A Pro, tutor or school payment was declined. `retryOn`: null once Stripe stopped trying. */
export function renewalFailedText(p: {
  what: string;
  amount: string;
  buyer: Buyer;
  /** The student, when someone else pays. */
  student: string | null;
  retryOn: string | null;
  /** What it does to the plan meanwhile. */
  effect: string;
  subscription: string;
}): AlertText {
  return {
    subject: `Payment failed: ${p.what}, ${p.amount}, ${who(p.buyer)}`,
    lines: [
      `The card was declined for ${p.what}: ${p.amount}.`,
      p.retryOn
        ? `Stripe will try again on ${p.retryOn}.`
        : "Stripe has stopped trying. Get in touch if you want to keep them.",
      p.effect,
      ...(p.student ? [`It is for ${p.student}.`] : []),
      subscriptionLine(p.subscription),
      "",
      ...about(p.buyer),
    ],
  };
}

export function renewalPaidText(p: { what: string; amount: string; buyer: Buyer }): AlertText {
  return {
    subject: `Late payment in: ${p.what}, ${p.amount}, ${who(p.buyer)}`,
    lines: [
      `The payment for ${p.what} that had failed went through: ${p.amount}.`,
      "",
      ...about(p.buyer),
    ],
  };
}

export function planCanceledText(p: {
  what: string;
  buyer: Buyer;
  student: string | null;
  endsOn: string;
  /** What they picked and wrote on the cancel page. */
  reason: string | null;
  note: string | null;
}): AlertText {
  return {
    subject: `Canceled: ${p.what}, ${who(p.buyer)}`,
    lines: [
      `${p.what} was canceled. It stays on until ${p.endsOn}, and nothing more is charged.`,
      ...(p.reason ? [`Reason: ${p.reason}.`] : []),
      ...(p.note ? [`They wrote: ${p.note}`] : []),
      ...(p.student ? [`It is for ${p.student}.`] : []),
      "",
      ...about(p.buyer),
    ],
  };
}
