// Whether a key or a Stripe id belongs to live or test mode, read from its prefix alone (the value itself
// is never shown). Shared by the launch checklist and the checkout rules.

/** "live" or "test" for a key that starts with `<prefix>_live_` or `<prefix>_test_`; null otherwise. */
export function keyMode(value: string | undefined, prefix: string): "live" | "test" | null {
  const v = value?.trim();
  if (!v) return null;
  if (v.startsWith(`${prefix}_live_`)) return "live";
  if (v.startsWith(`${prefix}_test_`)) return "test";
  return null;
}

/** The mode of the server's Stripe secret key (a secret key, or a restricted one). */
export const stripeKeyMode = (key = process.env.STRIPE_SECRET_KEY) =>
  keyMode(key, "sk") ?? keyMode(key, "rk");
