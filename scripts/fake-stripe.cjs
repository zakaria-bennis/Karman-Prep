// The robot runner's stand-in for Stripe (worker B, 2026-12-16), loaded into the dev server with
// NODE_OPTIONS=--require. It answers the few calls the billing page makes for one invented plan
// (sub_fake1 on cus_fake1) with an invented card and two invented receipts, so the page is filmed as
// a paying student sees it. Nothing leaves the runner: every other Stripe call gets an empty list
// (reads) or an error (writes). Never used outside the feature-shots workflow.
const fs = require("node:fs");
const FILE = "/tmp/fake-stripe-state.json";
const END = Math.floor(Date.UTC(2027, 0, 16, 12) / 1000);
const read = () => {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch {
    return { cancel: false };
  }
};
const sub = (s) => ({
  id: "sub_fake1",
  object: "subscription",
  status: "active",
  customer: "cus_fake1",
  cancel_at_period_end: s.cancel,
  cancel_at: s.cancel ? END : null,
  items: { object: "list", data: [{ id: "si_fake1", current_period_end: END }] },
  default_payment_method: {
    id: "pm_fake1",
    object: "payment_method",
    card: { brand: "mastercard", last4: "7316", exp_month: 9, exp_year: 2029 },
  },
  latest_invoice: null,
});
const invoice = (n, paidAt) => ({
  id: `in_fake${n}`,
  object: "invoice",
  amount_paid: 6900,
  created: paidAt,
  status: "paid",
  status_transitions: { paid_at: paidAt },
  hosted_invoice_url: `https://example.invalid/receipt/${n}`,
});
const list = (data) => ({ object: "list", data, has_more: false, url: "/v1/list" });
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "request-id": "req_fake" },
  });
const real = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : (input.url ?? String(input)));
  if (url.hostname !== "api.stripe.com") return real(input, init);
  const method = (init.method ?? "GET").toUpperCase();
  const path = url.pathname;
  if (path === "/v1/subscriptions/sub_fake1") {
    const s = read();
    if (method === "POST") {
      const p = new URLSearchParams(String(init.body ?? ""));
      if (p.has("cancel_at_period_end")) s.cancel = p.get("cancel_at_period_end") === "true";
      if (p.get("cancel_at") === "") s.cancel = false;
      fs.writeFileSync(FILE, JSON.stringify(s));
    }
    return json(sub(s));
  }
  if (path === "/v1/invoices" && url.searchParams.get("status") === "paid")
    return json(
      list([
        invoice(2, Math.floor(Date.UTC(2026, 10, 16, 15) / 1000)),
        invoice(1, Math.floor(Date.UTC(2026, 9, 16, 15) / 1000)),
      ])
    );
  if (method === "GET") return json(list([]));
  return json({ error: { type: "invalid_request_error", message: "Not in the fake" } }, 400);
};
