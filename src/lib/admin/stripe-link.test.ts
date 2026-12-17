import { describe, expect, it } from "vitest";
import { personStripeUrl, stripeDashboardUrl, stripeTestMode } from "./stripe-link";

describe("stripe links", () => {
  it("opens the right dashboard page for each kind of id", () => {
    expect(stripeDashboardUrl("cus_ABC123def", false)).toBe(
      "https://dashboard.stripe.com/customers/cus_ABC123def"
    );
    expect(stripeDashboardUrl("pi_3Abcdefg", false)).toBe(
      "https://dashboard.stripe.com/payments/pi_3Abcdefg"
    );
    expect(stripeDashboardUrl("sub_1Abcdefg", true)).toBe(
      "https://dashboard.stripe.com/test/subscriptions/sub_1Abcdefg"
    );
    expect(stripeDashboardUrl("cs_test_a1B2c3D4", true)).toBe(
      "https://dashboard.stripe.com/test/search?query=cs_test_a1B2c3D4"
    );
  });

  it("refuses anything that is not a Stripe id", () => {
    expect(stripeDashboardUrl("", false)).toBeNull();
    expect(stripeDashboardUrl("admin", false)).toBeNull();
    expect(stripeDashboardUrl("cus_abc/../../x", false)).toBeNull();
    expect(stripeDashboardUrl("a@b.com", false)).toBeNull();
  });

  it("knows test keys from live ones", () => {
    expect(stripeTestMode("sk_test_x")).toBe(true);
    expect(stripeTestMode("rk_test_x")).toBe(true);
    expect(stripeTestMode("sk_live_x")).toBe(false);
    expect(stripeTestMode("")).toBe(false);
  });

  it("prefers the customer, then a subscription, payment or checkout", () => {
    const none = { customers: [], subscriptions: [], payments: [], checkouts: [] };
    expect(personStripeUrl(none, false)).toBeNull();
    expect(
      personStripeUrl({ ...none, payments: ["pi_3Abcdefg"], customers: ["cus_ABC123def"] }, false)
    ).toBe("https://dashboard.stripe.com/customers/cus_ABC123def");
    expect(personStripeUrl({ ...none, checkouts: ["bad", "cs_live_a1B2c3D4"] }, false)).toBe(
      "https://dashboard.stripe.com/search?query=cs_live_a1B2c3D4"
    );
  });
});
