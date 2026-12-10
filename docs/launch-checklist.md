# Launch checklist

Set by the founder on 2026-10-19. The website is not complete until every item
here is done or marked "handled by" with the evidence. Design and copy rules are
in `docs/design-rules.md`; SEO requirements are there too.

Status key: `[ ]` to do, `[x]` done (with date and how it was checked).

## Security

- [ ] Admin routes protected (server-side role check on every `/admin` page and `/api/admin` route).
- [ ] Permissions enforced server-side, never only in the UI.
- [ ] Row Level Security enabled on every Supabase table, with policies reviewed.
- [ ] Email addresses verified at sign-up (Clerk setting).
- [ ] Passwords hashed securely. Handled by Clerk: Karman never stores passwords. Confirm no custom password storage exists.
- [ ] Auth tokens kept out of localStorage (Clerk uses httpOnly cookies; confirm no code copies tokens).
- [ ] API secrets server-side only. No secret in a `NEXT_PUBLIC_*` variable or client bundle.
- [x] Environment files out of GitHub. 2026-10-19: only `.env.example` is tracked and it holds placeholders; `.env*.local` is ignored.
- [ ] Sensitive data kept out of logs (no emails, tokens, payment data or student answers in `console.*` or Sentry breadcrumbs).
- [ ] Parameterized SQL only (Supabase client and RPCs; no string-built SQL).
- [ ] Every form input validated with Zod on the server.
- [ ] Cross-site scripting blocked (no unsanitized `dangerouslySetInnerHTML`; a Content Security Policy header).
- [ ] File uploads validated (type, size, scanning where relevant).
- [ ] Webhook signatures verified (Stripe, Clerk, Cal.com, Zoom, Slack, Fireflies).
- [ ] Rate limiting on all requests, stricter on auth, forms and AI routes.
- [ ] CORS tightened to Karman's own origins.
- [ ] Production debugging disabled (no source maps served publicly, no debug flags, no dev auth bypass).
- [ ] Vulnerable dependencies updated (`npm audit` clean or each exception justified).
- [ ] Claude Code security review run (`/security-review`) and findings resolved.

## Claims

- [ ] Question count gate: the release preflight queries the live question count and refuses to publish while it is below `QUESTION_BANK.claimedMinimum` (10,000). Founder decision 2026-10-20: the site claims 10,000+ original questions; 2,588 were live on 2026-10-19. The check exists as `npx tsx scripts/bank/check-question-claims.ts` (read only, exits 1 while a claim is above the live count); it is not yet wired into `cf:build:release`, because it needs the service key, which the build preflight deliberately never reads.
- [ ] Every cohort date shown on the site is a real upcoming SAT date (each program's `satDate` in offer.ts, checked against College Board's list in `src/lib/sat-dates-static.ts` by `reserve.test.ts`), never a past one. Past dates are judged by the one clock in `src/lib/dates/test-day.ts`.
- [ ] Testimonials: every testimonial on the site is real, written by a Karman student or parent who gave written permission, and kept on file. The founder adds them himself (2026-10-30).

## Legal and accessibility

- [ ] Terms of Service, Privacy Policy and Cookie Policy pages live and linked from the footer. 2026-12-10: all three pages exist and the site footer links them (`src/components/site/SitePage.tsx`). The Cookie Policy was missing six cookies the code sets; the full list is in a draft pull request (`claude/cookie-policy-list`) with a test that fails when a new cookie is not listed. Needs founder: the lawyer's read of all three pages before this is ticked.
- [x] Cookie consent banner, only if any non-essential cookie is set; declining is one click. 2026-12-10, checked in code: every cookie the site sets is needed for sign-in, security or remembering the visitor's choice (listed on the Cookie Policy). The only optional tracking is Karman's own visit counting, kept in browser storage, and Sentry session replay, which is off; both wait for "Allow all" wherever the banner (`src/components/consent/ReplayConsentBanner.tsx`) is shown, and "Essentials only" is one click. Where the banner is shown is decided by the visitor's region (`src/lib/consent/server.ts`).
- [ ] Light and dark mode on every page, with AA contrast checked by calculation in both. 2026-12-10: not measured. The run needs a production build in a browser, and the shared build machine ran out of memory and disk that night. Next step: run `node scripts/dev/home-journey-check.mjs` for the home page, and the same pixel method on the other 14 public pages, against `npm run build && npm start`.

## Performance

- [x] All images compressed and served as WebP or AVIF at the right size. 2026-12-10: the website's photos are WebP in two sizes with `srcset`; the portal's painted Schedule scenes were JPEG and are WebP now (6.3 MB to 3.4 MB for the 40 pictures, at the 1280 px the card uses). Left as they are on purpose: `site/share.jpg` (link previews need JPEG or PNG) and the plain backup photographs in `public/scenes` (only shown with `?photo=real`). Never loaded by any page: `public/images/study-desk-*.png` and `public/site/film/day.jpg`.
- [x] Lazy loading for below-the-fold images, video and heavy components. 2026-12-10, checked in code: website photos are `loading="lazy"` except the hero, films are `preload="none"`, Zoom tiles are lazy, and Stripe's script loads only when a payment opens (`loadStripe` in PayStage and SchedulePay).
- [x] Code split into route and component chunks. 2026-12-10: a production build (Turbopack) wrote 435 separate chunks; the largest is 251 KB before compression.
- [x] API responses cached where safe. 2026-12-10: every `GET` under `/api` answers one signed-in person (availability, chat, play state, schedule hours, the calendar feed by private link), so none may be kept at the edge. The answers that are the same for everyone (the day's challenge question, the 72-skill counts) are kept in the Worker's shared cache (`src/lib/cache/shared.ts`).
- [x] CDN. Handled by Cloudflare Workers: static assets are served from Cloudflare's edge. Confirm cache headers. 2026-12-10, in `public/_headers`: `/_next/static` keeps a year (file names change each build); `/site`, `/footage`, and now also `/scenes`, `/figures`, `/question-figures`, `/vocabulary` and `/images` keep a day and refresh in the background. Before, those five folders had no rule, so every visit asked for each file again. A test (`tests/unit/build/footage-cache.test.ts`) keeps the rules. Checked on the live site from the founder's Mac, 2026-12-10: `/site/share.jpg` answers `cache-control: public, max-age=86400, stale-while-revalidate=604800`; the five new folders get the same once this merges and is deployed.
- [x] JS and CSS minified (Next.js production build; confirm in the built output). 2026-12-10: read the built chunks in `.next/static/chunks`; names are shortened and whitespace removed in the JS and CSS (the few line breaks left sit inside shader text).
- [ ] Database indexes on every column used for filtering, joining or sorting. 2026-12-10: compared every filter and sort in `src/` with the indexes in `supabase/migrations`. Three per-person lookups had none: subscriptions by `user_id`, daily challenge answers by `student_id`, diagnostic results by `user_id`. The migration `20261210120000_lookup_indexes.sql` adds them, in its own pull request (`claude/lookup-indexes`). Needs founder: merging it applies it to the production database. Everything else that is read often (the question pool, quiz runs, exam sittings, bookings, sessions, plan grants) was already indexed; the remaining unindexed filters are on small tables or narrow a lookup that already uses an index.
- [ ] Unnecessary React re-renders removed on the heavy screens (question bank, quiz, dashboards). 2026-12-10: left to the lag and ease-of-use audit running the same night on its own branch, so two branches do not edit the quiz at once.
- [x] Input handlers debounced (search, filters, autosave). 2026-12-10, checked in code: the admin search boxes wait before changing the address (`SearchBox`, `CommandBar`); the tutor and school assign sheets and the source filter only filter a list already on the page; the moderation and inspector filters act on submit or on a pick, not on each key.
- [x] Large lists paginated (question bank, admin tables, chat history). 2026-12-10, checked in code: chat and direct messages load a page at a time with a `before` cursor; the admin question bank and money tables use `.range()`; the people list shows a capped number of rows from its search.
- [x] Unused dependencies removed. 2026-12-10: `@aws-sdk/s3-request-presigner`, `next-themes`, `react-useanimations` and `react-peeps` were imported nowhere; removed in `claude/unused-deps`, which also brings the lockfile back in step so `npm ci` works.
- [x] Non-critical scripts deferred (analytics, chat widgets, video). 2026-12-10: there is no outside analytics or chat widget; Karman's own visit counting sends in small batches after the page is up; films are `preload="none"`; Stripe loads only when a payment opens.
- [ ] Skeleton loaders on every loading state (also design rule 29). 2026-12-10: the parent and tutor portals had no loading frame and now show the student portal's own (both are drawn in its shell). The student portal, the learn pages and the school portal already had theirs. Still to check, screen by screen: the admin pages and onboarding.
- [x] Load balancer. Handled by Cloudflare Workers: requests are spread across Cloudflare's network automatically, so no separate load balancer is needed. 2026-12-10: karmanprep.com is one Worker on Cloudflare's network (`wrangler.toml`); there is no origin server to balance.
- [x] API payloads compressed (gzip or brotli; Cloudflare does this by default, confirm). 2026-12-10, checked on the live site from the founder's Mac with `curl -H 'Accept-Encoding: br, gzip'`: pages the Worker draws (a 404 page) and static files (`/favicon.ico`) come back `content-encoding: br`. Pictures (JPEG, WebP) are sent as they are, which is right: they are already compressed.
- [x] Database connection pooling. Handled by Supabase (PostgREST over HTTP and the Supavisor pooler); confirm any direct Postgres connection uses the pooler URL. 2026-12-10: the app makes no direct Postgres connection; every read and write goes through the Supabase client over HTTP.
- [ ] Expensive computed results cached (score predictions, skill catalogs, dashboards). 2026-12-10: partly. The skill catalog counts and the day's challenge are kept in the Worker's shared cache. Score predictions and dashboards are worked out per person on each visit; caching them safely needs a per-person key and clearing on every new answer, which is not done yet.
- [x] N+1 database queries fixed. 2026-12-10: searched `src/` for database calls inside loops. None is on a page a student, parent or tutor opens: the loops left are the admin's four answer choices, a Stripe refund's few rows, and attendance updates that already run in parallel.
- [ ] Server-side caching enabled for public pages. 2026-12-10: not yet. The root layout reads cookies (the admin's "view as" banner) and the visitor's region (the cookie banner), so every public page is drawn fresh on each visit. Making them cacheable means moving those two reads out of the root layout into the parts that need them: a careful change of its own, to test with a production build.
- [ ] Lighthouse audit run on mobile for every public page, with results recorded here. 2026-12-10: not run. A local production build was killed twice for lack of memory on the shared machine, and its disk filled up. Run it on a computer with room: `npm run build && npm start`, then Lighthouse (mobile) on the 15 public pages in `SITE_PAGES` (`src/components/site/routes.ts`).

## Marketing site rebuild (2026-10-26, branch `claude/musing-kare-59cd6e`)

What the Next.js port of the approved mock covers. Site-wide items above stay open.

- Forms: the program application, strategy call and free test seat post to one server action (`src/app/(site)/lead-actions.ts`) that checks every field with Zod, drops a hidden bot-trap field, records the lead in `marketing_leads` (new `details` column) and emails `ADMIN_NOTIFICATION_EMAIL`. Tested in `lead-actions.test.ts` and clicked through on phone and desktop. No rate limit yet beyond the trap: add a Cloudflare rate-limit rule on `POST` to the three form pages.
- Images: six people photos as WebP in two sizes (800 and 1400 px), lazy below the fold. Films: `preload="none"` except the home film, which starts only while a film window is on screen and never blocks the first paint (its poster is preloaded).
- Light and dark on every marketing page, with a switch in the header and the phone menu, remembered per visitor. Dark is the default (founder, 2026-10-26), light is one tap away. AA contrast in both modes still needs the calculated check.
- Every link, redirect and form on the 11 pages clicked through in a browser at 1440 px and 375 px, light and dark; no sideways scroll at 375 px; one H1, a canonical tag, a title and a description per page; JSON-LD for the organisation, the program (Course), the FAQ and the free test (Event).
- Not done here: a Content Security Policy header, server-side caching (the root layout reads cookies, so every page renders per request), a Cookie Policy page, Lighthouse runs.

## Payments and public contact details (founder, 2026-11-14)

- [ ] Stripe live side: create the ten live prices (the lookup keys in `src/lib/integrations/stripe/prices.ts`: practice_monthly, practice_3_months, pro_monthly, pro_3_months, cohort, cohort_deposit, cohort_installment, private_10, private_20, tutor_affiliate_monthly), add the live webhook at `/api/stripe/webhook` with the events the handler reads (customer.subscription.created, .updated, .deleted; checkout.session.completed, .async_payment_succeeded, .async_payment_failed, .expired; payment_intent.succeeded; invoice.paid, .payment_failed, .upcoming; charge.refunded), put the live secret key and webhook secret in the Worker, and rebuild with the live `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (read at build time; the release preflight now requires it). Live had no products and no webhook on 2026-11-14.
- [x] Affirm was "Ineligible" on the live account while the code asked for it by name. Fixed 2026-11-14: one-payment checkouts name no methods, so Stripe offers the ones switched on in the Dashboard.
- [ ] Register every address that shows the payment page under Stripe's payment method domains, in live and in test mode (test mode keeps its own list).
- [ ] After launch: a PO box or virtual address to replace the home address as Stripe's public support address.
- [ ] After launch: a second phone number that rings the founder's phone, to replace his personal mobile as the public support number.
- [ ] A logo and an icon, then upload both to Stripe's branding (empty on 2026-11-14).
- [ ] Stripe phone verification by text message (founder only).
