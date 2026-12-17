// The robot runner's stand-in for Stripe (worker B, 2026-12-16): a small HTTPS server on the runner,
// with api.stripe.com pointed at it in the runner's /etc/hosts and a self-signed certificate that
// only the runner's dev server is told to accept. It answers the few calls the billing page makes for
// one invented plan (sub_fake1 on cus_fake1) with an invented card and two invented receipts, so the
// page is filmed as a paying student sees it. Every other read gets an empty list and every other
// write an error. Run: node fake-stripe.cjs <key.pem> <cert.pem>. Never used outside the workflow.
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
/** One answer: [status, body]. */
function answer(method, url, body) {
  const path = url.pathname;
  if (path === "/v1/subscriptions/sub_fake1") {
    const s = read();
    if (method === "POST") {
      const p = new URLSearchParams(body);
      if (p.has("cancel_at_period_end")) s.cancel = p.get("cancel_at_period_end") === "true";
      if (p.get("cancel_at") === "") s.cancel = false;
      fs.writeFileSync(FILE, JSON.stringify(s));
    }
    return [200, sub(s)];
  }
  if (path === "/v1/invoices" && url.searchParams.get("status") === "paid")
    return [
      200,
      list([
        invoice(2, Math.floor(Date.UTC(2026, 10, 16, 15) / 1000)),
        invoice(1, Math.floor(Date.UTC(2026, 9, 16, 15) / 1000)),
      ]),
    ];
  if (method === "GET") return [200, list([])];
  return [400, { error: { type: "invalid_request_error", message: "Not in the fake" } }];
}

const [key, cert] = process.argv.slice(2);
require("node:https")
  .createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const [status, out] = answer(req.method, new URL(req.url, "https://api.stripe.com"), body);
      console.log("fake-stripe", req.method, req.url, status);
      res.writeHead(status, { "content-type": "application/json", "request-id": "req_fake" });
      res.end(JSON.stringify(out));
    });
  })
  .listen(443, "127.0.0.1", () => console.log("fake-stripe listening"));
