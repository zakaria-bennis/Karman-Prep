// Loaded into the site's server by a test (NODE_OPTIONS=--require): calls to Stripe go to the made-up one.
// It refuses to run with a real key.
if (/^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY || ""))
  throw new Error("The made-up Stripe never runs with a live key.");
const home = process.env.FAKE_STRIPE_URL || "http://localhost:4242";
const real = globalThis.fetch;
globalThis.fetch = function toFake(input, init) {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.startsWith("https://api.stripe.com/")) return real(input, init);
  const at = home + url.slice("https://api.stripe.com".length);
  return real(
    typeof input === "string" || input instanceof URL ? at : new Request(at, input),
    init
  );
};
