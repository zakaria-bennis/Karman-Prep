# School portal: state (2026-11-30, overnight)

Branch `claude/school-portal-ccbd81`. Plan: `school-PLAN.md`. Screenshots: `prototypes/shots/school-2026-11-30/`.

## Done (built, real data, checked in a headless browser)

- Frame: live landscape, the student shell's glass rail (desktop) and bar (phone), account menu (light or
  dark, sign out), toasts, sounds, reduced motion. `src/app/school/_portal/Frame.tsx`.
- Today `/school`, Classes `/school/classes`, Class `/school/classes/[id]` (skill map, next skill in one
  tap, students by need with a sheet each, homework, join code, settings and hand-over), Homework
  `/school/homework`, Assignment `/school/homework/[id]` (finished, not yet, nudge, live test board),
  School `/school/overview`, Teachers `/school/teachers`, Billing `/school/billing`, Board
  `/school/board/[id]`, Report `/school/report/[id]`. Loading, error and not-found pages.
- Actions with Zod and role and ownership checks: `src/app/school/actions.ts` (teacher),
  `src/app/school/admin-actions.ts` (admin). Tests: `actions.test.ts` (every refusal),
  `src/lib/school/insights.test.ts`, `_portal/board.test.ts`.
- Teacher invites (taken up on first sign-in with that email, `access.ts`), nudges by email (one a day),
  seat sync to Stripe on join, removal, billing page view and Stripe's `invoice.upcoming`.
- Migration `supabase/migrations/20261130100000_school_invites_nudges.sql` (applied to the local Docker
  database only). Seed `supabase/seeds/overnight/school-portal.sql`.

## Left

- The image viewer was blocked by a failing hook all night. Screens were checked by text, clicks and
  measurements (no sideways scroll, overlaps or console errors on phone and desktop, dark and light),
  but nobody has looked at the 40 screenshots yet. Look at them first.
- CSV roster import, Clever or ClassLink, parent letters: not built (see the plan's Next).

## How to run

1. `cp /Users/zakariabennis/Karman-Prep-wt/overnight.env.local .env.local`, set `NEXT_PUBLIC_APP_URL` to
   `http://localhost:3110` and `DEV_IMPERSONATE_CLERK_ID=dev_seed_teacher` (school admin; Elena Park,
   `dev_seed_school_teacher_2`, is a plain teacher).
2. `docker exec -i supabase_db_karman-local psql -U postgres -v ON_ERROR_STOP=1 < supabase/seeds/overnight/school-portal.sql`
3. `npx next dev --webpack -p 3110`, open `/school`.
4. Screens: `node scripts/dev/school-portal-shots.mjs prototypes/shots/school-2026-11-30 http://localhost:3110 /school ...`

## Simplicity pass (2026-11-29 morning, after the founder's verdict)

- Today answers three questions only: Practiced (one ring), Needs you (at most five names with a
  colored status, one Nudge), Assign next (one skill, one button, a small celebration).
- Class opens on Students (name, one status: green on track, amber quiet, red stuck, and the stuck
  skill), Skills as the eight Domains in bars (tap opens the skills), Homework as one short list.
  Code, board, report, name and teacher are in Settings.
- Menu: Today, Classes, Homework, and School for admins (Teachers and Billing open from School).
- KARMAN on the rail, no floating light switch on /school, room for the phone bar.
- Before shots: prototypes/shots/school-2026-11-30/before/. After: the same names one folder up.
