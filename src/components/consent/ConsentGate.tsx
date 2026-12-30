"use client";

// Whether this visitor is asked about cookies, decided in the browser so that no page has to read the
// visitor's region while it is drawn (the public pages are then the same for everyone and built once).
// A choice already made is in the consent cookie and needs no question to the server; otherwise
// GET /api/consent reads the region (lib/consent/server.ts). Until the answer comes, the card stays away
// and nothing is recorded: the same as a visitor who must be asked.
// Where no card is asked, the answer is kept for this visit (this tab, until it is closed), so the server is asked
// once and not on every page. Where a card is asked nothing is kept until the visitor has chosen.
import { useEffect, useState } from "react";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";
import PostHogGate from "@/components/analytics/PostHogGate";
import { POSTHOG, agreed, onPublicPages } from "@/lib/posthog/rules";
import type { ConsentState } from "@/lib/consent/server";
import ReplayConsentBanner from "./ReplayConsentBanner";

const CONSENT_COOKIE = "karman_replay_consent";
/** Kept in the tab's own storage once the server has said that this visitor is not asked. */
const NOT_ASKED = "karman:no-cookie-card";
const notAsked = {
  known() {
    try {
      return sessionStorage.getItem(NOT_ASKED) === "1";
    } catch {
      return false;
    }
  },
  keep() {
    try {
      sessionStorage.setItem(NOT_ASKED, "1");
    } catch {
      // storage is off: the server is asked on each page, as before
    }
  },
};
const STATES: readonly ConsentState[] = [
  "banner_hidden",
  "banner_show",
  "banner_ask",
  "consent_yes",
  "consent_no",
];

/** The choice kept in the cookie, when there is one. */
export function stateFromCookie(cookie: string): ConsentState | null {
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${CONSENT_COOKIE}=([^;]*)`));
  const v = m ? decodeURIComponent(m[1]) : null;
  // a yes from before PostHog was named is asked once more (lib/posthog/rules.ts)
  if (v === "yes" && onPublicPages(POSTHOG) && agreed(cookie) !== "yes") return "banner_ask";
  return v === "yes" ? "consent_yes" : v === "no" ? "consent_no" : null;
}

export default function ConsentGate() {
  const [state, setState] = useState<ConsentState | null>(null);

  useEffect(() => {
    const kept = stateFromCookie(document.cookie) ?? (notAsked.known() ? "banner_hidden" : null);
    if (kept) {
      setState(kept);
      return;
    }
    let live = true;
    fetch("/api/consent", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { state?: string } | null) => {
        const s = STATES.find((x) => x === body?.state);
        if (s === "banner_hidden") notAsked.keep();
        if (live && s) setState(s);
      })
      .catch(() => {
        // unknown: no card and nothing recorded, the careful default
      });
    return () => {
      live = false;
    };
  }, []);

  // A visitor where no card is asked may be counted from now on: tell the counter, after it has been
  // drawn with the new setting below.
  const counted = state === "banner_hidden" || state === "banner_ask";
  useEffect(() => {
    if (counted) window.dispatchEvent(new Event("karman:consent"));
  }, [counted]);

  return (
    <>
      <ReplayConsentBanner show={state === "banner_show" || state === "banner_ask"} />
      <AnalyticsTracker siteDefault={state === null ? null : counted} />
      {POSTHOG.key ? <PostHogGate /> : null}
    </>
  );
}
