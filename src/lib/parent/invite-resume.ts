/*
 * A parent's invite, remembered through sign-up.
 *
 * The usual way back is the address: a signed-out student is sent to Clerk's sign-up with
 * `redirect_url=/join/student/<token>`, Clerk keeps that parameter through every step of its own
 * form (the emailed code, a password, Google or Microsoft), and returns there. Only Clerk's
 * force-redirect setting could override it, and Karman sets none (src/app/layout.tsx sets
 * fallbacks only).
 *
 * The address is lost when the student leaves the sign-up page: they close the tab and later tap
 * "Get started" on the home page, or sign in another day. So the invite is also kept in this
 * browser for a day, in a cookie the page's scripts cannot read. A new account's first stop
 * (/onboarding) and every sign-in's (/portal) send the student back to the invite once, and the
 * cookie is cleared on that trip or when they answer.
 *
 * Shared computer: someone else signing in on the same browser within the day is shown the invite
 * once. They still have to press Connect, the parent sees who connected, and either side can
 * disconnect. The link in the browser's history gives the same reach for a week.
 */
import { INVITE_TOKEN_PATTERN } from "./invite-core";
import { studentInvitePath } from "./student-invite-model";

export const INVITE_COOKIE = "kp-student-invite";

/** One day: long enough to finish signing up, short enough to leave a shared computer soon. */
export const INVITE_COOKIE_MAX_AGE_S = 24 * 60 * 60;

export function inviteCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: INVITE_COOKIE_MAX_AGE_S,
  };
}

/** Where a remembered invite leads, or null when the cookie is absent or not a real token. */
export function rememberedInvitePath(value: string | undefined | null): string | null {
  return value && INVITE_TOKEN_PATTERN.test(value) ? studentInvitePath(value) : null;
}

/** The sign-up address for a signed-out student holding this invite. Built from the checked
 *  token only, never from anything else in the request. */
export function signUpForInvite(token: string, fallback: string): string {
  const back = INVITE_TOKEN_PATTERN.test(token) ? studentInvitePath(token) : fallback;
  return `/auth/sign-up?redirect_url=${encodeURIComponent(back)}`;
}
