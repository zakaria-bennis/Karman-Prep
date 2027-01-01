"use client";

// Clerk around a page, with Karman's words and look, exactly as the root layout used to set it for every page.
// Loaded only where ClerkWhere.tsx asks for it. It also tells the store who is signed in (lib/auth/who.ts), for
// the parts of the page that no longer ask Clerk themselves. The look comes from the server, through the root
// layout: read here, it would bring every theme Clerk sells to each signed-in page (9 KB as it travels).
import { useEffect, type ReactNode } from "react";
import { AFTER_SIGN_OUT, isLeaving, signOutFully, stayHere } from "@/lib/auth/sign-out";
import {
  useAuth,
  useClerk,
  useUser,
  type ClerkProvider as PublicClerkProvider,
} from "@clerk/nextjs";
// Clerk's provider for this kind of app (the App Router), by its file. The package's own way in for a "use client"
// file is one provider for both kinds of Next.js app, and it brings the other kind's router with it: 27 KB more, as
// it travels, on every signed-in page (measured 2026-12-29). This is the provider the root layout's server-side
// <ClerkProvider> rendered until now. The version is pinned in package.json; if an upgrade moves the file, the
// build stops here.
// @ts-expect-error the file has no types of its own beside it; it is typed as the public provider below
import { ClientClerkProvider } from "../../../node_modules/@clerk/nextjs/dist/esm/app-router/client/ClerkProvider.js";

const ClerkProvider = ClientClerkProvider as typeof PublicClerkProvider;
import type { karmanClerkAppearance } from "@/lib/clerkAppearance";
import { KARMAN_AUTH_ROUTES } from "@/lib/auth/routes";
import { forgetWho, tellWho } from "@/lib/auth/who";

function TellWho() {
  const { isLoaded, isSignedIn, user } = useUser();
  const clerk = useClerk();
  useEffect(() => {
    tellWho({ isLoaded, isSignedIn: Boolean(isSignedIn), user: user ?? null, clerk });
  }, [isLoaded, isSignedIn, user, clerk]);
  useEffect(() => forgetWho, []);
  // Sign out was pressed on a page that was left before it had ended: ended here (lib/auth/sign-out.ts)
  const { sessionId: session } = useAuth();
  useEffect(() => {
    if (!isLoaded || window.karmanLeaves) return;
    if (isLeaving(session)) void signOutFully(clerk, AFTER_SIGN_OUT, () => {});
    else if (!isSignedIn && document.documentElement.dataset.leaving) stayHere();
  }, [isLoaded, isSignedIn, session, clerk]);
  return null;
}

export type ClerkLook = typeof karmanClerkAppearance;

export default function ClerkAll({ children, look }: { children?: ReactNode; look: ClerkLook }) {
  return (
    <ClerkProvider
      {...KARMAN_AUTH_ROUTES}
      appearance={look}
      localization={{
        // with two or more ways in, Clerk shortens each button to the provider's name; keep the full
        // sentence so the pills match "Continue with email" on the sign-in pages
        socialButtonsBlockButtonManyInView: "Continue with {{provider|titleize}}",
        // the field's name sits inside its pill (founder, 2026-11-13), so the placeholder is the name
        formFieldInputPlaceholder__emailAddress: "Email address",
        formFieldInputPlaceholder__password: "Password",
        formFieldInputPlaceholder__signUpPassword: "Password",
        // Clerk's own words name its field: "Email_address must be a valid email address."
        unstable__errors: {
          form_param_format_invalid__email_address:
            "Enter an email address, like name@example.com.",
          form_identifier_exists__email_address: "This email has an account. Sign in instead.",
        },
        signIn: {
          start: {
            title: "Log in to Karman",
            subtitle: "Welcome back",
          },
        },
        signUp: {
          start: {
            title: "Create your Karman account",
            subtitle: "Build your SAT routine",
          },
        },
      }}
      signInFallbackRedirectUrl="/portal"
      // a new account is asked the few sign-up questions first (who it is for, which SAT, the goal),
      // then lands in its portal (founder, 2026-11-25; it used to skip them and open the portal)
      signUpFallbackRedirectUrl="/onboarding"
      afterSignOutUrl="/"
    >
      <TellWho />
      {children}
    </ClerkProvider>
  );
}
