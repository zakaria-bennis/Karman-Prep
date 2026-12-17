// A link from the admin portal to the same thing on Stripe's own dashboard, where refunds are made
// (the admin portal never refunds by itself). Test keys open Stripe's test dashboard.

const BASE = "https://dashboard.stripe.com/";
const ID = /^[a-z]{2,5}_[A-Za-z0-9_]{6,}$/;
const PAGE: Record<string, string> = {
  cus: "customers/",
  sub: "subscriptions/",
  pi: "payments/",
  ch: "payments/",
  in: "invoices/",
};

/** True when the server runs on Stripe test keys. */
export function stripeTestMode(key = process.env.STRIPE_SECRET_KEY ?? ""): boolean {
  return /^(sk|rk)_test_/.test(key);
}

/** The dashboard page for one Stripe id, or null for anything that is not a Stripe id. */
export function stripeDashboardUrl(id: string, test: boolean): string | null {
  if (!ID.test(id)) return null;
  const root = BASE + (test ? "test/" : "");
  const page = PAGE[id.slice(0, id.indexOf("_"))];
  return page ? `${root}${page}${id}` : `${root}search?query=${encodeURIComponent(id)}`;
}

/** The best Stripe page for a person: their customer, else their newest subscription, payment or
 *  checkout. Ids are given newest first within each kind. */
export function personStripeUrl(
  ids: { customers: string[]; subscriptions: string[]; payments: string[]; checkouts: string[] },
  test: boolean
): string | null {
  for (const id of [...ids.customers, ...ids.subscriptions, ...ids.payments, ...ids.checkouts]) {
    const url = stripeDashboardUrl(id, test);
    if (url) return url;
  }
  return null;
}
