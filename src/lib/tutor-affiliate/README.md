# Tutor affiliate plan and tutor homework

A tutor (for example on Leland) pays $199 a month. They get one code. Up to 40
students who join with it get Pro free while the tutor's plan is
active, and the tutor can see their progress, assign work, manage the roster
and remove a student.

## Data (supabase/migrations/20261108043000 and 20261108043100)

| Table                            | What it holds                                                                                                                                                                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `users.role = 'affiliate_tutor'` | An outside tutor. Not `tutor`: staff tutor pools (cohort dropdowns, automatic 1:1 placement, payouts) pick `tutor`, and an outside tutor must never land in them.                                                                                                  |
| `tutor_affiliates`               | One row per affiliate tutor; `seat_limit` (50).                                                                                                                                                                                                                    |
| `tutor_affiliate_codes`          | One live code per tutor, `XXXX-XXXX` without I, O, 0 or 1. A new code retires the old one; students stay.                                                                                                                                                          |
| `tutor_affiliate_redemptions`    | The tutor-to-student link. One live link per student. A trigger caps live links at 50 per tutor, race-safe, and refuses a replaced code. `tutor_affiliate_join` leaves the old tutor, joins the new one and gives Pro in one step. Removed links stay for history. |
| `tutor_homework`                 | Work a tutor assigned to one student (see below).                                                                                                                                                                                                                  |

The $199 subscription and the students' Practice grant belong to the pricing
work (`src/lib/plans/`): the subscription is a `subscriptions` row with
`plan_id = 'tutor-affiliate'`, and each link writes a `plan_grants` row
(`source = 'tutor-affiliate'`, `source_ref` = the redemption id,
`sponsor_user_id` = the tutor). `plan-bridge.ts` is the only file that touches
those tables.

## The assignment model (`homework.ts`)

One row in `public.tutor_homework` is one piece of work for one student:

| Column                | Meaning                                                                                                                    |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `student_user_id`     | `users.id` of the student                                                                                                  |
| `assigned_by_user_id` | `users.id` of whoever assigned it                                                                                          |
| `kind`                | `skill_practice`, `domain_quiz` or `full_length_test`                                                                      |
| `target_id`           | sub-skill id (`SUB_SKILLS`, or an older catalog skill id), SAT Domain id (`SKILL_DOMAINS`), or null for a full-length test |
| `title`               | ready to show: "Practice: Linear equations in one variable", "Domain quiz: Algebra", "Full-length practice test"           |
| `note`                | optional, up to 500 characters                                                                                             |
| `due_on`              | a date (YYYY-MM-DD), today or later, within a year                                                                         |
| `status`              | `assigned`, `completed` or `cancelled` (with `completed_at` / `cancelled_at`)                                              |

- **Student Homework** (student-portal): list a student's work with
  `supabaseHomeworkStore.listForStudent(studentUserId)` and order it with
  `sortHomework` (open work by due date, then the rest). Show `title`, `due_on`
  and `note`. Start the work from `kind` + `target_id`. When the student
  finishes it, set `status = 'completed'` and `completed_at` (no helper yet:
  add `complete(id, at)` to `HomeworkStore` beside `cancel`).
- **Class assignments** (parent-school): reuse the same table and `kind` /
  `target_id` values, one row per student in the class, with
  `assigned_by_user_id` = the teacher. Write your own rights check (a teacher
  may assign only to their class), the way `assignHomework` calls
  `resolveAffiliateManagement` before every write.
- Rows are never deleted; cancelling keeps history. A student who is
  removed from a tutor's group, leaves it or switches tutor loses that tutor's open homework, and
  the sessions still ahead with them are canceled for good: joining again doesn't bring them back.

## The status to the parents

Written the way the founder writes his (2026-12-22). It is about one session (`tutor_own_sessions`, below), and
the email is already there when the tutor opens it (`src/app/tutor/_portal/CodeStatus.tsx`):

- With the tutor's Zoom connected, it is written once from the session's transcript, held to the student's own
  record (`src/lib/tutor-portal/own-status.ts`, `status-ai.ts`, `status-check.ts`). It needs
  `ANTHROPIC_API_KEY` and costs a few cents. There is no second try: the tutor edits it.
- Otherwise it is drafted from the record alone: the last exam with both halves, what is improving, what is weak,
  the homework done and the homework being set (`code-status.ts`, `status-facts.ts`, `status.ts`; how each skill
  is taught is in `methods.ts`). The tutor says what they taught.

Send sets the homework, then emails the parents from Karman's sender with the tutor's name on it and the
tutor's address to reply to (`code-status-actions.ts`). The address is typed once and kept on
`tutor_affiliate_redemptions.parent_email`. The tutor can also open it in their own email or copy it. What went
out is kept in `parent_session_notes`, so it shows under Statuses.

## Their own sessions

`tutor_own_sessions` (migration 20261222209300) keeps when an outside tutor meets each student. They are never
`bookings`, which are paid Karman hours. The tutor adds one, or one a week until the student's SAT, on Schedule or
on the student's page (`OwnSession.tsx`, `own-session-actions.ts`, `src/lib/tutor-portal/own-sessions.ts`). Both
see it with its link: the student on Homework. The link is a Zoom meeting when the tutor's Zoom is connected, else
the personal link they saved in Account.

They can move one still ahead, or it and the same session in the weeks after (`MoveSession.tsx`,
`own-session-move.ts`). Adding and moving share one rule, kept in the database (`add_own_sessions`,
`move_own_sessions`, migration 20261229090000): no session may share a minute with another the tutor teaches, their
own or a Karman booking or class; back to back is fine; every week goes through or none does. The sheets ask as soon as
a time is picked (`useFits.ts`), say why it is taken and turn the button off. Nobody is written to; the student's portal
shows the new time.

Connecting Zoom is offered to outside tutors only when `ZOOM_APP_PUBLISHED=on`: until Zoom has reviewed and
published Karman's app, only people in Karman's own Zoom account can use it. Everyone else sees "Coming soon".

## Their own calendar

`src/lib/tutor-calendar/` (founder, 2026-12-28). A tutor connects Google Calendar or Outlook once in Account, and
every session they add, move or cancel shows there by itself. One way: Karman makes a calendar named Karman there
and reads nothing else.

- "Coming soon" until `TUTOR_SECRETS_KEY` and a provider's two settings are set (`GOOGLE_CALENDAR_CLIENT_ID` and
  `_SECRET`, `MICROSOFT_CALENDAR_CLIENT_ID` and `_SECRET`). The apps are their own, apart from the ones for mail.
  The addresses to register are `https://karmanprep.com/api/tutor/calendar/google/callback` and `/microsoft/callback`.
- `sign-in.ts` the permission, `providers.ts` the two services, `plan.ts` what has to change, `sync.ts` a run,
  `store.ts` the database, `connection.ts` connecting and what the portal shows.
- The database marks a calendar as due in the same transaction as the change (triggers in migration
  20261229100000). The run follows in the background; the two-minute job finishes what failed, and looks at each
  calendar every six hours.
- Each session has one event, never a repeating one. An event the tutor deleted or changed there stays that way until
  the session next changes in Karman. If they delete the whole Karman calendar, they are asked to connect again.
- Disconnecting, or the plan ending, takes the Karman calendar out and deletes the tokens. So does a deleted
  account.
- Apple has no sign-in open to us, so Apple Calendar reads a private link (`src/lib/calendar-feed/tutor.ts`) that the
  tutor can renew or turn off. It needs no setting. Apple decides how often it reads.
- `src/lib/tutor-connections/` says how each connection is, whose account it is and what mends it, for Today and
  Account. It is stored, asked again as either opens and every six hours. No answer reads as "couldn't check".
- Setup (`src/app/tutor/_portal/Setup.tsx`, opened by See steps in Account) goes through connecting Zoom and a calendar.

## Rights (`service.ts`)

`resolveAffiliateManagement(deps, { actorClerkId, studentClerkId })` is the one
check. A tutor reaches only students linked to their own code; an admin reaches
any linked student. While the tutor's plan is active they can view progress,
assign, remove and make a new code; once it lapses they keep the roster and
removal only. Server actions always use the signed-in Clerk id, never a
submitted one or an admin's impersonation target.

## Where things are

- Rules (pure, tested): `rules.ts`, `service.ts`, `homework.ts` (skill levels come from `src/lib/levels/rules.ts`)
- Database: `store.ts`, `homework-store.ts`, `plan-bridge.ts`, `progress.ts`
- Server actions: `src/app/tutor/affiliate-actions.ts`, `src/app/join/actions.ts`
- Screens: the tutor portal (`src/app/tutor/_portal/`: Today, Students, Schedule, Homework, Statuses and Code), `/join`, `/join/[code]`,
  `/tutors/welcome` (`welcome.ts` decides which of its screens shows). Seats: 40 since 2026-11-30 (`TUTOR_AFFILIATE_PLAN.maxStudents`).
- Local test data: `supabase/seeds/overnight/tutor-affiliate.sql`
