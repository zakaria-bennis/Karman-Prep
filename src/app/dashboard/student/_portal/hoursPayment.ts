// The payment behind the Add hours sheet (SchedulePay.tsx): opened when the sheet is, and kept while
// the tab lives, so a sheet closed and opened again finds the same one.
import type { Stripe } from "@stripe/stripe-js";
import { LOAD_LIMIT, dropStripe, loadStripe } from "@/lib/checkout/stripe-script";
import { CANNOT_OPEN } from "@/lib/schedule/hours-shared";

export type Card = { id: string; brand: string; last4: string };
export type Opened = { clientSecret: string; intentId: string; stripe: Stripe; card: Card | null };

/** Stripe's script or our own answer never arrived. */
const NOT_LOADED = "The payment didn't load. Check your connection, or turn off your ad blocker.";

/** Why no payment is open, in the student's words. `again`: another try can help (not so for a
 *  refusal, such as hours on a plan that has none). */
export type Unopened = { says: string; again: boolean };
export function whyNot(e: unknown): Unopened {
  if (e instanceof Refused) return { says: e.message, again: e.message === CANNOT_OPEN };
  return { says: e instanceof NotLoaded ? NOT_LOADED : CANNOT_OPEN, again: true };
}
/** Our own server's word on why it opened none. */
class Refused extends Error {}
class NotLoaded extends Error {}

// It is kept for one account (its Clerk id, "-" when signed out): this module lives as long as the
// tab, and the payment holds that account's saved card and a key to pay with it, so another account
// signing in here never sees or uses it.
let ready: { who: string; at: Promise<Opened> } | null = null;
export function opening(who: string): Promise<Opened> {
  if (ready?.who !== who) {
    const at = inTime();
    ready = { who, at };
    // one that failed is not kept: the next try opens a fresh one
    at.catch(() => {
      if (ready?.at === at) ready = null;
    });
  }
  return ready.at;
}
/** Paid, or no use: the next sheet opens a new payment. */
export function forget() {
  ready = null;
}

/** Opens a payment, or gives up after LOAD_LIMIT. */
function inTime(): Promise<Opened> {
  const stop = new AbortController();
  return new Promise((done, fail) => {
    const limit = setTimeout(() => {
      stop.abort();
      dropStripe();
      fail(new NotLoaded());
    }, LOAD_LIMIT);
    open(stop.signal)
      .then(done, fail)
      .finally(() => clearTimeout(limit));
  });
}
async function open(signal: AbortSignal): Promise<Opened> {
  const res = await fetch("/api/schedule/hours", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hours: 1 }),
    signal,
  }).catch(() => {
    throw new NotLoaded();
  });
  const body = (await res.json().catch(() => ({}))) as {
    clientSecret?: string;
    intentId?: string;
    publishableKey?: string;
    card?: Card | null;
    error?: string;
  };
  if (!res.ok || !body.clientSecret || !body.intentId || !body.publishableKey)
    throw new Refused(body.error || CANNOT_OPEN);
  const stripe = await loadStripe(body.publishableKey).catch(() => null);
  if (!stripe) throw new NotLoaded();
  return {
    clientSecret: body.clientSecret,
    intentId: body.intentId,
    stripe,
    card: body.card ?? null,
  };
}
