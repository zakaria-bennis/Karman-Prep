# Admin portal: state (2026-11-30 overnight)

Branch `claude/admin-portal-cda588`. Plan: `admin-PLAN.md`. What the old admin did and where it went:
`admin-INVENTORY.md`.

## How to run

- `.env.local` from `/Users/zakariabennis/Karman-Prep-wt/overnight.env.local`, with
  `DEV_IMPERSONATE_CLERK_ID=dev_seed_admin` and `NEXT_PUBLIC_APP_URL=http://localhost:3140`.
- `npx next dev --webpack -p 3140`, then open `/admin`.
- Screenshots: `node scripts/dev/admin-shots.mjs prototypes/shots/admin-2026-11-30 dark desktop /admin ...`
  (headless Chromium in a fresh context, so another session's `kp-dev-as` cookie on localhost does not
  turn the admin into a student).

## Built

- Frame (`src/app/admin/_portal/`): the student shell's glass and landscape, rail on desktop, bar of
  five with More on the phone, menu counts, Day/Night, Cmd K command bar (people, schools, classes,
  places, actions).
- Today, People (list and person page), Money (overview, ledger, due, growth), Classes (list, class
  page), Private, Schools, Questions (counts, review queue, reports, one question), Claims
  (scholarship, score reports, guarantee), Leads (pipeline, messages, reservations), Settings (hide
  switch, testing switch, view as, health, workshop links).
- Every page calls `adminPage()`; every new action calls `requireAdmin()` after Zod. Tests:
  `src/app/admin/_portal/__tests__/`, `src/lib/admin/portal/guard.test.ts`.
- Migration `20261130400000_admin_generated_question_reviews.sql`: applied to the LOCAL database only.

## Kept in their old look (workshop), inside a pane of glass

`/admin/questions/*`, `/admin/curriculum`, `/admin/pdf-pipeline`, `/admin/jobs`, `/admin/moderation`,
`/admin/scholarship/[id]` (claim review and payout), `/admin/crm/[id]` (contact card),
`/admin/messages/[parentId]/[studentId]` (conversation with drafts). Rebuild these next.

## Left

- Rebuild the workshop pages above in the new look.
- e2e specs updated by hand (impersonation, admin-crm, portals-mvp); not run tonight.
