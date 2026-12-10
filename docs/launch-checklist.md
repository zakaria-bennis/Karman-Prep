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

- [ ] Terms of Service, Privacy Policy and Cookie Policy pages live and linked from the footer.
- [ ] Cookie consent banner, only if any non-essential cookie is set; declining is one click.
- [ ] Light and dark mode on every page, with AA contrast checked by calculation in both. Measured 2026-12-10 on the 15 public pages (see "Public page audit" at the end): 23 of the 60 page, mode and width checks pass. Most failures are dark words straight on the painting in light mode. Not done until those pass.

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
- [x] Lighthouse audit run on mobile for every public page, with results recorded here. 2026-12-10: all 15 public pages, in GitHub Actions; the numbers are under "Public page audit" at the end.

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
  Lighthouse wants.
- /program and /private-tutoring LCP 8.9 s: the headline waits in the fog until the page has loaded and its
  reveal has played (`HeroLab`). The painted reveal is a design choice, so it is left as it is.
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

- Moving pictures, measured mid-motion: the score pills on the home receipts (`.gain`), the TurnDeck "Your
  plan" tab, the school code letters, the Private 20 card's moving sheen (the still card reads 5:1; the sheen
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
