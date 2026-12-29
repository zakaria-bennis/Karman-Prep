// The one way Stripe's own script comes into a page, for every form that takes a payment or a card:
// the hours sheet, the card form in Billing, and the payment page.
// From /pure: the script is fetched when a payment is opened, never by a page that only carries the
// form's file (founder, 2026-12-29: "only at payment"; kept by first-load.test.ts).
import { loadStripe } from "@stripe/stripe-js/pure";

/** How long a payment may take to open (our own answer, Stripe's script, its fields) before the form
 *  says it did not load and offers Try again. */
export const LOAD_LIMIT = 15_000;

/** The address of a script that never answered, once one was given up on. */
let hung = "";
let tries = 0;
let again: Promise<void> | null = null;

export async function openStripe(publishableKey: string) {
  if (hung && !window.Stripe) await (again ??= fetchAgain());
  return loadStripe(publishableKey);
}

/** Gives up on a script that never answered, so the next try fetches it anew. Stripe's loader keeps
 *  one promise for the whole page and lets go of it only when the script fails, so a request left
 *  hanging is told here that it failed. A script that has already arrived is kept. */
export function dropStripe() {
  if (window.Stripe) return;
  const scripts = document.querySelectorAll<HTMLScriptElement>(
    'script[src^="https://js.stripe.com/"]'
  );
  for (const script of scripts) {
    hung = script.src.split("?")[0];
    script.dispatchEvent(new Event("error"));
    script.remove();
  }
}

/** After a request that hangs, the browser gives a second script with the same address that same
 *  request to wait on (measured in Chromium, 2026-12-29). So the next one has its own address. Once it
 *  is in, Stripe's loader finds it there and fetches nothing. */
function fetchAgain(): Promise<void> {
  tries += 1;
  const script = document.createElement("script");
  script.src = `${hung}?try=${tries}`;
  return new Promise<void>((done, fail) => {
    script.addEventListener("load", () => done());
    script.addEventListener("error", () => fail(new Error("Stripe's script did not load")));
    document.head.append(script);
  }).finally(() => {
    again = null;
  });
}
