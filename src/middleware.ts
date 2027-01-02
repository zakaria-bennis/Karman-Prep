// ============================================================
// Clerk middleware — protects platform routes AND enforces
// pre-launch maintenance gating.
//
// Maintenance mode (default while NEXT_PUBLIC_KARMAN_LAUNCHED !== "true"):
//   · Every non-essential URL is rewritten to /coming-soon for
//     visitors who aren't signed in.
//   · Sign-in/sign-up routes stay reachable so the operator can
//     log in. Once authenticated, all routes work normally.
//   · Webhooks, cron handlers, and Clerk's own auth APIs stay
//     reachable so external integrations don't break.
//
// To go live publicly: set NEXT_PUBLIC_KARMAN_LAUNCHED="true" in
// the Cloudflare Worker env (Settings → Variables and Secrets) and
// redeploy. The gate switches off; the homepage + marketing pages
// become public again.
// ============================================================

import {
  clerkMiddleware,
  createRouteMatcher,
  type ClerkMiddlewareAuth,
} from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { KARMAN_AUTH_ROUTES } from "@/lib/auth/routes";
import { ROUTES, SITE_PAGES } from "@/components/site/routes";
import { clientIp, withinLimit } from "@/lib/security/rate-limit";
import { siteLock } from "@/lib/site-lock/lock";
import { isSharedCachePath } from "@/lib/cache/shared";
import { backstopFrom, isUnknownAddress, LOST_HEADER } from "@/lib/routes/known";

/** Dev-only auth bypass. When NODE_ENV !== "production" and
 *  DEV_IMPERSONATE_CLERK_ID is set, the entire Clerk gate is
 *  short-circuited so the developer (or a smoke-test harness)
 *  can view authenticated pages without going through sign-in.
 *  See src/lib/auth/dev-auth.ts for the page-level companion.
 *
 *  IMPORTANT: when this is active we skip `clerkMiddleware()`
 *  entirely, not just call NextResponse.next() inside it.
 *  `clerkMiddleware` validates `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
 *  on every request even if the handler short-circuits, which
 *  fails when CI runs with a placeholder key (E2E workflow). */
const DEV_AUTH_BYPASS_ACTIVE =
  process.env.NODE_ENV !== "production" && (process.env.DEV_IMPERSONATE_CLERK_ID ?? "").length > 0;

/** Cal.com OAuth routes. Listed exactly (not a /api/cal prefix) so look-alike
 *  paths such as /api/calendar or /api/calls stay protected. Each route checks
 *  the signed-in tutor itself. The Cal.com webhook is /api/webhooks/cal. */
const CAL_OAUTH_ROUTES = [
  "/api/cal/oauth/start",
  "/api/cal/oauth/callback",
  "/api/cal/oauth/disconnect",
];

/** Routes always exempt from the maintenance gate AND auth check.
 *  Used for: the coming-soon page itself, sign-in flows, webhooks,
 *  cron triggers, public APIs that need to keep functioning. */
const isMaintenanceExempt = createRouteMatcher([
  "/coming-soon",
  "/auth/sign-in(.*)",
  "/auth/sign-up(.*)",
  "/api/stripe/webhook", // Stripe webhooks
  ...CAL_OAUTH_ROUTES,
  "/api/webhooks(.*)", // Slack/Zoom/etc.
  "/api/cron(.*)", // CF cron triggers (self-auth via CRON_SECRET)
  "/api/email/subscribe", // Coming-soon notify form posts here
  "/api/email/stop", // the link in an email that stops it; its signature is the credential
  "/api/consent", // the session-replay consent banner, shown to signed-out visitors too
  "/api/ask", // the home page's question bar; the route caps how often it answers
  "/api/build", // which build is serving: a page left open across a deploy asks before it reloads
  "/api/up", // asked every half hour from outside: do the site and its database answer
  "/api/numbers", // the week in counts; its own key opens it (NUMBERS_KEY)
  "/api/track", // first-party usage events; the route applies the consent rules itself
  "/photo", // a phone that scanned the code beside a student's work; the code is the credential
  "/api/photo", // where that phone sends the photo
  "/api/calendar/feed/(.*)", // Calendar apps fetch it; the secret token is the credential
]);

/** Routes that don't require auth in normal (post-launch) operation.
 *  Used only when NEXT_PUBLIC_KARMAN_LAUNCHED === "true". */
const isPublicRoute = createRouteMatcher([
  "/checkout/start", // plan buttons: Stripe when signed in, Get started first when not
  "/checkout/done", // a payment made before an account existed (the old rule): Get started, then the portal
  // a tutor's, class's or parent's link: each page sends a signed-out visitor to sign up or in itself
  "/join(.*)",
  "/reserve(.*)", // reserve a cohort seat: the form, the welcome page and the account link
  "/call", // book a free call, by itself: where the plan-finder sends a private-tutoring plan
  "/private-tutoring/start", // pick a private package: buy it (sign-up comes first), or an optional free call
  // the marketing site (src/components/site/routes.ts)
  "/",
  "/program",
  "/private-tutoring",
  "/pricing",
  "/guarantee",
  "/free-practice-test",
  "/sat-scores-for-colleges",
  "/faq",
  "/about",
  "/teach", // apply to teach at Karman; its uploads are checked by the page's own actions
  "/contact",
  "/research",
  "/privacy",
  "/terms",
  "/refunds",
  "/cookies",
  // old marketing addresses, redirected in next.config.mjs
  "/free-diagnostic",
  "/plans",
  "/questions",
  "/blog(.*)",
  "/sitemap.xml",
  "/robots.txt",
  "/llms.txt",
  "/coming-soon",
  "/auth/sign-in(.*)",
  "/auth/sign-up(.*)",
  "/onboarding(.*)",
  "/api/stripe/webhook",
  ...CAL_OAUTH_ROUTES,
  "/api/webhooks(.*)",
  "/api/email/subscribe",
  "/api/email/stop",
  "/api/consent",
  "/api/consent/school",
  "/api/ask",
  "/api/build",
  "/api/up",
  "/api/track",
  "/api/numbers",
  "/api/cron(.*)",
  "/photo",
  "/api/photo",
  "/api/calendar/feed/(.*)",
  "/api/lessons/film/(.*)", // the signed pass in the address opens it (src/lib/lessons/film-door.ts)
]);

const LAUNCHED = process.env.NEXT_PUBLIC_KARMAN_LAUNCHED === "true";

/** Bypass middleware — used only when DEV_AUTH_BYPASS_ACTIVE.
 *  Doesn't call any Clerk APIs, so a placeholder publishable key
 *  in CI doesn't crash the request pipeline. */
function bypassMiddleware(_request: NextRequest) {
  return NextResponse.next();
}

/** Pages that read the signed-in account on the server, so they need Clerk's middleware even though
 *  they are public. Reserve a seat asks who is signed in and sends a visitor without an account to Get
 *  started (founder, 2026-11-25); Book a call fills in a signed-in client's name and email so they are
 *  not asked twice; the welcome page after paying opens the portal for the family that paid. With Clerk
 *  skipped, auth() threw on all three for every visitor: Reserve showed the error screen, and the other
 *  two treated every client as a stranger (found 2026-12-07). */
export const PAGES_WITH_ACCOUNT: readonly string[] = [ROUTES.reserve, "/reserve/welcome", "/call"];
// (/reserve/welcome and /call are not in SITE_PAGES; they are listed so the reason is written down.)

/** The marketing pages. Once launched they need nothing from Clerk on the server, so they skip its
 *  middleware: no handshake redirects for crawlers and link previews, and no auth headers. A page
 *  listed here must not read the account (middleware-skip.test.ts checks). Exported for that test. */
export const CLERK_SKIP_PATHS: readonly string[] = [
  ...SITE_PAGES,
  "/private-tutoring/start",
  "/photo", // opened by scanning a code: no account, so no sign-in handshake on the way
  "/robots.txt",
  "/sitemap.xml",
  "/llms.txt",
].filter((page) => !PAGES_WITH_ACCOUNT.includes(page));

const isMarketingPage = createRouteMatcher([...CLERK_SKIP_PATHS]);

/** First segments under which even an address the app does not have goes through Clerk: every folder of
 *  pages except the marketing pages above (src/lib/routes/known.ts). Exported for the tests. */
export const BACKSTOP = backstopFrom(CLERK_SKIP_PATHS);

/** The auth rules: maintenance gate, public routes, then Clerk protection. Exported for the tests. */
export const karmanAuth = async (auth: ClerkMiddlewareAuth, request: NextRequest) => {
  // ── Pre-launch maintenance gate ────────────────────────────
  if (!LAUNCHED && !isMaintenanceExempt(request)) {
    const { userId } = await auth();
    if (!userId) {
      // Show the coming-soon page in place of the requested URL,
      // preserving the URL bar (rewrite, not redirect) so direct
      // links don't bounce away.
      const url = request.nextUrl.clone();
      url.pathname = "/coming-soon";
      url.search = "";
      return NextResponse.rewrite(url);
    }
    // Signed in → fall through to the normal auth checks below.
  }

  // ── Normal auth flow ───────────────────────────────────────
  if (isPublicRoute(request)) {
    return NextResponse.next();
  }
  return (await openPageSignedOut(auth, request)) ?? (await guarded(auth));
};

const guarded = async (auth: ClerkMiddlewareAuth) => {
  await auth.protect();
  return NextResponse.next();
};

/** A page still open after its sign-in ended (signed out in another tab, or run out) asks for more by itself, and
 *  Clerk answers anything that is not a whole page with "not found": the open page turned into "This page does not
 *  exist". It is sent to sign in instead, and back to where it was after. Nothing is let through here; an address
 *  under /api keeps Clerk's own answer. */
async function openPageSignedOut(auth: ClerkMiddlewareAuth, request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const action = request.headers.has("next-action");
  const more = request.method === "GET" && request.headers.get("sec-fetch-dest") === "empty";
  if ((!action && !more) || /^\/(api|trpc)(\/|$)/.test(pathname)) return null;
  if ((await auth()).userId) return null;
  const to = `${ROUTES.signIn}?redirect_url=${encodeURIComponent(pathname + search)}`;
  return action
    ? new NextResponse(null, { status: 401, headers: { "x-action-redirect": `${to};push` } })
    : NextResponse.redirect(new URL(to, request.url), 307);
}

/** Real middleware — Clerk auth + maintenance gate. */
/** Only karmanprep.com may present a Clerk session in production (Clerk's production guide:
 *  authorizedParties guards against session cookies leaking from another subdomain). Local
 *  development keeps Clerk's default so localhost still signs in. */
const AUTHORIZED_PARTIES =
  process.env.NODE_ENV === "production" ? ["https://karmanprep.com"] : undefined;

const withClerk = clerkMiddleware(karmanAuth, {
  ...KARMAN_AUTH_ROUTES,
  authorizedParties: AUTHORIZED_PARTIES,
});

/** The page for an address the app does not have, with its 404. A page that calls notFound() is sent empty and drawn by
 *  its code, 3.4 seconds later on a slow phone. Told here that the address is unknown, [...missing] draws its words on
 *  the server; the address itself is the same one, so what is drawn for it is still only that page (phone speed,
 *  2027-01-02). */
function lostPage(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(LOST_HEADER, request.nextUrl.pathname);
  return NextResponse.rewrite(request.nextUrl, { status: 404, request: { headers } });
}

/** Clerk's word of who is signed in, carried back from its own address in a cookie and meant to be read once. Clerk
 *  never takes it away: it was read again on every page after, and the next person at a shared computer, signed in
 *  with the right password, was signed out again by what it said of the one before. So it goes once it was read. */
const READ_ONCE = ["__clerk_handshake", "__clerk_handshake_nonce"];

async function realMiddleware(request: NextRequest, event: NextFetchEvent) {
  const answer = await withClerk(request, event);
  for (const name of READ_ONCE)
    if (request.cookies.has(name)) {
      const gone = `${name}=; Path=/; Max-Age=0`;
      answer?.headers.append("set-cookie", gone);
      answer?.headers.append("set-cookie", `${gone}; Domain=${request.nextUrl.hostname}`);
    }
  return answer;
}

/** After launch: one address (www goes to karmanprep.com), the retired coming-soon page goes home,
 *  marketing pages skip Clerk, and so does an address the app surely does not have, so a signed-out
 *  visitor who mistypes one sees the not-found page, not sign-in ((site)/[...missing]). Everything else
 *  goes through Clerk; on any doubt about an address, so does it (src/lib/routes/known.ts). */
function launchedMiddleware(request: NextRequest, event: NextFetchEvent) {
  if (request.headers.get("host") === "www.karmanprep.com") {
    const url = new URL(
      request.nextUrl.pathname + request.nextUrl.search,
      "https://karmanprep.com"
    );
    return NextResponse.redirect(url, 308);
  }
  if (request.nextUrl.pathname === "/coming-soon") {
    return NextResponse.redirect(new URL("/", request.url), 307);
  }
  if (isMarketingPage(request)) return NextResponse.next();
  if (isUnknownAddress(request.nextUrl.pathname, BACKSTOP)) return lostPage(request);
  return realMiddleware(request, event);
}

// Pick at module load — bypass branch skips Clerk's per-request
// publishable-key check entirely. Cannot fire in production.
const innerMiddleware = DEV_AUTH_BYPASS_ACTIVE
  ? bypassMiddleware
  : LAUNCHED
    ? launchedMiddleware
    : realMiddleware;

/** The site-wide password lock runs first, on every request (src/lib/site-lock/lock.ts). It is off when
 *  the Worker has no SITE_PASSWORD secret. www still goes to karmanprep.com first, so the lock's cookie is
 *  set on the one address the site uses. */
export default async function middleware(request: NextRequest, event: NextFetchEvent) {
  // the Worker's shared cache lives under this path and may hold an answer key: never a page
  if (isSharedCachePath(request.nextUrl.pathname)) return new NextResponse(null, { status: 404 });
  if (request.headers.get("host") !== "www.karmanprep.com") {
    const locked = await siteLock(request, process.env.SITE_PASSWORD, () =>
      withinLimit("form", `site-lock:${clientIp(request.headers)}`)
    );
    if (locked) return locked;
  }
  return innerMiddleware(request, event);
}

export const config = {
  matcher: [
    // Skip Next.js internals and static assets
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4|bin)).*)",
    "/(api|trpc)(.*)",
  ],
};
