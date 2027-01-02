// ============================================================
// Root layout — ThemeProvider + global styles. Clerk is loaded where it is needed
// (components/auth/ClerkWhere.tsx): around every page but the marketing pages.
// ============================================================

import { STILL_BOOT } from "@/lib/flight/carry";
import { EARLY_FORMS_BOOT } from "@/lib/perf/early-forms";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import ClerkWhere from "@/components/auth/ClerkWhere";
import { karmanClerkAppearance } from "@/lib/clerkAppearance";
import { ThemeProvider } from "@/components/shared/ThemeProvider";
import { themeBootstrapScript, themeStyleSheet } from "@/lib/themes/palettes";
import { deviceThemeBootstrapScript } from "@/lib/themes/device-mode";
import { whoseBootScript } from "@/lib/auth/whose";
import { portalModeBootScript } from "@/lib/themes/portal-mode";
import { quizRoleStyleSheet } from "@/lib/themes/quiz-roles";
import { DeploySafety } from "@/components/shared/DeploySafety";
import { ClearedNotice } from "@/components/shared/ClearedNotice";
import { SigningOut } from "@/components/shared/SigningOut";
import { ConnectionNotice } from "@/components/shared/ConnectionNotice";
import { OfflineReady } from "@/components/shared/OfflineReady";
import ViewAsBannerLater from "@/components/admin/ViewAsBannerLater";
import ConsentGate from "@/components/consent/ConsentGate";
import { SHARE_PICTURE } from "@/components/site/meta";
import "./globals.css";
// the least thickness of the lines in math
import "./math-lines.css";
import "./tokens.css";
import "./no-select.css";
import "./touch.css";
import "./phone.css";
import "./loading-wide.css";
import "./figure-font.css";
import "./brand-buttons.css";
import "./still.css";
import "./level-colors.css";

// None of the faces in this file is preloaded: a preload here goes to every page, and the public pages and the
// portals each preload the two they are set in (site/hanken-font.ts, site/home/fonts.ts, portal/fonts.ts). All of
// them together were 560 KB before the first word on a phone (found 2026-12-23).
const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  preload: false,
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  preload: false,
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
  preload: false,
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
  preload: false,
});
const plexMono = localFont({
  src: [
    { path: "./fonts/web/ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/web/ibm-plex-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-plex-mono",
  display: "swap",
  preload: false,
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
  preload: false,
});

/* What a page with no details of its own shows in a tab and a shared link. The marketing pages, sign-in and
   the sign-up questions each have their own (components/site/meta.ts). It names no address: each page's own
   would be wrong as this one's. */
const TITLE = "Karman Prep: SAT prep with a score guarantee";
const DESCRIPTION =
  "SAT prep with a free level check, a study plan built from what you got wrong, and a score guarantee.";

export const metadata: Metadata = {
  // Resolves relative OG image paths and canonical URLs to the production
  // domain so social-share previews work in dev and prod.
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://karmanprep.com"),
  title: { default: TITLE, template: "%s | Karman" },
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Karman Prep",
    title: TITLE,
    description: DESCRIPTION,
    images: [SHARE_PICTURE],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [SHARE_PICTURE.url],
  },
  robots: { index: true, follow: true },
};

// Every page fills a phone's whole screen, round the notch and the home line, and keeps its own things clear of them
// (env(safe-area-inset-*), which is 0 without this; phone.css does the sides). Nobody is kept from zooming in.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Reads nothing from the request (no cookies, no headers), so a page that reads nothing either is built
// once and served the same to everyone: the public pages (launch checklist, "Server-side caching enabled
// for public pages", 2026-12-10; layout-static.test.ts keeps it so). What differs per visitor is asked in
// the browser: the cookie card (ConsentGate) and, off the portals, the admin's "view as" notice
// (ViewAsBannerLater); the portals draw that notice on the server (lib/admin/view-as-areas.ts).
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark" data-theme="observatory" suppressHydrationWarning>
      <head>
        <style id="karman-account-themes" dangerouslySetInnerHTML={{ __html: themeStyleSheet() }} />
        <style id="karman-quiz-roles" dangerouslySetInnerHTML={{ __html: quizRoleStyleSheet() }} />
        {/* what one account typed is gone before the next person's page reads it (lib/auth/whose.ts) */}
        <script dangerouslySetInnerHTML={{ __html: whoseBootScript() }} />
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript() }} />
        <script dangerouslySetInnerHTML={{ __html: deviceThemeBootstrapScript() }} />
        {/* the portal's light or dark choice, on every signed-in screen (lib/themes/portal-mode.ts) */}
        <script dangerouslySetInnerHTML={{ __html: portalModeBootScript() }} />
        {/* the last picture of the landscape, for a page that carries it on (lib/flight/carry.ts) */}
        <script dangerouslySetInnerHTML={{ __html: STILL_BOOT }} />
        {/* a form sent before the page's code has come keeps what was typed (lib/perf/early-forms.ts) */}
        <script dangerouslySetInnerHTML={{ __html: EARLY_FORMS_BOOT }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${plexSerif.variable} ${plexSans.variable} ${plexMono.variable} ${atkinson.variable} ${figureSerif.variable} antialiased`}
      >
        {/* a page left open across a deploy reloads once instead of breaking (lib/deploy/skew.ts) */}
        <DeploySafety />
        {/* a calm word when the connection drops, and when it is back (lib/connection/online.ts) */}
        <ConnectionNotice />
        <ClearedNotice />
        <SigningOut />
        {/* keeps Karman's own "you're offline" page on the device (public/sw.js) */}
        <OfflineReady />
        <ClerkWhere look={karmanClerkAppearance}>
          <ThemeProvider>
            <ViewAsBannerLater />
            {children}
            <ConsentGate />
          </ThemeProvider>
        </ClerkWhere>
      </body>
    </html>
  );
}
