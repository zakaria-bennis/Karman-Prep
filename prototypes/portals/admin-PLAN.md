# Admin portal plan (2026-11-29 night)

## Who uses it

One person: the founder. Not technical, often on his phone (Safari on iPhone), running the whole
company alone before launch. Later, maybe one helper with the same role.

## His top jobs (his words in the brief, then the owner research)

1. **Today.** What came in, what broke, what waits on him. One glance, the list one tap away.
2. **People.** Find anyone in one search; see a family on one page; act (plan, cohort, parent link,
   view as).
3. **Classes.** Fill cohort seats by score band, see attendance and who is at risk on the guarantee.
4. **Private.** Hours sold, used and left in one place (the owner research's number 4 pain), tutors'
   calendars, students waiting for a tutor.
5. **Schools.** Requests, seats, billing.
6. **Questions.** Counts against 210 a skill and 30 a level; reports from students; a review queue
   where he reads every generated question exactly as a student would, before any student does.
7. **Claims.** Guarantee claims and score reports.
8. **Settings.** The switches (hide generated questions), tester plans, view as.

Owner research (prototypes/portal-pain-points-2026-11-17.md): admin is stitched together from
spreadsheets and payment apps; hours left in a package are invisible; billing should follow the
calendar. So: one ledger, hours shown everywhere a private student appears, money on Today.

## Menu

Rail on desktop (opens on hover, like the student portal), a bar of five on the phone with More.

| Item      | Phone bar | One job                                                    |
| --------- | --------- | ---------------------------------------------------------- |
| Today     | yes       | What needs him, and the day's numbers                      |
| People    | yes       | Search everyone; one page per person                       |
| Money     | yes       | Revenue, sign-ups and practice over time; the ledger       |
| Classes   | More      | Cohorts: seats, placing, attendance, guarantee risk        |
| Private   | More      | Packages, hours left, tutors, students waiting             |
| Schools   | More      | Requests, schools, seats, billing                          |
| Questions | yes       | Counts, reports, the review queue for generated questions  |
| Claims    | More      | Guarantee claims, scholarship claims, score reports        |
| Leads     | More      | Leads, call requests, seat reservations, messages          |
| Settings  | More      | Switches, tester plans, view as, the older tools           |

A **command bar** (Cmd K on desktop, the search glass on the phone) finds any person, page or
action from anywhere.

## Data (all real; nothing made up)

- Money: `subscriptions`, `plan_grants`, `refunds`, `private_hour_purchases`, `seat_reservations`,
  `revenue_snapshots`; the sale alerts in `webhook_events` (source `billing-alert`), which from
  tonight also keep the alert's words so Today can list them. The ledger logic of the old revenue
  page moves to `src/lib/admin/money/` with its tests.
- People: `users`, `parent_student_links`, `cohort_members`, `plan_grants`, `subscriptions`,
  `tester_plans`, `bookings`, `official_sat_scores`, `score_reports`, quiz activity.
- Classes: `cohorts`, `cohort_members`, `attendance_logs`, `sessions`, `cohort_waitlist`.
- Private: `bookings`, `plan_grants` (private packages), `private_hour_purchases`, tutors in `users`.
- Schools: `schools`, `school_seats`, `school_classes`, the school requests in `marketing_leads`.
- Questions: `question_skills72` with `quiz_questions` (read only), `flagged_questions` (student
  reports), `generated_question_reports`, and a new `generated_question_reviews` table (migration
  `20261130400000`, written, not applied anywhere but the local database).
- Claims: `scholarship_claims`, `score_reports`, `official_sat_scores`.
- Settings: `admin_switches`, `tester_plans`.

## What makes it the best

- Today tells him only what needs him: each figure is a number with its list one tap away, and a
  quiet "All clear" when nothing does.
- One search for everyone, and a command bar to act on a person without hunting for pages.
- The review queue: read generated questions one after another in the student's own question view,
  approve with a key or a swipe, progress per skill, never a page reload.
- Hours left on every private package, in one place.
- Guarantee risk per cohort student, from the rules in `offer.ts`.

## Rules kept

Every admin page and action checks the real admin role on the server (`requireAdmin`), with a test
for each refusal. Old admin URLs redirect to their new homes.
