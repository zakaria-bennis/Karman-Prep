"use client";

// Back from Google or Microsoft, on a page of ours (use-account-flow.ts sends them there). It finishes
// what Clerk started: a sign-in that is complete becomes the session; a sign-in for an email with no
// account becomes a new account; a sign-up for an email that has one becomes a sign-in.
// These are the steps of Clerk's own <HandleSSOCallback> (@clerk/react 6.17), which @clerk/nextjs only
// offers from 7.9.13. Once the package is past that, this file can give way to that component.
import { useEffect, useRef } from "react";
import { useClerk, useSignIn, useSignUp } from "@clerk/nextjs";

export function useSsoReturn({
  onApp,
  onSignIn,
  onSignUp,
  onNothing,
}: {
  /** Signed in: where to go, given Clerk's way of dressing the address. */
  onApp: (decorateUrl: (url: string) => string) => void;
  /** The sign-in needs a step more (a second factor). */
  onSignIn: () => void;
  /** The new account needs a detail more. */
  onSignUp: () => void;
  /** Nothing to finish: the visitor closed the provider's page, or said no there. */
  onNothing: () => void;
}) {
  const clerk = useClerk();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const ran = useRef(false);
  const on = useRef({ onApp, onSignIn, onSignUp, onNothing });
  useEffect(() => {
    on.current = { onApp, onSignIn, onSignUp, onNothing };
  });
  useEffect(() => {
    if (!clerk.loaded || ran.current) return;
    ran.current = true;
    const enter = (attempt: typeof signIn | typeof signUp) =>
      attempt.finalize({ navigate: ({ decorateUrl }) => on.current.onApp(decorateUrl) });
    // read afresh each time: a call to Clerk changes them
    const inStatus = (): string => signIn.status;
    const upStatus = (): string => signUp.status;
    void (async () => {
      try {
        if (inStatus() === "complete") return void (await enter(signIn));
        if (signUp.isTransferable) {
          await signIn.create({ transfer: true });
          if (inStatus() === "complete") return void (await enter(signIn));
          return on.current.onSignIn();
        }
        if (
          inStatus() === "needs_first_factor" &&
          !signIn.supportedFirstFactors?.every((f) => f.strategy === "enterprise_sso")
        )
          return on.current.onSignIn();
        if (signIn.isTransferable) {
          await signUp.create({ transfer: true });
          if (upStatus() === "complete") return void (await enter(signUp));
          return on.current.onSignUp();
        }
        if (upStatus() === "complete") return void (await enter(signUp));
        if (inStatus() === "needs_second_factor" || inStatus() === "needs_new_password")
          return on.current.onSignIn();
        const session = signIn.existingSession?.sessionId || signUp.existingSession?.sessionId;
        if (session)
          return void (await clerk.setActive({
            session,
            navigate: ({ decorateUrl }) => on.current.onApp(decorateUrl),
          }));
        on.current.onNothing();
      } catch {
        on.current.onNothing();
      }
    })();
  }, [clerk, clerk.loaded, signIn, signUp]);
}
