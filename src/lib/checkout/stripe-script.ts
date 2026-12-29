// The one way Stripe's own script comes into a page, for every form that takes a payment or a card:
// the hours sheet, the card form in Billing, and the payment page.
// From /pure: the script is fetched when a payment is opened, never by a page that only carries the
// form's file (founder, 2026-12-29: "only at payment"; kept by first-load.test.ts).
import { loadStripe } from "@stripe/stripe-js/pure";

export { loadStripe };

/** How long a payment may take to open (our own answer, Stripe's script, its fields) before the form
 *  says it did not load and offers Try again. */
export const LOAD_LIMIT = 15_000;

/** Gives up on a script that never answered, so the next try fetches it anew. Stripe's loader keeps
 *  one promise for the whole page and lets go of it only when the script fails, so a request left
 *  hanging is told here that it failed. A script that has already arrived is kept. */
export function dropStripe() {
  if (window.Stripe) return;
  for (const script of document.querySelectorAll('script[src^="https://js.stripe.com/"]'))
    script.dispatchEvent(new Event("error"));
}
