import { describe, expect, it } from "vitest";
import { launchSetup } from "./launch-setup";

const ready = {
  STRIPE_SECRET_KEY: "sk_live_secretvalue",
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_live_publicvalue",
  STRIPE_WEBHOOK_SECRET: "whsec_value",
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_live_clerkvalue",
  RESEND_API_KEY: "re_value",
  RESEND_FROM_EMAIL: "hello@example.invalid",
  ADMIN_NOTIFICATION_EMAIL: "founder@example.invalid",
  CRON_SECRET: "cronvalue",
  NUMBERS_KEY: "numbersvalue",
  DEEPSEEK_API_KEY: "deepseekvalue",
  ANTHROPIC_API_KEY: "claudevalue",
};
const row = (rows: ReturnType<typeof launchSetup>, label: string) =>
  rows.find((r) => r.label === label)!;

describe("launch setup", () => {
  it("is all good when every live setting is there and the lock is off", () => {
    expect(launchSetup(ready).every((r) => r.tone === "good")).toBe(true);
  });
  it("flags missing settings and test mode", () => {
    const rows = launchSetup({ ...ready, STRIPE_SECRET_KEY: "sk_test_x", RESEND_API_KEY: "" });
    expect(row(rows, "Stripe secret key")).toMatchObject({ state: "Test mode", tone: "warn" });
    expect(row(rows, "Resend key")).toMatchObject({ state: "Missing", tone: "bad" });
  });
  it("asks for a key for each AI company", () => {
    const rows = launchSetup({ ...ready, ANTHROPIC_API_KEY: "" });
    expect(row(rows, "AI key, Claude")).toMatchObject({ state: "Missing", tone: "bad" });
    expect(row(rows, "AI key, DeepSeek").state).toBe("Set");
  });
  it("warns when the publishable key's mode differs from the secret key's", () => {
    const rows = launchSetup({ ...ready, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_x" });
    expect(row(rows, "Stripe publishable key").detail).toMatch(/differs/);
  });
  it("shows the password lock", () => {
    expect(row(launchSetup({ ...ready, SITE_PASSWORD: "x" }), "Password lock").state).toBe("On");
  });
  it("never shows a value", () => {
    const text = JSON.stringify(launchSetup({ ...ready, SITE_PASSWORD: "lockvalue" }));
    for (const value of [...Object.values(ready), "lockvalue"]) expect(text).not.toContain(value);
  });
});
