"use client";

// Whether this visitor is asked about cookies, decided in the browser so that no page has to read the
// visitor's region while it is drawn (the public pages are then the same for everyone and built once).
// A choice already made is in the consent cookie and needs no question to the server; otherwise
// GET /api/consent reads the region (lib/consent/server.ts). Until the answer comes, the card stays away
// and nothing is recorded: the same as a visitor who must be asked.
import { useEffect, useState } from "react";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";
import type { ConsentState } from "@/lib/consent/server";
import ReplayConsentBanner from "./ReplayConsentBanner";

const CONSENT_COOKIE = "karman_replay_consent";
const STATES: readonly ConsentState[] = [
  "banner_hidden",
  "banner_show",
  "consent_yes",
  "consent_no",
];

/** The choice kept in the cookie, when there is one. */
export function stateFromCookie(cookie: string): ConsentState | null {
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${CONSENT_COOKIE}=([^;]*)`));
  const v = m ? decodeURIComponent(m[1]) : null;
  return v === "yes" ? "consent_yes" : v === "no" ? "consent_no" : null;
}

export default function ConsentGate() {
  const [state, setState] = useState<ConsentState | null>(null);

  useEffect(() => {
    const kept = stateFromCookie(document.cookie);
    if (kept) {
      setState(kept);
      return;
    }
    let live = true;
    fetch("/api/consent", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { state?: string } | null) => {
        const s = STATES.find((x) => x === body?.state);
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
  useEffect(() => {
    if (state === "banner_hidden") window.dispatchEvent(new Event("karman:consent"));
  }, [state]);

  return (
    <>
      <ReplayConsentBanner show={state === "banner_show"} />
      <AnalyticsTracker siteDefault={state === "banner_hidden"} />
    </>
  );
}
