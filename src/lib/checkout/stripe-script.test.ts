// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { dropStripe, loadStripe } from "./stripe-script";

// Stripe's own loader, unmocked: jsdom never fetches the script, so it hangs until the test answers it
const scripts = () => [...document.querySelectorAll('script[src^="https://js.stripe.com/"]')];
afterEach(() => {
  delete (window as { Stripe?: unknown }).Stripe;
});

it("a script that never answered is dropped, and the next try fetches a new one", async () => {
  const first = loadStripe("pk_test_made_up").catch(() => "gave up");
  const [hung] = scripts();
  expect(hung).toBeTruthy();
  dropStripe();
  expect(await first).toBe("gave up");

  const second = loadStripe("pk_test_made_up");
  expect(scripts()).toHaveLength(1);
  expect(scripts()[0]).not.toBe(hung);
  const stripe = {};
  Object.assign(window, { Stripe: () => stripe });
  scripts()[0].dispatchEvent(new Event("load"));
  expect(await second).toBe(stripe);
  // a script that has arrived is kept
  dropStripe();
  expect(await loadStripe("pk_test_made_up")).toBe(stripe);
});
