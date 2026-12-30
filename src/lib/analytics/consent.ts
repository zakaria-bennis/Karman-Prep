// ============================================================
// When may a usage event be recorded? Pure, so it is unit-tested (consent.test.ts).
//
// Public site (marketing pages, sign-in, the calculator page):
//   * Do Not Track or Global Privacy Control on      -> never.
//   * Cookie banner answered "Essentials only" (no)  -> never.
//   * Cookie banner answered "Allow all" (yes)       -> yes.
//   * No answer yet, in a place where the banner asks first (EU/EEA/UK, California, or no
//     location known)                                -> no, until they allow.
//   * No answer, somewhere the banner is not shown   -> yes (first-party only, no ads, no
//     cross-site ids), the same posture src/lib/consent takes for those places.
//
// Signed-in portals: only totals are kept (how often a part is opened and for how long), with no person
// on them. "Essentials only", Do Not Track and Global Privacy Control stop those too. A signed-out
// request for a portal page records nothing. Practice, the account and payments are the service itself
// and live in their own tables.
// ============================================================

import { requiresOptInConsent, type Region } from "@/lib/consent/regions";

export interface SiteConsentInput {
  /** Value of the banner cookie: "yes", "no" or missing. */
  cookie: string | null | undefined;
  region: Region;
  /** The DNT request header ("1" means do not track). */
  dnt: string | null | undefined;
  /** The Sec-GPC request header ("1" means opt out). */
  gpc: string | null | undefined;
}

export function privacySignalOn(dnt: string | null | undefined, gpc: string | null | undefined) {
  return dnt?.trim() === "1" || gpc?.trim() === "1";
}

/** The visitor said no, in the cookie note or through the browser. Nothing is recorded, anywhere. */
export function refused({ cookie, dnt, gpc }: Omit<SiteConsentInput, "region">): boolean {
  return cookie === "no" || privacySignalOn(dnt, gpc);
}

export function siteEventsAllowed({ cookie, region, dnt, gpc }: SiteConsentInput): boolean {
  if (refused({ cookie, dnt, gpc })) return false;
  if (cookie === "yes") return true;
  return !requiresOptInConsent(region);
}

export type Surface = "site" | "portal" | "ours";

/** The one gate the track route uses. */
export function mayRecord(
  surface: Surface,
  input: SiteConsentInput & { signedIn: boolean }
): boolean {
  if (surface === "ours") return false;
  if (surface === "portal") return input.signedIn && !refused(input);
  return siteEventsAllowed(input);
}
