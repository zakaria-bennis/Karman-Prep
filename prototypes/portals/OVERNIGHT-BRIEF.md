# Overnight portal builds: the shared brief (2026-11-29 night)

> **2026-12-09:** the live landscape described here (`src/lib/flight/`, `SiteFlight`, `PortalFlight`) is
> replaced by the filmed descent (`src/components/footage/`, PR 469) and deleted. Take no direction from it.

Four sessions each rebuild one portal from scratch tonight: school, parent, tutor, admin. This page is the
part of the brief they share. An orchestrator session judges each branch and merges it into
`claude/overnight-1129`. The founder is asleep. Do not ask him anything: decide, build, and list your calls.

## Read first, in this order

1. `CLAUDE.md`, then `PRODUCT.md`, then `prototypes/HANDOVER-portal-2026-11-14.md`.
2. The whole student portal in `src/app/dashboard/student/_portal/`. This is the design he approved screen
   by screen: its Shell, rail and phone bar, glass panels, type scale, spacing, motion, sounds (`sound.ts`),
   charts, empty states, sheets and dialogs. Also the live landscape behind it (`src/lib/flight/`,
   `src/components/portal/PortalFlight.tsx`) and the home page for the voice.
3. `prototypes/PORTAL-WALK-2026-11-29.md`.
4. The research on what parents, tutors, teachers, school staff and admins struggle with:
   `/Users/zakariabennis/.claude/projects/-Users-zakariabennis-Karman-Prep/memory/reference_portal_pain_points.md`
   (follow its pointers). In the same folder, these founder notes: `feedback_titles_and_figures.md`,
   `feedback_figures_on_glass.md`, `feedback_no_3d_card_edges.md`, `feedback_accent_60_30_10_nov25.md`,
   `feedback_no_rocket_logo_no_villages_nov25.md`, `feedback_phone_first_nov11.md`,
   `feedback_never_say_do_the_work.md`, `reference_good_ux_series.md`.
5. Load the `impeccable` skill before any design work, and the `apple-design` skill for motion and layout.

## The founder's words for tonight

"Make the whole school portal completely from scratch, using the design that I've guided you through. If
you look at the design of the student portal and the design of the homepage, you should be able to
understand exactly, take the design cues, and basically transform that to make the perfect school portal,
parent portal, tutor portal, and admin portal. Make it feature-rich. Integrate it properly so everything
works. Make it easy to use for teachers and tutors. Make the admin portal feature-rich, easy to use, and
pleasant to the eye. UI is my main priority, as well as functionality and consistency in use, so not having
bugs. The point is to have fully working portals by the morning."

He prioritizes: "Animation. Liveliness. Pictures being vibrant. Not being overly verbose in the text. Making
options very clear, very concise, and very easy to use."

And: "Genuinely what would be the best ideas in terms of features. What people actually care about. What
can make Karman Prep stand out. I'm not looking to be second place."

He normally wants mockups before anything is built. Tonight he waived that: plan, design and build. He
gives direction in the morning.

## Design rules that are not negotiable

- The same world as the student portal: the live lit landscape behind, dark by default with a light mode,
  the same glass, fonts and accent. The accent follows a 60/30/10 split. Gold stays; never orange.
- Never restyle an old component and call it new. Build new screens on the student portal's own primitives,
  and delete the old portal's screens, routes, tests and docs that you replace, in the same change.
- No colored stripe, outline or glow on any card edge. Flat tinted glass only.
- No rocket logo; the word "Karman" only. No AI-generated images; draw in code or use the existing art.
- Headings of one or two words. No needless subtitles, no eyebrow text, no middle dots between facts, no
  long dashes. American spelling. Never "do the work".
- Charts readable at a glance, on glass, no plaques. Smooth bars, never segmented. Cards never jump.
- Every screen works on phone (Safari on iPhone is the main device), tablet and desktop, with no sideways
  scroll, and respects reduced motion. Motion and small sounds like the student portal's, with purpose.
- Options clear and few. One obvious next action per screen. Forms follow `docs/forms/form-rules.md`.
- Real data only. No made-up people or numbers in a shipped screen. A screen with no data shows a designed
  empty state that says what will appear there.
- Prices and numbers come from `src/lib/marketing/offer.ts`. Files under about 700 lines.
- Server actions validate with Zod and check the caller's role and ownership on the server: a parent sees
  only their own students, a tutor only their own, a teacher only their school's classes, admin pages only
  admins. Write a test for each refusal.

## How to work

1. **Plan.** Write `prototypes/portals/<portal>-PLAN.md`: who uses it, their top jobs (from the research,
   not invented), the menu, each screen's one job, the data each needs and where it comes from, and the
   features that would make it the best in the market. Keep it short.
2. **Build** the shell and menu first, then screens in order of the user's top jobs. Finish each one (real
   data, empty state, loading, error, phone and desktop, keyboard and screen reader labels) before the next.
3. **Database.** Local dev normally points at the LIVE database, which you must not change. For new tables
   or columns, write migrations in `supabase/migrations/` with a timestamp in your own range (school
   `20261130100000` onward, parent `20261130200000`, tutor `20261130300000`, admin `20261130400000`). Never
   apply them to the live database. Test against the local Docker database in `docs/overnight/local-db.md`.
   It is shared with the other sessions: do not reset or wipe it; add your migrations and `dev_seed_` rows
   only. Never write to the live question bank.
4. **Check every screen yourself** in a real headless browser: click every button and link, watch the
   console, look at full-size screenshots on phone and desktop, dark and light, and watch each animation.
   Save screenshots to `prototypes/shots/<portal>-2026-11-30/`.
5. **Tests** for logic and for every permission rule. Then `npx tsc --noEmit`, lint on your files,
   `npm run format:check`, `npm run check:sizes`.

## The Mac must not crash

It has 16 GB and about a dozen sessions are running tonight. Heavy work takes a slot.

- Before starting a dev server, a browser, `npx tsc --noEmit`, a test run or a build, take one of two slots:
  `mkdir /tmp/claude-501/kp-heavy-1 2>/dev/null || mkdir /tmp/claude-501/kp-heavy-2`.
  If both exist and are under 30 minutes old, wait 60 seconds and retry. Remove one older than 30 minutes
  and take it. `rmdir` your slot the moment you finish.
- Write code in long stretches between checks, so you hold a slot briefly.
- Dev server on your own port (school 3110, parent 3120, tutor 3130, admin 3140), stopped between checks.
- No GPU-heavy work and no video rendering.

## Other limits

- Never merge, deploy, open a pull request, print or commit a secret, type a real password, create a real
  account, change the calculator, or spend money.
- Other sessions are changing the student portal, plans and flashcards tonight. Stay inside your portal's
  routes and your own new files. When you need a shared primitive from the student portal, import it; do
  not copy it. If you must change a shared file, keep the change tiny and name it in your report.
- Commit often and push. Keep `prototypes/portals/<portal>-STATE.md` (done, left, how to run) so a fresh
  session can continue when your context gets long. Hand off rather than degrade.

## Final report

What is built and working, screen by screen. What is built but not checked in a browser. What is not built.
Your design and feature calls. Migrations written. Every new sentence a user reads, for his approval.
Screenshot paths. What you would do next.
