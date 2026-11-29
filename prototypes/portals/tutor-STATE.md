# Tutor portal: state (2026-11-30 night)

Branch `claude/tutor-portal-fd844b`. Plan: `tutor-PLAN.md`.

## How to run

- `.env.local` is the overnight local one (`docs/overnight/local-db.md`), `NEXT_PUBLIC_APP_URL=http://localhost:3130`.
- `DEV_IMPERSONATE_CLERK_ID=dev_seed_tutor_david` (Karman tutor: a cohort and Maya, Private) or
  `dev_seed_affiliate_tutor` (Priya, code `PRYA-K7M2`, three students).
- `npx next dev --webpack -p 3130`, then `/tutor`.
- Migrations `20261130300000_tutor_class_attendance.sql` and `20261130300100_tutor_affiliate_40_seats.sql`
  are applied to the local Docker database only.

## Where things are

- Server: `src/lib/tutor-portal/` (access, load, student, class, rules, homework-done, old-links, types).
- Page: `src/app/tutor/page.tsx`, client in `src/app/tutor/_portal/` (Shell and one file per screen).
- Actions: `src/app/tutor/_portal/actions.ts` (+ the moved booking, payment and payout actions).
- Old addresses: `src/app/tutor/[...old]/page.tsx` redirects to the new pages.

## Done

Everything in `tutor-REPORT.md`, "Built and working". Merged with `origin/claude/overnight-1129` on 2026-11-30; tsc, lint, format, sizes and tests (385) pass. Pushed to `claude/tutor-portal-fd844b`; no pull request.

## Left

See `tutor-REPORT.md`, section "Next".

## Round two (2026-11-30 morning)

Done and pushed: even grid on every desktop page, the brief as tiles, statuses with four ways to
send, homework from the session, Zoom Start and Join, notetaker intake, account links behind
configuration checks. Migration 20261130300200 (local only). See tutor-REPORT.md, "Round two".
