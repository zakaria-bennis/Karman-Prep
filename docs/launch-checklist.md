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
- [ ] Row Level Security enabled on every Supabase table, with policies reviewed. 2026-12-10: a scan of every migration finds RLS turned on for all 145 tables they create, and every `SECURITY DEFINER` function revoked from `anon`. One policy was still open: the 2023 schema lets anyone read the unused `public.questions` table, which has a `correct_answer` column. PR #623 adds a migration that closes it; tick when it merges. (`concepts` is also readable by anyone; it holds only skill names.)
- [ ] Email addresses verified at sign-up (Clerk setting). Needs founder: in the Clerk dashboard (Configure, Email), check that "Verify at sign-up" is on. Code cannot see this setting.
- [x] Passwords hashed securely. Handled by Clerk: Karman never stores passwords. Confirm no custom password storage exists. 2026-12-10: no password is stored or hashed anywhere in the code. The only password is the pre-launch site lock (`SITE_PASSWORD`, a Worker secret, compared through an HMAC cookie).
- [x] Auth tokens kept out of localStorage (Clerk uses httpOnly cookies; confirm no code copies tokens). 2026-12-10: no code writes a token or session to localStorage or sessionStorage; the one `getToken` call only refreshes Clerk's own session.
- [x] API secrets server-side only. No secret in a `NEXT_PUBLIC_*` variable or client bundle. 2026-12-10: the `NEXT_PUBLIC_*` variables are the app URL, the Clerk, Stripe and Supabase public keys, the Sentry DSN, the launch switch and a few page addresses, all public by design; Next.js puts nothing else into the browser code, and `next.config.mjs` adds only the build id.
- [x] Environment files out of GitHub. 2026-10-19: only `.env.example` is tracked and it holds placeholders; `.env*.local` is ignored.
- [x] Sensitive data kept out of logs (no emails, tokens, payment data or student answers in `console.*` or Sentry breadcrumbs). 2026-12-10: Sentry has `sendDefaultPii: false`, strips query strings and masks emails in events and breadcrumbs (`src/lib/observability/sentry-scrub.ts`, tested), and session replay is off; a scan of every `console.*` call found none that prints an email, token, card or answer.
- [x] Parameterized SQL only (Supabase client and RPCs; no string-built SQL). 2026-12-10: all database access goes through supabase-js and RPCs. The ten filters built from text take only values the server made (ids read from the database, times) or search words with the filter characters removed; database functions that build SQL quote names with `format('%I')`.
- [x] Every form input validated with Zod on the server. 2026-12-10: every route that reads a body and every server action validates with Zod, itself or in the module it hands the input to (`src/lib/reserve/service.ts`, `src/lib/catalog-practice/session.ts`). The exceptions are by design: file uploads (checked by type, size and, after PR #623, their bytes), webhooks (signature first) and actions that take no input.
- [ ] Cross-site scripting blocked (no unsanitized `dangerouslySetInnerHTML`; a Content Security Policy header). 2026-12-10: every `dangerouslySetInnerHTML` was read: our own drawings and boot scripts, KaTeX output (untrusted commands off), JSON-LD with `<` escaped, escaped textbook text, and stored SVG figures that pass through the sanitizer first. The policy header is still report-only; PR #624 sends its reports to Sentry and allows lesson audio. Switch it to blocking after a week of live reports with none from Karman's own pages.
- [ ] File uploads validated (type, size, scanning where relevant). 2026-12-10: every upload checks type and size; PR #623 adds a check of the file's own bytes and a type list for lesson videos. Only images, PDFs and lesson videos are taken, and chat photos are already checked by the moderation model, so no virus scan is needed. Tick when PR #623 merges.
- [ ] Webhook signatures verified (Stripe, Clerk, Cal.com, Zoom, Slack, Fireflies). 2026-12-10: Stripe, Stripe Connect, Cal.com, Slack and the tutor Zoom webhook check signatures in constant time; Fireflies checks its secret token the same way; there is no Clerk webhook. The attendance Zoom webhook could be made to sign a forged event; PR #623 fixes it. Tick when it merges.
- [ ] Rate limiting on all requests, stricter on auth, forms and AI routes. PR #623 limits the public forms (5 a minute per visitor) and the AI-backed calls (20 a minute) with Cloudflare's rate limiter. Needs founder on deploy day: a Cloudflare dashboard rule (Security, WAF, Rate limiting rules) for every request, and a stricter one on `/auth/*`, since sign-in is Clerk's and runs before our code.
- [x] CORS tightened to Karman's own origins. 2026-12-10: no route sends an `Access-Control-Allow-*` header, so browsers let only karmanprep.com read the API; the R2 upload bucket's rules (`config/r2-cors.json`) allow only karmanprep.com, www.karmanprep.com and localhost:3000.
- [x] Production debugging disabled (no source maps served publicly, no debug flags, no dev auth bypass). 2026-12-10: browser source maps are deleted after the Sentry upload and the build fails if one is left (`scripts/build/patch-cf-worker.mjs`); the dev sign-in bypass (`DEV_IMPERSONATE_CLERK_ID`) and every `/dev` page check `NODE_ENV`, which Next.js fixes to "production" in a release build, so they cannot run on the live site even if the variable were set there.
- [ ] Vulnerable dependencies updated (`npm audit` clean or each exception justified). 2026-12-10: `main` had 29 advisories (2 critical, 7 high, including remote code execution in Next.js 16.3.8). PR #625 updates Next.js, OpenNext and Zod and leaves 12 moderate ones, each in a build or test tool and justified there. Before it merges, the calculator's build checks must be re-captured for the new Next.js (see that PR).
- [ ] Claude Code security review run (`/security-review`) and findings resolved. 2026-12-10: review done by hand across the whole list above; its findings are fixed in PRs #623, #624 and #625. Tick when they merge.

## Claims

- [ ] Question count gate: the release preflight queries the live question count and refuses to publish while it is below `QUESTION_BANK.claimedMinimum` (10,000). Founder decision 2026-10-20: the site claims 10,000+ original questions; 2,588 were live on 2026-10-19. The check exists as `npx tsx scripts/bank/check-question-claims.ts` (read only, exits 1 while a claim is above the live count); it is not yet wired into `cf:build:release`, because it needs the service key, which the build preflight deliberately never reads.
- [x] Every cohort date shown on the site is a real upcoming SAT date (each program's `satDate` in offer.ts, checked against College Board's list in `src/lib/sat-dates-static.ts` by `reserve.test.ts`), never a past one. Past dates are judged by the one clock in `src/lib/dates/test-day.ts`. 2026-12-10: `reserve.test.ts` passes; the three cohorts sit on the March 6, May 1 and June 5, 2027 SATs, all on College Board's list and all ahead, and a cohort leaves the site after its close day.
- [ ] Testimonials: every testimonial on the site is real, written by a Karman student or parent who gave written permission, and kept on file. The founder adds them himself (2026-10-30).

## Legal and accessibility

- [ ] Terms of Service, Privacy Policy and Cookie Policy pages live and linked from the footer.
- [ ] Cookie consent banner, only if any non-essential cookie is set; declining is one click.
- [ ] Light and dark mode on every page, with AA contrast checked by calculation in both.

## Performance

- [ ] All images compressed and served as WebP or AVIF at the right size.
- [ ] Lazy loading for below-the-fold images, video and heavy components.
- [ ] Code split into route and component chunks.
- [ ] API responses cached where safe.
- [ ] CDN. Handled by Cloudflare Workers: static assets are served from Cloudflare's edge. Confirm cache headers.
- [ ] JS and CSS minified (Next.js production build; confirm in the built output).
- [ ] Database indexes on every column used for filtering, joining or sorting.
- [ ] Unnecessary React re-renders removed on the heavy screens (question bank, quiz, dashboards).
- [ ] Input handlers debounced (search, filters, autosave).
- [ ] Large lists paginated (question bank, admin tables, chat history).
- [ ] Unused dependencies removed.
- [ ] Non-critical scripts deferred (analytics, chat widgets, video).
- [ ] Skeleton loaders on every loading state (also design rule 29).
- [ ] Load balancer. Handled by Cloudflare Workers: requests are spread across Cloudflare's network automatically, so no separate load balancer is needed.
- [ ] API payloads compressed (gzip or brotli; Cloudflare does this by default, confirm).
- [ ] Database connection pooling. Handled by Supabase (PostgREST over HTTP and the Supavisor pooler); confirm any direct Postgres connection uses the pooler URL.
- [ ] Expensive computed results cached (score predictions, skill catalogs, dashboards).
- [ ] N+1 database queries fixed.
- [ ] Server-side caching enabled for public pages.
- [ ] Lighthouse audit run on mobile for every public page, with results recorded here.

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
