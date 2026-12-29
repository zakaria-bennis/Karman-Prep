// @vitest-environment jsdom
import { expect, it } from "vitest";
import { dropStripe, openStripe } from "./stripe-script";

// Stripe's own loader, unmocked: jsdom never fetches the script, so it hangs until the test answers it
const script = () => {
  const all = document.querySelectorAll<HTMLScriptElement>('script[src^="https://js.stripe.com/"]');
  expect(all).toHaveLength(1);
  return all[0];
};
const open = () => openStripe("pk_test_made_up").catch(() => "gave up");

it("a script that never answered is given up on, and each next try asks at a new address", async () => {
  const first = open();
  const plain = script().src;
  expect(plain).not.toContain("?");
  dropStripe();
  expect(await first).toBe("gave up");

  // two forms trying at once share one request; it hangs too
  const second = [open(), open()];
  expect(script().src).toBe(`${plain}?try=1`);
  dropStripe();
  expect(await Promise.all(second)).toEqual(["gave up", "gave up"]);

  // the third is blocked, the fourth comes
  const third = open();
  script().dispatchEvent(new Event("error"));
  expect(await third).toBe("gave up");
  script().remove();
  const fourth = open();
  expect(script().src).toBe(`${plain}?try=3`);
  const stripe = {};
  Object.assign(window, { Stripe: Object.assign(() => stripe, { version: "dahlia" }) });
  script().dispatchEvent(new Event("load"));
  expect(await fourth).toBe(stripe);

  // a script that has arrived is kept, and nothing more is fetched
  dropStripe();
  expect(await open()).toBe(stripe);
  expect(script().src).toBe(`${plain}?try=3`);
});
