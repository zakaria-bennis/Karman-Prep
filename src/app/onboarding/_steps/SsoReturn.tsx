"use client";

// Back from Google or Microsoft (sso-callback/page.tsx). Clerk finishes the sign-in, or turns it into a
// new account when the email had none (components/auth/use-sso-return.ts), and then the plan-finder is
// loaded signed in, where it goes on to the level check (OnboardingClient.tsx).
import { useEffect, useState } from "react";
import { LEVEL_CHECK } from "@/components/level-check/ahead";
import { useSsoReturn } from "@/components/auth/use-sso-return";
import { Guide } from "./Guide";
import { ReadyStep } from "./ReadyStep";
import { ACCOUNT_SAVED, FINDER, GO_NEXT } from "./shared";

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

/** Whether the tap before the account was headed to the level check. */
const toLevelCheck = () => {
  try {
    return sessionStorage.getItem(GO_NEXT) === LEVEL_CHECK;
  } catch {
    return false;
  }
};

export function SsoReturn() {
  const [made, setMade] = useState(false);
  useSsoReturn({
    onApp: (decorateUrl) => {
      const url = decorateUrl(ACCOUNT_SAVED);
      // on the way to the level check it goes on right here, with no second page load
      if (url === ACCOUNT_SAVED && toLevelCheck()) setMade(true);
      else load(url);
    },
    // a step the plan-finder's form does not have (a second factor, a missing detail): the sign-in
    // pages finish it and come back here
    onSignIn: () => load(SIGN_IN),
    onSignUp: () => load(SIGN_UP_MORE),
    // the student closed Google's page or said no there: back to the last screen, to pick again
    onNothing: () => window.location.replace(FLOW),
  });
  useEffect(() => {
    if (made) return;
    const back = window.setTimeout(() => window.location.replace(FLOW), GIVE_UP_MS);
    return () => window.clearTimeout(back);
  }, [made]);
  // the valley rests by the sea, where the plan-finder's last step left it
  useEffect(() => {
    const ks = document.getElementById("ks");
    if (ks) ks.dataset.flown = "1";
    document.dispatchEvent(new CustomEvent("karman:fly", { detail: 1 }));
  }, []);
  return (
    <div className="ob">
      <div className="ob-in">
        {made ? <ReadyStep /> : <Guide say={FINDER.account.returning} />}
        {/* where Clerk draws its bot check, should it ever be switched on */}
        <div id="clerk-captcha" />
      </div>
    </div>
  );
}
