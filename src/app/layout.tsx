// ============================================================
// Root layout — Clerk + ThemeProvider + global styles
// ============================================================

import { STILL_BOOT } from "@/lib/flight/carry";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import localFont from "next/font/local";
import { ClerkProvider } from "@clerk/nextjs";
import { karmanClerkAppearance } from "@/lib/clerkAppearance";
import { KARMAN_AUTH_ROUTES } from "@/lib/auth/routes";
import { ThemeProvider } from "@/components/shared/ThemeProvider";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { themeBootstrapScript, themeStyleSheet } from "@/lib/themes/palettes";
import { deviceThemeBootstrapScript } from "@/lib/themes/device-mode";
import { portalModeBootScript } from "@/lib/themes/portal-mode";
import { quizRoleStyleSheet } from "@/lib/themes/quiz-roles";
import { ConfirmProvider } from "@/components/shared/ConfirmDialog";
import { DeploySafety } from "@/components/shared/DeploySafety";
import { ConnectionNotice } from "@/components/shared/ConnectionNotice";
import { OfflineReady } from "@/components/shared/OfflineReady";
import ImpersonationBanner from "@/components/admin/ImpersonationBanner";
import ReplayConsentBanner from "@/components/consent/ReplayConsentBanner";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";
import { IMPERSONATE_COOKIE, IMPERSONATE_USER_COOKIE } from "@/lib/supabase/queries/admin";
import { viewAsFor } from "@/lib/auth/real-admin";
import { createAdminClient } from "@/lib/supabase/server";
import { resolveConsentState } from "@/lib/consent/server";
import "./globals.css";
import "./tokens.css";
import "./no-select.css";
import "./touch.css";
import "./figure-font.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

// Question figures (SVG figures, geometry, charts, tables) use STIX Two Text, an
// open-license (OFL, see fonts/stix-two-text/OFL.txt) Times-style serif that matches
// the look of printed SAT figures. Bundled locally; not preloaded because only
// figure pages use it. Applied through one shared rule in globals.css.
const figureSerif = localFont({
  src: [
    { path: "./fonts/stix-two-text/stix-two-text-latin-400-normal.woff2", style: "normal" },
    { path: "./fonts/stix-two-text/stix-two-text-latin-400-italic.woff2", style: "italic" },
  ],
  weight: "400",
  variable: "--font-figure",
  display: "swap",
  preload: false,
  fallback: ["Times New Roman", "Times", "serif"],
});

// ─── Karman type stack (docs/archive/brand.md) ────────────────────────
//   Plex Serif    → display + headings
//   Plex Sans     → body, UI labels, buttons
//   Plex Mono     → technical labels, code, equations
//   Atkinson      → LMS long-form reading (lesson text, passages)
//
// Each registers a CSS variable on <body>; consumed in components
// via `font-family: var(--font-plex-serif), Georgia, serif;` etc.
// Weights below 300 and above 600 are explicitly forbidden by the
// brand brief — only request what's actually used.
// `display: swap` shows the fallback immediately and swaps when
// the webfont loads; LCP-friendly.
const plexSerif = localFont({
  src: [
    { path: "./fonts/web/ibm-plex-serif-latin-300-normal.woff2", weight: "300", style: "normal" },
    { path: "./fonts/web/ibm-plex-serif-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/web/ibm-plex-serif-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/web/ibm-plex-serif-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-plex-serif",
  display: "swap",
});
const plexSans = localFont({
  src: [
    { path: "./fonts/web/ibm-plex-sans-latin-300-normal.woff2", weight: "300", style: "normal" },
    { path: "./fonts/web/ibm-plex-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/web/ibm-plex-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/web/ibm-plex-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-plex-sans",
  display: "swap",
});
const plexMono = localFont({
  src: [
    { path: "./fonts/web/ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/web/ibm-plex-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-plex-mono",
  display: "swap",
});
const atkinson = localFont({
  src: [
    {
      path: "./fonts/web/atkinson-hyperlegible-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/web/atkinson-hyperlegible-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-atkinson",
  display: "swap",
});

export const metadata: Metadata = {
  // Resolves relative OG image paths and canonical URLs to the production
  // domain so social-share previews work in dev and prod.
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://karmanprep.com"),
  title: {
    default: "Karman Prep — SAT Practice and Tutoring",
    template: "%s | Karman",
  },
  description:
    "SAT practice, a starting-point diagnostic, and tutoring support. Find a useful next step for your Math and Reading & Writing preparation.",
  keywords: [
    "SAT tutoring",
    "SAT prep",
    "SAT math",
    "college admissions",
    "score improvement",
    "online SAT tutor",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: process.env.NEXT_PUBLIC_APP_URL,
    siteName: "Karman",
    title: "Karman Prep — SAT Practice and Tutoring",
    description: "SAT practice, a starting-point diagnostic, and tutoring support.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Karman Prep — SAT Practice and Tutoring",
    description: "A clearer next step for your SAT preparation.",
  },
  robots: { index: true, follow: true },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Check for the admin "View as" cookies — if either is set, float
  // a banner site-wide so the admin can always exit impersonation,
  // even from inside a portal they don't normally control.
  const cookieStore = await cookies();
  // the cookies count only for a real admin (they can be set by hand)
  const { role: impersonatedRole, userId: impersonatedUserId } = await viewAsFor({
    role: cookieStore.get(IMPERSONATE_COOKIE)?.value ?? null,
    userId: cookieStore.get(IMPERSONATE_USER_COOKIE)?.value ?? null,
  });
  const consentState = await resolveConsentState();

  let impersonatedUserName: string | null = null;
  if (impersonatedUserId) {
    const { data } = await createAdminClient()
      .from("users")
      .select("first_name, last_name, email")
      .eq("id", impersonatedUserId)
      .maybeSingle();
    if (data) {
      const full = [data.first_name, data.last_name].filter(Boolean).join(" ").trim();
      impersonatedUserName = full || (data.email as string | null) || null;
    }
  }

  return (
    <ClerkProvider
      {...KARMAN_AUTH_ROUTES}
      appearance={karmanClerkAppearance}
      localization={{
        // with two or more ways in, Clerk shortens each button to the provider's name; keep the full
        // sentence so the pills match "Continue with email" on the sign-in pages
        socialButtonsBlockButtonManyInView: "Continue with {{provider|titleize}}",
        // the field's name sits inside its pill (founder, 2026-11-13), so the placeholder is the name
        formFieldInputPlaceholder__emailAddress: "Email address",
        formFieldInputPlaceholder__password: "Password",
        formFieldInputPlaceholder__signUpPassword: "Password",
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
      <html lang="en" className="dark" data-theme="observatory" suppressHydrationWarning>
        <head>
          <style
            id="karman-account-themes"
            dangerouslySetInnerHTML={{ __html: themeStyleSheet() }}
          />
          <style
            id="karman-quiz-roles"
            dangerouslySetInnerHTML={{ __html: quizRoleStyleSheet() }}
          />
          <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript() }} />
          <script dangerouslySetInnerHTML={{ __html: deviceThemeBootstrapScript() }} />
          {/* the portal's light or dark choice, on every signed-in screen (lib/themes/portal-mode.ts) */}
          <script dangerouslySetInnerHTML={{ __html: portalModeBootScript() }} />
          {/* the last picture of the landscape, for a page that carries it on (lib/flight/carry.ts) */}
          <script dangerouslySetInnerHTML={{ __html: STILL_BOOT }} />
        </head>
        <body
          className={`${geistSans.variable} ${geistMono.variable} ${plexSerif.variable} ${plexSans.variable} ${plexMono.variable} ${atkinson.variable} ${figureSerif.variable} antialiased`}
        >
          {/* a page left open across a deploy reloads once instead of breaking (lib/deploy/skew.ts) */}
          <DeploySafety />
          {/* a calm word when the connection drops, and when it is back (lib/connection/online.ts) */}
          <ConnectionNotice />
          {/* keeps Karman's own "you're offline" page on the device (public/sw.js) */}
          <OfflineReady />
          <ThemeProvider>
            <ConfirmProvider>
              {impersonatedRole && (
                <ImpersonationBanner role={impersonatedRole} userName={impersonatedUserName} />
              )}
              {children}
              <ThemeToggle floating />
              <ReplayConsentBanner show={consentState === "banner_show"} />
              <AnalyticsTracker siteDefault={consentState === "banner_hidden"} />
            </ConfirmProvider>
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
