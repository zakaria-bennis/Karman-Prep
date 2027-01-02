import { execFileSync } from "node:child_process";
import { withSentryConfig } from "@sentry/nextjs/config";
import { cspReportUri } from "./scripts/build/csp-report.mjs";
import { pageDates } from "./scripts/build/page-dates.mjs";

/** Clerk's Frontend API host, read from the publishable key (pk_test_ or pk_live_ + base64 of "host$").
 *  Development instances fall back to Clerk's shared *.clerk.accounts.dev hosts. */
function clerkFrontendApiHost() {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
  try {
    const host = Buffer.from(key.split("_")[2] ?? "", "base64")
      .toString("utf8")
      .replace(/\$$/, "");
    if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host)) return `https://${host}`;
  } catch {
    // fall through
  }
  return "https://*.clerk.accounts.dev";
}

// Content-Security-Policy, REPORT-ONLY for now: browsers log what it would block and block nothing.
// Every third-party origin the site loads from, found by reading the code (2026-12-03):
//   - Clerk (sign-in): its Frontend API host (scripts + calls), img.clerk.com (avatars),
//     challenges.cloudflare.com (Clerk's bot check, script + frame).
//   - Stripe (src/components/site/reserve/PayStage.tsx, dashboard/student/_portal/SchedulePay.tsx):
//     js.stripe.com (script + frames), api.stripe.com (calls), hooks.stripe.com and m.stripe.network
//     (frames).
//   - Supabase (src/lib/supabase/client.ts, chat realtime): *.supabase.co over https and wss, and
//     legacy images.
//   - Sentry (src/lib/observability/browser-errors.ts): error reports to *.sentry.io (no tunnel route).
//   - Images: *.r2.dev, *.r2.cloudflarestorage.com, images.karmanprep.com.
//   - Uploaded audio and video (the admin video uploader): *.r2.dev and images.karmanprep.com, so
//     media-src names them. An applicant's video plays in the admin from Supabase storage.
//   - Cloudflare Web Analytics: not in the code, but Cloudflare can inject its beacon from the
//     dashboard, so static.cloudflareinsights.com and cloudflareinsights.com are allowed.
// Inline scripts and styles (theme bootstrap in src/app/layout.tsx, Next.js data) need 'unsafe-inline'
// until they move to nonces or hashes. Fonts are self-hosted by next/font; KaTeX fonts are bundled.
// Every would-be block is reported to Sentry (scripts/build/csp-report.mjs), so the policy can be
// switched to blocking once a week of real visits (sign-in, a payment, a lesson, the calculator) shows
// no report from Karman's own pages.
const CLERK_FAPI = clerkFrontendApiHost();
const CSP_REPORT_URI = cspReportUri(process.env.NEXT_PUBLIC_SENTRY_DSN);
// PostHog, only on a site built with its key (src/lib/posthog/rules.ts)
const POSTHOG_HOSTS = /^phc_/.test(process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "")
  ? ` ${process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com"} https://us-assets.i.posthog.com`
  : "";
const CSP_RULES = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${CLERK_FAPI} https://challenges.cloudflare.com https://js.stripe.com https://*.js.stripe.com https://static.cloudflareinsights.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://img.clerk.com https://*.r2.dev https://*.r2.cloudflarestorage.com https://images.karmanprep.com https://*.supabase.co",
  "font-src 'self' data:",
  "media-src 'self' blob: https://*.r2.dev https://images.karmanprep.com https://*.supabase.co",
  `connect-src 'self' ${CLERK_FAPI} https://api.stripe.com https://*.supabase.co wss://*.supabase.co https://*.sentry.io https://cloudflareinsights.com${POSTHOG_HOSTS}`,
  "frame-src 'self' https://challenges.cloudflare.com https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com https://m.stripe.network",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");
const CSP_REPORT_ONLY = [
  CSP_RULES,
  ...(CSP_REPORT_URI ? [`report-uri ${CSP_REPORT_URI}`] : []),
].join("; ");
/** Pages whose address can carry a private link (a paid seat's, an invitation's, or a way back to one).
 *  A browser's report quotes the page's whole address, and goes to Sentry without passing the scrubbing
 *  in src/lib/observability/browser-errors-clean.ts, so these pages have the same policy and send no report. */
const NO_CSP_REPORT = ["/reserve/:path*", "/join/:path*", "/auth/:path*", "/studio/join/:path*"];

/** @type {import('next').NextConfig} */
// Security headers on every page and API response (the 2026-11-08 site audit). The
// Content-Security-Policy is report-only (see CSP_REPORT_ONLY above) until a trial shows it is safe
// for Clerk, Stripe, Sentry and the calculator.
// HSTS has no includeSubDomains, so other subdomains (mail links, image hosts) are never forced to HTTPS.
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Left off in development so the page review board (scripts/dev/review-board.mjs) can frame the site.
  ...(process.env.NODE_ENV === "development"
    ? []
    : [{ key: "X-Frame-Options", value: "SAMEORIGIN" }]),
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // the microphone is for talking to the tutor (src/lib/voice), and both are for the video in an
  // application to teach (/teach): our own pages only, and the browser asks each time
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(self), geolocation=(), browsing-topics=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  // Left off in development too: the dev server's hot reload uses eval and would flood the console.
  ...(process.env.NODE_ENV === "development"
    ? []
    : [{ key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY }]),
];

/** The git commit being built, short; "" outside a git checkout. */
function gitCommit() {
  try {
    return execFileSync("git", ["rev-parse", "--short=10", "HEAD"], {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
  } catch {
    return "";
  }
}

/** One stamp per build: the commit and the time of the build (letters, digits and dashes only, as
 *  Next.js requires of a deploymentId). Used twice:
 *  - read by the server as process.env.KP_BUILD_ID (inlined at build time): the Worker's shared cache
 *    keys its copies with it, so a deploy never reads a copy an older build wrote in another shape
 *    (src/lib/cache/shared.ts);
 *  - as Next.js's deploymentId: a page opened before a deploy sends the old id with its next page
 *    change, and Next.js loads the page fresh instead of asking for code the new build no longer has
 *    (incident 2026-12-05; src/lib/deploy/skew.ts catches the rest).
 *  Kept in process.env so every process of one build or dev server reads the same stamp. KP_BUILD_ID
 *  may be passed in to pin it. */
const KP_BUILD_ID = (process.env.KP_BUILD_ID ||= [gitCommit(), Date.now().toString(36)]
  .filter(Boolean)
  .join("-")
  .replace(/[^a-zA-Z0-9_-]/g, "-"));

/** The day each public page last changed, for sitemap.xml (scripts/build/page-dates.mjs). Worked out once per
 *  production build, and kept in process.env like the stamp above. */
if (process.env.KP_PAGE_DATES === undefined) {
  const dates = process.env.NODE_ENV === "production" ? pageDates() : {};
  process.env.KP_PAGE_DATES = JSON.stringify(dates);
  if (process.env.NODE_ENV === "production")
    console.log(`sitemap: ${Object.keys(dates).length} pages with a date`);
}
const { KP_PAGE_DATES } = process.env;

const nextConfig = {
  env: { KP_BUILD_ID, KP_PAGE_DATES },
  deploymentId: KP_BUILD_ID,
  // No "x-powered-by: Next.js" on responses.
  poweredByHeader: false,
  // No Next.js badge in the corner of the page while developing: it sits on top of the design.
  devIndicators: false,
  // Development only: other names this computer may be opened by (a phone on the same network or
  // cable). Set DEV_ORIGINS to a comma-separated list of hosts; with none, only localhost may.
  allowedDevOrigins: (process.env.DEV_ORIGINS ?? "").split(",").filter(Boolean),
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      // the later rule wins for the same header
      ...(process.env.NODE_ENV === "development"
        ? []
        : NO_CSP_REPORT.map((source) => ({
            source,
            headers: [{ key: "Content-Security-Policy-Report-Only", value: CSP_RULES }],
          }))),
    ];
  },
  // Marketing pages replaced in the October 2026 rebuild: old links land on the page that replaced them.
  async redirects() {
    return [
      { source: "/plans", destination: "/pricing", permanent: true },
      // The addresses people type; the pages are under /auth. What follows the ? is kept.
      { source: "/sign-in/:path*", destination: "/auth/sign-in/:path*", permanent: true },
      { source: "/sign-up/:path*", destination: "/auth/sign-up/:path*", permanent: true },
      // The picture credits page is gone (founder, 2026-12-27): the names that must be given are at the end of the Terms.
      { source: "/credits", destination: "/terms", permanent: true },
      // The public calculator page is down until it is reworked (founder, 2026-11-25). The calculator
      // itself stays inside the quiz.
      { source: "/calculator", destination: "/", permanent: false },
      // The student portal is one page now (2026-11-22): the old addresses open the matching tab.
      {
        source: "/dashboard/student/account",
        destination: "/dashboard/student?page=account",
        permanent: false,
      },
      {
        source: "/dashboard/student/settings",
        destination: "/dashboard/student?page=account",
        permanent: false,
      },
      {
        source: "/dashboard/student/library",
        destination: "/dashboard/student?page=library",
        permanent: false,
      },
      {
        source: "/dashboard/student/progress",
        destination: "/dashboard/student?page=progress",
        permanent: false,
      },
      {
        source: "/dashboard/student/homework",
        destination: "/dashboard/student?page=homework",
        permanent: false,
      },
      {
        source: "/dashboard/student/schedule",
        destination: "/dashboard/student?page=schedule",
        permanent: false,
      },
      {
        source: "/dashboard/student/rewards",
        destination: "/dashboard/student?page=rewards",
        permanent: false,
      },
      {
        source: "/dashboard/student/chat",
        destination: "/dashboard/student?page=chat",
        permanent: false,
      },
      {
        source: "/dashboard/student/library/:path*",
        destination: "/dashboard/student?page=library",
        permanent: false,
      },
      {
        source: "/dashboard/student/quizzes/:path*",
        destination: "/dashboard/student",
        permanent: false,
      },
      {
        source: "/dashboard/student/invite-parent",
        destination: "/dashboard/student?page=account&folder=people",
        permanent: false,
      },
      // The old Learn landing page and its two skill maps are the Library now (2026-11-08). Redirected here,
      // in one trip: as a redirect inside the page it came after /learn's loading screen had streamed, so
      // Next sent it as a one-second refresh plus a second redirect in the browser.
      { source: "/learn", destination: "/dashboard/student?page=library", permanent: false },
      { source: "/learn/math", destination: "/dashboard/student?page=library", permanent: false },
      {
        source: "/learn/reading",
        destination: "/dashboard/student?page=library",
        permanent: false,
      },
      // and so are their single lessons, which were never written: each page only said "coming soon",
      // beside a button that marked it mastered (their page is still in src/app/learn/[subject])
      {
        source: "/learn/:subject(math|reading)/:nodeId",
        destination: "/dashboard/student?page=library",
        permanent: false,
      },
      // a Domain quiz is homework, and opens over the portal (2026-12-31)
      {
        source: "/learn/domain/:domainId",
        destination: "/dashboard/student?page=homework",
        permanent: false,
      },
      // Three old pages, deleted (founder, 2026-12-30): the portal has each of them (gap G174).
      { source: "/learn/daily", destination: "/dashboard/student", permanent: false },
      {
        source: "/learn/history",
        destination: "/dashboard/student?page=mistakes",
        permanent: false,
      },
      {
        source: "/learn/time-trial",
        destination: "/dashboard/student?page=library#practice",
        permanent: false,
      },
      { source: "/free-diagnostic", destination: "/auth/sign-up", permanent: false },
      { source: "/diagnostic", destination: "/learn/diagnostic", permanent: true },
      { source: "/blog", destination: "/", permanent: true },
      // The country pages, their guides and the state pages are gone (founder, 2026-12-29). The college scores
      // page, /sat-scores-for-colleges, stays: these match whole folder names only.
      { source: "/sat-prep/:path*", destination: "/", permanent: true },
      { source: "/sat-scores/:path*", destination: "/", permanent: true },
      { source: "/questions", destination: "/auth/sign-up", permanent: false },
    ];
  },
  // Cloudflare Workers (via OpenNext) needs the Node.js runtime
  // compatibility flag — set in wrangler.toml.
  // See: https://opennext.js.org/cloudflare/get-started
  experimental: {
    // How style files are packed for the pages that share them. By default Turbopack packs small ones from all over
    // the site into bundles of 100 KB and more, so a student's first screen waited for the styles of the website's
    // intro and of the exam, and for the website's headline font (phone speed, 2027-01-02). "graph" weighs what each
    // page would carry for nothing against one more request, which costs little over HTTP/2.
    cssChunking: { type: "graph", requestCost: 10_000, weightDistribution: 0.1 },
    serverActions: {
      // Default is 1 MB. Bulk question imports send a parsed CSV in
      // the request body; when figures are inlined as base64 data
      // URLs (~190 KB per image), a typical SAT PDF's CSV runs
      // 3–5 MB. 25 MB gives us plenty of headroom for the worst
      // PDFs and is well under Cloudflare Workers' request body cap.
      bodySizeLimit: "25mb",
    },
  },
  images: {
    // CF Workers don't run the default Next.js Image Optimization API;
    // serve images unoptimized (R2-hosted images are already PNG/WebP).
    // We can swap to a CF Image Resizing later if we want on-the-fly
    // transforms, but for static figure cards this is fine. No other site is named here: pages load
    // pictures from where they are kept, and /_next/image fetches none.
    unoptimized: true,
  },
};

// Conditionally activate the OpenNext dev tooling so local `next dev`
// behaves identically to production. Only loaded in dev to avoid
// affecting build performance.
if (process.env.NODE_ENV === "development") {
  await import("@opennextjs/cloudflare/init")
    .then((m) => m.initOpenNextCloudflareForDev?.())
    .catch(() => {});
}

// Wrap with Sentry to enable runtime error capture + source-map upload.
// Source-map upload requires SENTRY_AUTH_TOKEN — if absent (e.g. local dev,
// CI without secrets), the Sentry plugin skips upload but still wires up
// runtime error capture: sentry.server/edge.config.ts + instrumentation.ts, and in the browser
// src/instrumentation-client.ts.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  // Browser source maps are made for the upload, then deleted, so the public assets never carry them
  // (scripts/build/patch-cf-worker.mjs fails the build if one is left). Replaces hideSourceMaps, which v10 no longer has.
  sourcemaps: { deleteSourcemapsAfterUpload: true },
  // Disable telemetry to Sentry about the Sentry plugin itself
  telemetry: false,
});
