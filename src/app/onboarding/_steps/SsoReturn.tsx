"use client";

// Back from Google or Microsoft (sso-callback/page.tsx). Clerk finishes the sign-in, or turns it into a
// new account when the email had none (components/auth/use-sso-return.ts), and then the plan-finder is
// loaded signed in, where it goes on to the level check (OnboardingClient.tsx).
import { useEffect } from "react";
import { useSsoReturn } from "@/components/auth/use-sso-return";
import { Guide } from "./Guide";
import { ACCOUNT_SAVED, FINDER } from "./shared";

/** Should nothing answer at all (no connection), the plan-finder is opened again after this long, with
 *  every answer kept. */
const GIVE_UP_MS = 15_000;
const onward = encodeURIComponent(ACCOUNT_SAVED);
const SIGN_IN = `/auth/sign-in?redirect_url=${onward}`;
const SIGN_UP_MORE = `/auth/sign-up/continue?redirect_url=${onward}`;
const FLOW = "/onboarding";

/** A full page load, so the server reads the new session with the request. */
const load = (url: string) => {
  window.location.href = url;
};

export function SsoReturn() {
  useSsoReturn({
    onApp: (decorateUrl) => load(decorateUrl(ACCOUNT_SAVED)),
    // a step the plan-finder's form does not have (a second factor, a missing detail): the sign-in
    // pages finish it and come back here
    onSignIn: () => load(SIGN_IN),
    onSignUp: () => load(SIGN_UP_MORE),
    // the student closed Google's page or said no there: back to the last screen, to pick again
    onNothing: () => window.location.replace(FLOW),
  });
  // the valley rests by the sea, where the plan-finder's last step left it
  useEffect(() => {
    const ks = document.getElementById("ks");
    if (ks) ks.dataset.flown = "1";
    document.dispatchEvent(new CustomEvent("karman:fly", { detail: 1 }));
    const back = window.setTimeout(() => window.location.replace(FLOW), GIVE_UP_MS);
    return () => window.clearTimeout(back);
  }, []);
  return (
    <div className="ob">
      <div className="ob-in">
        <Guide say={FINDER.account.returning} />
        {/* where Clerk draws its bot check, should it ever be switched on */}
        <div id="clerk-captcha" />
      </div>
    </div>
  );
}
