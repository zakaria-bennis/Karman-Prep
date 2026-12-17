# Parent portal: state (2026-11-30 overnight)

Branch `claude/parent-portal-d97cb2`. Plan: `prototypes/portals/parent-PLAN.md`.

## Done

- **One portal at `/dashboard/parent`** (`src/app/dashboard/parent/page.tsx` + `_portal/`), in the
  student portal's world: its live landscape, glass, rail and phone bar, springs, sounds and settings
  controls are imported from `src/app/dashboard/student/_portal/`, not copied.
  `?child=<id>` picks the student, `?page=` the page.
- **Pages:** Home (the answer in two words, the week in three lines, last 7 days as bars, next session
  on a living painted photo, guarantee, score against the target, the tutor's last note), Progress (the
  student's own score graph with the guarantee target as a dashed line, exams, skills by level,
  Working on, SAT countdown), Guarantee (points from start to target, each requirement with its count,
  what is missing, the three outcomes), Chat (tutor notes, the student's tutor chat to read, the family's
  messages with Write), Schedule (Private: next session, hours as squares, sessions, Move, Can't make
  it, Book), Account (plan, payments with Stripe receipts, Stripe portal, students and links, code,
  parents up to four, daily email time and zone, alerts, light or dark, sign out), Day (the daily
  report the email opens, with day arrows), and the first visit with no student (send a link, a code,
  a paid seat's link).
- **Data:** `src/lib/parent/view-server.ts` reads the child's own portal data through the student
  portal's loader and cuts it to a parent's view (no answers, no Mistake Log, chat words only).
  `src/lib/parent/promise.ts` is the guarantee tracker (pure, tested).
- **Actions** (`actions.ts`, `invite-actions.ts`) return results; every one checks the parent's own
  student on the server; refusal tests in `actions.test.ts`.
- **Old screens deleted:** the per-student billing, messages, progress and sessions pages, settings,
  link, and their components in `src/components/parent/`. `[studentId]` and `[studentId]/report` now
  redirect into the portal (alert and daily emails link there).
- **Seed:** `supabase/seeds/overnight/parent-portal.sql` links Rachel (`dev_seed_parent_maya`) to Sofia
  too, and adds a short chat between Maya and David.

## How to run

`.env.local` from `/Users/zakariabennis/Karman-Prep-wt/overnight.env.local`, `NEXT_PUBLIC_APP_URL`
`http://localhost:3120`, `DEV_IMPERSONATE_CLERK_ID=dev_seed_parent_maya`. Then
`../../../node_modules/.bin/next dev --webpack -p 3120` and open `/dashboard/parent`.

- **Round two (founder's feedback, 2026-11-30):** Home as an even grid of visual modules
  (`Home.tsx`, `figures.tsx`, `home.module.css`); Guarantee on plain, thicker glass with colored marks;
  Progress, Chat and Account balanced; copy shortened. Contrast 4.5 to 1 or better on real pixels.
  Commit f51f2176. Before and after shots in `prototypes/shots/parent-2026-11-30/`.

## Left

- A cheer the parent sends that the student sees (needs a small change in the student portal).
- Book and move straight into the tutor's calendar from the parent's side (tonight: a request to the
  team, answered in Messages).
- The join-a-parent invite page (`/join/parent/[token]`) still uses the old frame.
- Colleges a score reaches (no data source).
