# Launch checklist

Set by the founder on 2026-10-19. The website is not complete until every item
here is done or marked "handled by" with the evidence. Design and copy rules are
in `docs/design-rules.md`; SEO requirements are there too.

Status key: `[ ]` to do, `[x]` done (with date and how it was checked).

## Security

Security review of 2026-12-10: every item below was checked against the code on `main` that day. Fixes
it needed are in PR #623 (Zoom webhook, uploads, rate limits, one open table), PR #624 (the
Content-Security-Policy trial) and PR #625 (dependencies); an item they finish is ticked once its PR
merges.

- [x] Admin routes protected (server-side role check on every `/admin` page and `/api/admin` route). 2026-12-10: every page under `src/app/admin` calls `adminPage()` (`src/lib/admin/portal/guard.ts`) on top of the layout's check; every `/api/admin` route reads the role from the database before anything else; every admin server action calls `requireAdmin()` directly or through its file's guard helper. Checked by reading each file; `src/app/admin/_portal/__tests__/admin-actions.test.ts` covers the portal actions.
- [x] Permissions enforced server-side, never only in the UI. 2026-12-10: the role comes from `users.role` on the server (`src/lib/auth/admin-guard.ts`, `src/lib/supabase/queries/admin.ts`); the admin's "view as" cookie is honoured only for a real admin and can only narrow what they see; every `"use server"` file outside admin checks its caller (tutor, student, parent, school admin) before acting, and tutor actions also check the booking is theirs. Checked by scanning every server action file.
- [x] Row Level Security enabled on every Supabase table, with policies reviewed. 2026-12-10: a scan of every migration finds RLS turned on for all 145 tables they create, and every `SECURITY DEFINER` function revoked from `anon`. One policy was still open: the 2023 schema lets anyone read the unused `public.questions` table, which has a `correct_answer` column. PR #623 adds a migration that closes it. (`concepts` is also readable by anyone; it holds only skill names.)
- [ ] Email addresses verified at sign-up (Clerk setting). Needs founder: in the Clerk dashboard (Configure, Email), check that "Verify at sign-up" is on. Code cannot see this setting.
- [x] Passwords hashed securely. Handled by Clerk: Karman never stores passwords. Confirm no custom password storage exists. 2026-12-10: no password is stored or hashed anywhere in the code. The only password is the pre-launch site lock (`SITE_PASSWORD`, a Worker secret, compared through an HMAC cookie).
- [x] Auth tokens kept out of localStorage (Clerk uses httpOnly cookies; confirm no code copies tokens). 2026-12-10: no code writes a token or session to localStorage or sessionStorage; the one `getToken` call only refreshes Clerk's own session.
- [x] API secrets server-side only. No secret in a `NEXT_PUBLIC_*` variable or client bundle. 2026-12-10: the `NEXT_PUBLIC_*` variables are the app URL, the Clerk, Stripe and Supabase public keys, the Sentry DSN, the launch switch and a few page addresses, all public by design; Next.js puts nothing else into the browser code, and `next.config.mjs` adds only the build id.
- [x] Environment files out of GitHub. 2026-10-19: only `.env.example` is tracked and it holds placeholders; `.env*.local` is ignored.
- [x] Sensitive data kept out of logs (no emails, tokens, payment data or student answers in `console.*` or Sentry breadcrumbs). 2026-12-10: Sentry has `sendDefaultPii: false`, strips query strings and masks emails in events and breadcrumbs (`src/lib/observability/sentry-scrub.ts`, tested), and session replay is off; a scan of every `console.*` call found none that prints an email, token, card or answer.
- [x] Parameterized SQL only (Supabase client and RPCs; no string-built SQL). 2026-12-10: all database access goes through supabase-js and RPCs. The ten filters built from text take only values the server made (ids read from the database, times) or search words with the filter characters removed; database functions that build SQL quote names with `format('%I')`.
- [x] Every form input validated with Zod on the server. 2026-12-10: every route that reads a body and every server action validates with Zod, itself or in the module it hands the input to (`src/lib/reserve/service.ts`, `src/lib/catalog-practice/session.ts`). The exceptions are by design: file uploads (checked by type, size and, after PR #623, their bytes), webhooks (signature first) and actions that take no input.
- [ ] Cross-site scripting blocked (no unsanitized `dangerouslySetInnerHTML`; a Content Security Policy header). 2026-12-10: every `dangerouslySetInnerHTML` was read: our own drawings and boot scripts, KaTeX output (untrusted commands off), JSON-LD with `<` escaped, escaped textbook text, and stored SVG figures that pass through the sanitizer first. The policy header is still report-only; PR #624 sends its reports to Sentry and allows lesson audio. Switch it to blocking after a week of live reports with none from Karman's own pages.
- [x] File uploads validated (type, size, scanning where relevant). 2026-12-10: every upload checks type and size; PR #623 adds a check of the file's own bytes and a type list for lesson videos. Only images, PDFs and lesson videos are taken, and chat photos are already checked by the moderation model, so no virus scan is needed.
- [x] Webhook signatures verified (Stripe, Clerk, Cal.com, Zoom, Slack, Fireflies). 2026-12-10: Stripe, Stripe Connect, Cal.com, Slack and the tutor Zoom webhook check signatures in constant time; Fireflies checks its secret token the same way; there is no Clerk webhook. The attendance Zoom webhook could be made to sign a forged event; PR #623 fixes it.
- [ ] Rate limiting on all requests, stricter on auth, forms and AI routes. PR #623 limits the public forms (10 a minute per visitor) and the AI-backed calls (60 a minute) with Cloudflare's rate limiter. Needs founder on deploy day: a Cloudflare dashboard rule (Security, WAF, Rate limiting rules) for every request, and a stricter one on `/auth/*`, since sign-in is Clerk's and runs before our code.
- [x] CORS tightened to Karman's own origins. 2026-12-10: no route sends an `Access-Control-Allow-*` header, so browsers let only karmanprep.com read the API; the R2 upload bucket's rules (`config/r2-cors.json`) allow only karmanprep.com, www.karmanprep.com and localhost:3000.
- [x] Production debugging disabled (no source maps served publicly, no debug flags, no dev auth bypass). 2026-12-10: browser source maps are deleted after the Sentry upload and the build fails if one is left (`scripts/build/patch-cf-worker.mjs`); the dev sign-in bypass (`DEV_IMPERSONATE_CLERK_ID`) and every `/dev` page check `NODE_ENV`, which Next.js fixes to "production" in a release build, so they cannot run on the live site even if the variable were set there.
- [ ] Vulnerable dependencies updated (`npm audit` clean or each exception justified). 2026-12-10: `main` had 29 advisories (2 critical, 7 high, including remote code execution in Next.js 16.3.8). PR #625 updates Next.js, OpenNext and Zod and leaves 12 moderate ones, each in a build or test tool and justified there. Before it merges, the calculator's build checks must be re-captured for the new Next.js (see that PR).
- [ ] Claude Code security review run (`/security-review`) and findings resolved. 2026-12-10: review done by hand across the whole list above; its findings are fixed in PRs #623, #624 and #625. Tick when they merge.

## Claims

- [ ] Question count gate: the release preflight queries the live question count and refuses to publish while it is below `QUESTION_BANK.claimedMinimum` (10,000). Founder decision 2026-10-20: the site claims 10,000+ original questions; 2,588 were live on 2026-10-19. The check exists as `npx tsx scripts/bank/check-question-claims.ts` (read only, exits 1 while a claim is above the live count); it is not yet wired into `cf:build:release`, because it needs the service key, which the build preflight deliberately never reads.
- [x] Every cohort date shown on the site is a real upcoming SAT date (each program's `satDate` in offer.ts, checked against College Board's list in `src/lib/sat-dates-static.ts` by `reserve.test.ts`), never a past one. Past dates are judged by the one clock in `src/lib/dates/test-day.ts`. 2026-12-10: `reserve.test.ts` passes; the three cohorts sit on the March 6, May 1 and June 5, 2027 SATs, all on College Board's list and all ahead, and a cohort leaves the site after its close day.
- [ ] Testimonials: every testimonial on the site is real, written by a Karman student or parent who gave written permission, and kept on file. The founder adds them himself (2026-10-30).

## Legal and accessibility

- [ ] Terms of Service, Privacy Policy and Cookie Policy pages live and linked from the footer. 2026-12-10: all three pages exist and the site footer links them (`src/components/site/SitePage.tsx`). The Cookie Policy was missing six cookies the code sets; the full list is in a draft pull request (`claude/cookie-policy-list`) with a test that fails when a new cookie is not listed. Needs founder: the lawyer's read of all three pages before this is ticked.
- [x] Cookie consent banner, only if any non-essential cookie is set; declining is one click. 2026-12-10, checked in code: every cookie the site sets is needed for sign-in, security or remembering the visitor's choice (listed on the Cookie Policy). The only optional tracking is Karman's own visit counting, kept in browser storage, and Sentry session replay, which is off; both wait for "Allow all" wherever the banner (`src/components/consent/ReplayConsentBanner.tsx`) is shown, and "Essentials only" is one click. Where the banner is shown is decided by the visitor's region (`src/lib/consent/server.ts`).
- [ ] Light and dark mode on every page, with AA contrast checked by calculation in both. Measured 2026-12-10 on the 15 public pages (see "Public page audit" at the end): 23 of the 60 page, mode and width checks pass. Most failures are dark words straight on the painting in light mode. Not done until those pass.

## Performance

- [x] All images compressed and served as WebP or AVIF at the right size. 2026-12-10: the website's photos are WebP in two sizes with `srcset`; the portal's painted Schedule scenes were JPEG and are WebP now (6.3 MB to 3.4 MB for the 40 pictures, at the 1280 px the card uses). Left as they are on purpose: `site/share-logo.jpg` (link previews need JPEG or PNG) and the plain backup photographs in `public/scenes` (only shown with `?photo=real`). Never loaded by any page: `public/images/study-desk-*.png` and `public/site/film/day.jpg`.
- [x] Lazy loading for below-the-fold images, video and heavy components. 2026-12-10, checked in code: website photos are `loading="lazy"` except the hero, films are `preload="none"`, Zoom tiles are lazy, and Stripe's script loads only when a payment opens (`loadStripe` in PayStage and SchedulePay).
- [x] Code split into route and component chunks. 2026-12-10: a production build (Turbopack) wrote 435 separate chunks; the largest is 251 KB before compression.
- [x] API responses cached where safe. 2026-12-10: every `GET` under `/api` answers one signed-in person (availability, chat, play state, schedule hours, the calendar feed by private link), so none may be kept at the edge. The answers that are the same for everyone (the day's challenge question, the 72-skill counts) are kept in the Worker's shared cache (`src/lib/cache/shared.ts`).
- [x] CDN. Handled by Cloudflare Workers: static assets are served from Cloudflare's edge. Confirm cache headers. 2026-12-10, in `public/_headers`: `/_next/static` keeps a year (file names change each build); `/site`, `/footage`, and now also `/scenes`, `/figures`, `/question-figures`, `/vocabulary` and `/images` keep a day and refresh in the background. Before, those five folders had no rule, so every visit asked for each file again. A test (`tests/unit/build/footage-cache.test.ts`) keeps the rules. Checked on the live site from the founder's Mac, 2026-12-10: `/site/share.jpg` answers `cache-control: public, max-age=86400, stale-while-revalidate=604800`; the five new folders get the same once this merges and is deployed.
- [x] JS and CSS minified (Next.js production build; confirm in the built output). 2026-12-10: read the built chunks in `.next/static/chunks`; names are shortened and whitespace removed in the JS and CSS (the few line breaks left sit inside shader text).
- [x] Database indexes on every column used for filtering, joining or sorting. 2026-12-10: compared every filter and sort in `src/` with the indexes in `supabase/migrations`. Three per-person lookups had none: subscriptions by `user_id`, daily challenge answers by `student_id`, diagnostic results by `user_id`. The migration `20261210120000_lookup_indexes.sql` adds them. Everything else that is read often (the question pool, quiz runs, exam sittings, bookings, sessions, plan grants) was already indexed; the remaining unindexed filters are on small tables or narrow a lookup that already uses an index.
- [x] Unnecessary React re-renders removed on the heavy screens (question bank, quiz, dashboards). Checked 2026-12-10 by counting draws in tests that run with `npm test`. Student portal: moving the pointer down the desktop menu, opening and closing it, and the account menu drew the page under the menu 7, 6 and 6 times; now 0 (`ShellPage.tsx` is memoised; `shellRenders.test.tsx`). Question bank review reader: typing a 24-letter note drew the whole quiz screen 25 times; now 0 (`reviewRenders.test.tsx`). Findings table (`/admin/questions/inspect`): 3 ticks in 300 rows drew 900 rows; now 3 (`inspectorRenders.test.tsx`). Import triage (`/admin/questions/review`): 2 ticks and 1 opening in 60 cards drew 180 cards; now 3, and the card no longer reorders the question's own choices while drawing (`reviewCardRenders.test.tsx`). The quiz screen itself, the pencil layer and the calculator were left alone (other work is changing them).
- [x] Input handlers debounced (search, filters, autosave). 2026-12-10, checked in code: the admin search boxes wait before changing the address (`SearchBox`, `CommandBar`); the tutor and school assign sheets and the source filter only filter a list already on the page; the moderation and inspector filters act on submit or on a pick, not on each key.
- [x] Large lists paginated (question bank, admin tables, chat history). 2026-12-10, checked in code: chat and direct messages load a page at a time with a `before` cursor; the admin question bank and money tables use `.range()`; the people list shows a capped number of rows from its search.
- [x] Unused dependencies removed. 2026-12-10: `@aws-sdk/s3-request-presigner`, `next-themes`, `react-useanimations` and `react-peeps` were imported nowhere; removed in `claude/unused-deps`, which also brings the lockfile back in step so `npm ci` works.
- [x] Non-critical scripts deferred (analytics, chat widgets, video). 2026-12-10: there is no outside analytics or chat widget; Karman's own visit counting sends in small batches after the page is up; films are `preload="none"`; Stripe loads only when a payment opens.
- [x] Skeleton loaders on every loading state (also design rule 29). Checked 2026-12-10, screen by screen in the code: the 49 admin pages had no loading frame and showed the page before, or nothing, while the server read them. Now `src/app/admin/loading.tsx` draws the portals' loading panel (`PageLoading`) under the admin's title and Find, one tall pane of glass on a rebuilt page and the rows alone inside a workshop page's pane. Onboarding drew nothing until every read was done; now the landscape draws at once and the welcome's own places stand empty until the intake arrives (`IntakeWaiting.tsx`). The questionnaire has its own frame (`questionnaire/loading.tsx`). Each has a unit test; not yet looked at in a browser (no browser on the build machine), so the founder or the next session should open each once on a phone and a desktop.
- [x] Load balancer. Handled by Cloudflare Workers: requests are spread across Cloudflare's network automatically, so no separate load balancer is needed. 2026-12-10: karmanprep.com is one Worker on Cloudflare's network (`wrangler.toml`); there is no origin server to balance.
- [x] API payloads compressed (gzip or brotli; Cloudflare does this by default, confirm). 2026-12-10, checked on the live site from the founder's Mac with `curl -H 'Accept-Encoding: br, gzip'`: pages the Worker draws (a 404 page) and static files (`/favicon.ico`) come back `content-encoding: br`. Pictures (JPEG, WebP) are sent as they are, which is right: they are already compressed.
- [x] Database connection pooling. Handled by Supabase (PostgREST over HTTP and the Supavisor pooler); confirm any direct Postgres connection uses the pooler URL. 2026-12-10: the app makes no direct Postgres connection; every read and write goes through the Supabase client over HTTP.
- [ ] Expensive computed results cached (score predictions, skill catalogs, dashboards). 2026-12-10: partly. The skill catalog counts and the day's challenge are kept in the Worker's shared cache. Score predictions and dashboards are worked out per person on each visit; caching them safely needs a per-person key and clearing on every new answer, which is not done yet.
- [x] N+1 database queries fixed. 2026-12-10: searched `src/` for database calls inside loops. None is on a page a student, parent or tutor opens: the loops left are the admin's four answer choices, a Stripe refund's few rows, and attendance updates that already run in parallel.
- [x] Server-side caching enabled for public pages. Checked 2026-12-10: the root layout no longer reads cookies or the visitor's region (the cookie card and the admin's "viewing as" notice are now asked for in the browser, `/api/consent` and `/api/view-as`; the portal layouts still draw the notice on the server), so a production build (`npm run cf:build`) marks /about, /cookies, /for-tutors, /guarantee, /privacy, /refunds, /research, /schools, /terms, /coming-soon, robots.txt and the sitemap as static (○), where before every page was drawn per visit (ƒ). The Worker now serves those pages from its own static assets (`open-next.config.ts`). In the built Worker run locally (`opennextjs-cloudflare preview`), each answered `x-nextjs-cache: HIT` in a median 15 to 29 ms; the site password still stood in front of them (401 without it, 200 with it); `/api/consent` answered a card for Germany and California and none for Texas. Home, the Program, pricing, the FAQ and private tutoring stay per visit on purpose: they change with the date. Building those once and refreshing them on a timer needs an R2 bucket and a queue in Cloudflare (see `open-next.config.ts`).
- [x] Lighthouse audit run on mobile for every public page, with results recorded here. 2026-12-10: all 15 public pages, in GitHub Actions; the numbers are under "Public page audit" at the end.

## Marketing site rebuild (2026-10-26, branch `claude/musing-kare-59cd6e`)

What the Next.js port of the approved mock covers. Site-wide items above stay open.

- Forms: the program application, strategy call and free test seat post to one server action (`src/app/(site)/lead-actions.ts`) that checks every field with Zod, drops a hidden bot-trap field, records the lead in `marketing_leads` (new `details` column) and emails `ADMIN_NOTIFICATION_EMAIL`. Tested in `lead-actions.test.ts` and clicked through on phone and desktop. No rate limit yet beyond the trap: add a Cloudflare rate-limit rule on `POST` to the three form pages.
- Images: six people photos as WebP in two sizes (800 and 1400 px), lazy below the fold. Films: `preload="none"` except the home film, which starts only while a film window is on screen and never blocks the first paint (its poster is preloaded).
- Light and dark on every marketing page, with a switch in the header and the phone menu, remembered per visitor. Dark is the default (founder, 2026-10-26), light is one tap away. AA contrast in both modes still needs the calculated check.
- Every link, redirect and form on the 11 pages clicked through in a browser at 1440 px and 375 px, light and dark; no sideways scroll at 375 px; one H1, a canonical tag, a title and a description per page; JSON-LD for the organisation, the program (Course), the FAQ and the free test (Event).
- Not done here: a Content Security Policy header, server-side caching (the root layout reads cookies, so every page renders per request), a Cookie Policy page, Lighthouse runs.

## Payments and public contact details (founder, 2026-11-14)

- [ ] Stripe live side: create the nine live prices (the lookup keys in `src/lib/integrations/stripe/prices.ts`: pro_monthly, pro_3_months, pro_12_months, cohort, cohort_deposit, cohort_installment, private_10, private_20, tutor_affiliate_monthly), add the live webhook at `/api/stripe/webhook` with the events the handler reads (customer.subscription.created, .updated, .deleted; checkout.session.completed, .async_payment_succeeded, .async_payment_failed, .expired; payment_intent.succeeded; invoice.paid, .payment_failed, .upcoming; charge.refunded; charge.dispute.created, .funds_withdrawn, .closed), put the live secret key and webhook secret in the Worker, and rebuild with the live `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (read at build time; the release preflight now requires it). Live had no products and no webhook on 2026-11-14.
- [x] Affirm was "Ineligible" on the live account while the code asked for it by name. Fixed 2026-11-14: one-payment checkouts name no methods, so Stripe offers the ones switched on in the Dashboard.
- [ ] Register every address that shows the payment page under Stripe's payment method domains, in live and in test mode (test mode keeps its own list).
- [ ] After launch: a PO box or virtual address to replace the home address as Stripe's public support address.
- [ ] After launch: a second phone number that rings the founder's phone, to replace his personal mobile as the public support number.
- [ ] A logo and an icon, then upload both to Stripe's branding (empty on 2026-11-14).
- [ ] Stripe phone verification by text message (founder only).

## Public page audit (2026-12-10, branch `claude/public-pages-audit`)

The 15 public pages in `SITE_PAGES` (`src/components/site/routes.ts`), measured on `main` as of 2026-12-10
plus the fixes listed below. To run it again: Actions, "Public audit", "Run workflow"
(`.github/workflows/public-audit.yml`). It also runs on a pull request that changes the workflow or its scripts.

How it was checked:

- A production build (`npm run build`, `npm start`) in GitHub Actions, with placeholder keys and the site lock
  off. It is not the Worker: there is no Cloudflare in front, Clerk cannot load (its host is a placeholder),
  and every visit is sent as from the US, so the consent banner does not show.
- Lighthouse 13.6.0, mobile (its default phone and slow 4G), three runs per page, middle run kept
  (`scripts/dev/public-lighthouse.mjs`).
- Contrast by the pixel method of `scripts/dev/home-journey-check.mjs`, on every visible line of text
  (`scripts/dev/public-contrast-check.mjs`): light and dark, at 390 px and 1440 px, scrolled screen by screen.
  Each line is photographed with its letters and without them, and its colour is compared with the lightest
  and darkest tenth of the pixels behind it. Glows count as background. A line passes at 4.5:1, or 3:1 at
  24 px and up (18.66 px bold). Lines under the header's fading wash, rotated ribbons and words the page has
  covered are left out. The backdrop stays put while the page scrolls, so a line's result depends on where it
  was when photographed; each line is kept at its worst.

Lighthouse, mobile:

| Page                              | Perf | A11y | Best pr. | SEO | LCP   | CLS   | TBT     |
| --------------------------------- | ---- | ---- | -------- | --- | ----- | ----- | ------- |
| /                                 | 94   | 96   | 96       | 100 | 1.8 s | 0.097 | 76 ms   |
| /program                          | 74   | 100  | 96       | 100 | 8.9 s | 0.002 | 41 ms   |
| /private-tutoring                 | 73   | 100  | 96       | 100 | 8.8 s | 0.045 | 135 ms  |
| /reserve (opens the sign-up page) | 65   | 100  | 96       | 63  | 1.8 s | 0.007 | 3254 ms |
| /schools                          | 99   | 100  | 96       | 100 | 1.7 s | 0.031 | 17 ms   |
| /for-tutors                       | 99   | 100  | 96       | 100 | 1.7 s | 0.041 | 17 ms   |
| /pricing                          | 99   | 100  | 96       | 100 | 1.7 s | 0.012 | 15 ms   |
| /guarantee                        | 99   | 100  | 96       | 100 | 1.7 s | 0.032 | 15 ms   |
| /faq                              | 98   | 100  | 96       | 100 | 1.7 s | 0.070 | 88 ms   |
| /about                            | 99   | 100  | 96       | 100 | 1.7 s | 0.029 | 19 ms   |
| /research                         | 98   | 100  | 96       | 100 | 1.8 s | 0.040 | 36 ms   |
| /terms                            | 99   | 100  | 96       | 100 | 1.7 s | 0.004 | 16 ms   |
| /privacy                          | 99   | 100  | 96       | 100 | 1.7 s | 0.004 | 17 ms   |
| /refunds                          | 99   | 100  | 96       | 100 | 1.7 s | 0.027 | 19 ms   |
| /cookies                          | 99   | 100  | 96       | 100 | 1.7 s | 0.038 | 13 ms   |

- Best practices is 96 everywhere because Clerk's placeholder host does not resolve in the build; on the
  Worker that error should not occur.
- Home a11y 96: the tutor photos on the turning arc (`.arc-dot`) overlap, so they are smaller tap targets than
  Lighthouse wants. Since 2026-12-25 phones show one large face at a time instead (`TutorMoon.tsx`).
- /program and /private-tutoring LCP 8.9 s: fixed 2026-12-23. The headline waited for the page's code; now it plays
  from the page's styles (`HeroLab`) and is readable about 4 s into a slow 4G load, filmed frame by frame. The same
  day: fonts for the portals no longer load on public pages (17 preloaded, 560 KB, now 3), the landscape's photograph
  comes with the page, no black screen before it, and lighter school logos. Pricing went from 1,480 to 860 KB. In
  Europe Lighthouse still says about 8 s: it times the cookie card, which opens last.
- /reserve sends a signed-out visitor to `/auth/sign-up`, which robots.txt keeps out of search (SEO 63) and
  which waits on Clerk (TBT).
- Home performance moved between 60 and 95 across runs on the same build; the middle run is shown.

Worst contrast per page (ratio, and what it needs):

| Page               | Light 390       | Light 1440      | Dark 390        | Dark 1440       |
| ------------------ | --------------- | --------------- | --------------- | --------------- |
| /                  | fail 1.03 (4.5) | fail 1.52 (4.5) | pass 4.67       | fail 2.8 (4.5)  |
| /program           | fail 2.09 (4.5) | fail 2.03 (4.5) | fail 2.67 (4.5) | fail 2.04 (4.5) |
| /private-tutoring  | fail 2.02 (4.5) | fail 4.08 (4.5) | fail 3.14 (4.5) | fail 4.13 (4.5) |
| /reserve (sign-up) | pass 7.54       | pass 6.1        | pass 15.99      | pass 8.61       |
| /schools           | fail 1.51 (4.5) | fail 1.55 (4.5) | fail 4.25 (4.5) | fail 1.3 (4.5)  |
| /for-tutors        | fail 3.27 (4.5) | fail 1.71 (4.5) | fail 2.57 (4.5) | pass 4.56       |
| /pricing           | fail 1.38 (4.5) | pass 4.89       | fail 4.06 (4.5) | fail 3.4 (4.5)  |
| /guarantee         | fail 2.14 (4.5) | fail 2.47 (4.5) | fail 3.83 (4.5) | pass 7.97       |
| /faq               | fail 1.73 (4.5) | fail 2 (4.5)    | fail 3.33 (4.5) | pass 4.67       |
| /about             | fail 3.9 (4.5)  | fail 3.46 (4.5) | fail 1.9 (3)    | fail 1.9 (3)    |
| /research          | fail 2.16 (4.5) | fail 2.7 (4.5)  | pass 4.57       | fail 2.83 (3)   |
| /terms             | pass 7.13       | pass 7.13       | pass 5.21       | pass 5          |
| /privacy           | pass 7.13       | pass 7.13       | pass 5.21       | pass 4.74       |
| /refunds           | pass 7.13       | pass 7.13       | fail 4.3 (4.5)  | fail 2.83 (4.5) |
| /cookies           | pass 7.13       | pass 7.13       | pass 4.51       | fail 3.32 (4.5) |

113 lines fall under AA, down from 202 on the first run. Most of what is left is one problem: words written
straight on the painting, with no card under them, where the painting is dark (light mode, dark ink) or warm
and mid-toned (dark mode, cream). Headings, ledes, `a.more` links, `pg-moves`, `pg-small`, `dl` on
/guarantee, `pv-points` on /private-tutoring, the `lg-intro` on /refunds and /cookies. The section mists
(`.pg-hero .mist`, `.pg-sect > .mist`) are too light to carry them; the founder chose the lighter veil on
2026-11-13, so strengthening them is his call. The rest:

- Moving pictures, measured mid-motion: the score pills on the home receipts (`.gain`), the Private 20 card's
  moving sheen (the still card reads 5:1; the sheen
  dips its words to about 3:1 as it passes).
- The Messages phone mock on home uses Apple's own colours (white on Apple blue reads about 3:1).
- Not a real failure: the struck-through headings on /about read 1.9 because the strike line itself sits in
  the measured band.

Fixed on this branch:

- `aria-label` on four elements with no role (footer logo mark, the school and tutor code letters, the typing
  dots): given `role="img"`. Accessibility went from 92 to 96 before, to 100 on every page but home (96).
- The chat's question bubbles: `#3cadfb` (dark mode `#2b97ff`) to `#1570e6`; white on it reads 4.67:1.
  The "Read" mark: opacity 0.72 to 0.8, and cream at night (dark ink read 1.3:1 on the night sky).
- Private price line (`.pl-price span`): opacity 0.82 to 0.95.
- Pricing: the glass under the plan cards from 30% to 40% white, and the small labels (`.pz-when > span`,
  `.pz-price small`, `.pz-when small`) to opacity 0.9. The plan lists went from 3.9 to 4.4:1 to above 4.5:1.
- `home-journey-check.mjs` now reads colours written as `color(srgb …)`, which it used to read as near black.
