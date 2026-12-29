// The invite survives sign-up. Clerk's own code decides where a finished sign-up goes
// (RedirectUrls, from @clerk/shared, the library its sign-up form runs on), so these tests feed it
// exactly what the invite page sends and what the site gives Clerk, step by step.
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PRESERVED_QUERYSTRING_PARAMS } from "@clerk/shared/internal/clerk-js/constants";
import { RedirectUrls } from "@clerk/shared/internal/clerk-js/redirectUrls";
import { createAllowedRedirectOrigins } from "@clerk/shared/internal/clerk-js/url";
import { newInviteToken } from "./invite-core";
import {
  INVITE_COOKIE_MAX_AGE_S,
  inviteCookieOptions,
  rememberedInvitePath,
  signUpForInvite,
} from "./invite-resume";
import { STUDENT_INVITE_NEXT } from "./student-invite-model";

const ORIGIN = "https://karmanprep.com";
const realWindow = (globalThis as { window?: unknown }).window;
beforeAll(() => {
  (globalThis as { window?: unknown }).window = { location: new URL(`${ORIGIN}/auth/sign-up`) };
});
afterAll(() => {
  (globalThis as { window?: unknown }).window = realWindow;
});

/** What components/auth/ClerkAll.tsx gives ClerkProvider, plus the origins Clerk allows by default. */
const providerOptions = () => ({
  signInFallbackRedirectUrl: "/portal",
  signUpFallbackRedirectUrl: "/onboarding",
  allowedRedirectOrigins: createAllowedRedirectOrigins(
    undefined,
    "clerk.karmanprep.com",
    "production"
  ),
});

/** Where Clerk sends a finished sign-up that is at this address. */
const afterSignUp = (address: string) =>
  new RedirectUrls(
    providerOptions(),
    {},
    new URL(address, ORIGIN).searchParams
  ).getAfterSignUpUrl();

/** The address of Clerk's next step (the emailed code, a password): it carries only the
 *  parameters Clerk preserves. */
const nextStep = (address: string, step: string) => {
  const kept = new RedirectUrls(
    providerOptions(),
    {},
    new URL(address, ORIGIN).searchParams
  ).getPreservedSearchParams();
  return `/auth/sign-up/${step}?${kept.toString()}`;
};

describe("the way back through Clerk's sign-up", () => {
  const token = newInviteToken();
  const invite = `${ORIGIN}/join/student/${token}`;

  it("a finished sign-up returns to the invite, not the usual first stop", () => {
    expect(afterSignUp(signUpForInvite(token, STUDENT_INVITE_NEXT))).toBe(invite);
    expect(afterSignUp("/auth/sign-up")).toBe(`${ORIGIN}/onboarding`);
  });

  it("the invite is kept through the emailed code and every later step", () => {
    expect(PRESERVED_QUERYSTRING_PARAMS).toContain("redirect_url");
    let address = signUpForInvite(token, STUDENT_INVITE_NEXT);
    for (const step of ["verify-email-address", "continue", "sso-callback"]) {
      address = nextStep(address, step);
      expect(afterSignUp(address)).toBe(invite);
    }
  });

  it("another site in redirect_url is ignored", () => {
    expect(afterSignUp("/auth/sign-up?redirect_url=https%3A%2F%2Fevil.example%2Fx")).toBe(
      `${ORIGIN}/onboarding`
    );
  });

  it("nothing in the site's Clerk set-up can override the invite", () => {
    // only a force-redirect beats redirect_url; the site must give Clerk fallbacks only
    for (const file of ["src/app/layout.tsx", "src/components/auth/CabinStage.tsx"])
      expect(readFileSync(file, "utf8")).not.toMatch(/ForceRedirectUrl/);
    expect(readFileSync(".env.example", "utf8")).not.toMatch(/FORCE_REDIRECT/);
  });

  it("a malformed link signs up toward the free test, without the invite", () => {
    expect(afterSignUp(signUpForInvite("../../admin", STUDENT_INVITE_NEXT))).toBe(
      `${ORIGIN}${STUDENT_INVITE_NEXT}`
    );
  });
});

describe("the invite kept in the browser for a day", () => {
  it("leads back only for a real token", () => {
    const token = newInviteToken();
    expect(rememberedInvitePath(token)).toBe(`/join/student/${token}`);
    expect(rememberedInvitePath("https://evil.example")).toBeNull();
    expect(rememberedInvitePath("")).toBeNull();
    expect(rememberedInvitePath(undefined)).toBeNull();
  });

  it("is unreadable by page scripts and lasts one day", () => {
    expect(inviteCookieOptions(true)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: INVITE_COOKIE_MAX_AGE_S,
    });
    expect(INVITE_COOKIE_MAX_AGE_S).toBe(86_400);
  });
});
