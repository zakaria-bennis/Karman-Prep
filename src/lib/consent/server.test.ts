import { beforeEach, describe, expect, it, vi } from "vitest";

let choice: string | undefined;
let region = "OH";
const on = vi.hoisted(() => ({ value: false }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (choice ? { value: choice } : undefined) }),
  headers: async () => new Headers({ "cf-ipcountry": "US", "cf-region-code": region }),
}));
vi.mock("@/lib/posthog/rules", () => ({
  POSTHOG: {},
  AGREED_COOKIE: "karman_posthog",
  onPublicPages: () => on.value,
}));
import { resolveConsentState } from "./server";

describe("who is shown the cookie card", () => {
  beforeEach(() => {
    choice = undefined;
    region = "OH";
    on.value = false;
  });
  it("only states that ask first, while PostHog is off", async () => {
    expect(await resolveConsentState()).toBe("banner_hidden");
    region = "NY";
    expect(await resolveConsentState()).toBe("banner_show");
  });
  it("everyone, once PostHog is on", async () => {
    on.value = true;
    expect(await resolveConsentState()).toBe("banner_ask");
    region = "NY";
    expect(await resolveConsentState()).toBe("banner_show");
  });
  it("nobody who has chosen", async () => {
    on.value = true;
    choice = "no";
    expect(await resolveConsentState()).toBe("consent_no");
    choice = "yes";
    expect(await resolveConsentState()).toBe("consent_yes");
  });
});
