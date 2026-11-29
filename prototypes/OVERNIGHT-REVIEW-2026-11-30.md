# Overnight review, 2026-11-30

Independent review of branch `claude/overnight-1129` (pull request 335) against `main`.
61 commits, 755 files. Reviewed from the pushed branch in the cloud, with no keys and no database.

## Verdict

**The database changes are safe to merge. The code should not be deployed until the four items below
are fixed.**

- **Migrations:** all eight apply cleanly after the ones on `main`. Every new table has row level
  security on with no policies, so only the server can read them. Nothing is dropped except one unused
  view. One migration rewrites old school homework rows and cannot be undone (M1).
- **Permissions:** I found no way for a parent, tutor or teacher to read or change another family's,
  tutor's or school's data. Every new portal action checks the caller and the ownership on the server.
- **Secrets:** no key, token or real email address is committed. Nothing logs personal data directly.
- **Checks:** type check, lint, format, tests and file sizes all pass (details at the end).

**Fix before the next deploy:**

1. **Zoom webhook can be forged** (S1). Only matters once the Zoom webhook secret is set in production.
2. **Admin "New class" button does not work** (B1). It saves the first class date into the SAT date
   field, which the database refuses.
3. **Parent guarantee tracker shows wrong results** (B2, B3). Weekly tests can show as "lost" depending
   on the time of day, and cohort absences never show at all.
4. **Library question counts can be cut off at 1,000 rows** (B4). This is the read the new view was
   built for.

**Decisions only you can make:** who may open Stripe billing for a student (S3), and the question
counts shown to students (R1).

No fixes were made in this review. Nothing was small and certain enough to change without you. The only
file added is this report.

Each finding is marked **confirmed** (traced in the code) or **suspected** (the logic reads wrong but
depends on something I could not see or run). "Old" means the problem is already on `main`; this branch
did not add it.

---

## 1. Migrations

All eight sort after the last migration on `main` (`20261129120000`). Every table, column and view they
depend on exists in an earlier migration. Every table the code reads exists in a migration.

| File | What it does | Applies cleanly | Reversible |
| --- | --- | --- | --- |
| `20261129200000_school_assignments_skills72.sql` | Rewrites old homework skill ids and titles | Yes | **No** (M1) |
| `20261129210000_skill72_reachable_counts.sql` | New view, drops the old one | Yes | Yes (M2) |
| `20261130100000_school_invites_nudges.sql` | Two new tables | Yes | Yes |
| `20261130300000_tutor_class_attendance.sql` | One new table | Yes | Yes |
| `20261130300100_tutor_affiliate_40_seats.sql` | Seat limit 50 to 40 | Yes | Mostly (M3) |
| `20261130300200_tutor_plans_settings_transcripts.sql` | Four new tables | Yes | Yes |
| `20261130300300_tutor_zoom_user.sql` | One new column and index | Yes | Yes |
| `20261130400000_admin_generated_question_reviews.sql` | One new table | Yes | Yes |

**M1. School homework rewrite cannot be undone. Confirmed. Low risk today.**
`supabase/migrations/20261129200000_school_assignments_skills72.sql:15-139`

- It changes `target_id` and overwrites `title` on every old skill practice assignment. Several old ids
  map to one new id, and a teacher's own title is replaced with "Practice: " and the skill name.
- There is no backup of the old values. If a school already has homework, the old ids and titles are
  gone.
- The site that is live today (the code on `main`) will see the new ids until you deploy. The migration
  says the new code reads both; I did not check that the old code does.
- Fix: if any real school has assignments, copy `id, target_id, title` to a backup table first. If the
  table is empty in production, nothing to do. I could not check; there is no database here.

**M2. The live Library loses its question counts between merge and deploy. Confirmed. Low.**
`supabase/migrations/20261129210000_skill72_reachable_counts.sql:25`

- It drops the view `skill72_live_counts`. The live site still reads it
  (`src/lib/bank/skills72-read.ts:21` on `main`).
- The live code handles the error and falls back to the older static counts. Nothing crashes.
- Fix: deploy soon after merging. Or move the `drop view` into a later migration.

**M3. Tutor seat limit moves from 50 to 40. Confirmed. Low.**
`supabase/migrations/20261130300100_tutor_affiliate_40_seats.sql:8-14`

- Tutors on the old default of 50 move to 40 unless they already have more than 40 students. Nobody is
  removed. It matches `TUTOR_AFFILIATE_PLAN.maxStudents` in `offer.ts`.
- A tutor you set to 50 on purpose would also move to 40, because the migration cannot tell them apart.

**M4. Some foreign keys have no index. Confirmed. Low, not a blocker.**

- `school_invites`: `invited_by_user_id`, `accepted_user_id`.
- `school_nudges`: `school_id`, `class_id`, `assignment_id`, `sent_by_user_id`.
- `class_attendance.marked_by`, `tutor_session_plans.student_user_id` and `.cohort_id`,
  `tutor_student_prefs.student_user_id`, `session_transcripts.cohort_id` and `.session_id`,
  `generated_question_reviews.reviewed_by`.
- Effect: deleting a user, class or school scans these tables. Harmless at today's size.
- Fix: one small follow-up migration with `create index if not exists` for each.

**M5. Five new tables do not revoke access from browser roles. Confirmed. Cosmetic.**
`class_attendance`, the four tutor tables and `generated_question_reviews` turn row level security on
but skip the `revoke all ... from anon, authenticated` line the school tables use. With no policies the
tables are still closed. Add the line for consistency.

**M6. A table the parent portal should read is only read by the tutor portal.** See B3.

---

## 2. Permissions

Every exported server action and route handler in the four portals was read, with the helpers behind
it. Summary:

| Portal | Actions read | Zod on input | Role checked on server | Ownership checked |
| --- | --- | --- | --- | --- |
| School (`src/app/school/`) | 15 | All | All | All |
| Parent (`src/app/dashboard/parent/`) | 8 | All | All | All |
| Tutor (`src/app/tutor/_portal/`, 3 routes) | 24 | All but one (P4) | All | All but one page (P5) |
| Admin (`src/app/admin/`) | About 90 | New files all; 18 old ones not (P6) | All actions | Not needed |

**S1. The Zoom webhook hands out valid signatures. Confirmed. High once Zoom is switched on.**
`src/app/api/tutor/zoom/webhook/route.ts:32-37`, `src/lib/tutor-portal/zoom-webhook.ts:12-14`

- The handler answers Zoom's "validation" request before checking the signature. The answer is the
  secret-keyed hash of whatever text the caller sent.
- Anyone can send the text `v0:<time>:<body>`, get back the exact signature for that body, and then
  post it as a real event.
- What a forged event does today: makes the server fetch a recording with a real tutor's Zoom token and
  possibly pin a wrong transcript to a session (see B5). It cannot read data out.
- Not active unless `ZOOM_OAUTH_WEBHOOK_SECRET` is set; without it the route returns 404.
- Fix: check `x-zm-signature` first for every request, the validation one included, and only accept a
  short plain token (letters, digits, dash, underscore).

**S2. A tutor can be paid twice for the same sessions. Confirmed. Old, but live on the Pay button.**
`src/app/tutor/_portal/payout-actions.ts:80-86` and `:127-130`

- The action reads sessions that are "pending", then marks them "requested" without checking they are
  still pending. Two requests at the same moment both pass and both send a Stripe transfer.
- Fix: add `.eq("payout_status", "pending").select("id")` to the update and stop if the count differs.
  Pass Stripe an idempotency key made from the request id.
- Related, confirmed: a tutor can send a status on a cancelled or no-show session, which makes it
  payable with no admin step (`src/lib/tutor-portal/status-server.ts:372-377`,
  `src/app/tutor/_portal/status-actions.ts:67`). Refuse cancelled and no-show bookings.

**S3. Any linked parent can manage the payer's card and cancel the plan. Confirmed. Your decision.**
`src/app/dashboard/parent/actions.ts:41-72`

- The only check is that the parent is linked to the student. A student can link up to four parents,
  and a link needs only the student's yes.
- So a second parent, or any adult the student approved, can open the Stripe portal for whoever pays:
  change the card, the email and the address, see receipts, and cancel.
- Fix, if you want it: record who paid, and open billing only for that account.

**S4. Fourteen older admin pages rely on the layout alone for the admin check. Missing check
confirmed; whether it can be bypassed is suspected. Old.**
`src/app/admin/crm/[id]/page.tsx:59`, `messages/[parentId]/[studentId]/page.tsx:32`,
`moderation/page.tsx`, `scholarship/[id]/page.tsx:60`, `curriculum/`, `pdf-pipeline/jobs/`, and seven
pages under `questions/`.

- The new portal pages each call `adminPage()`. These older ones do not. `src/app/admin/layout.tsx:3`
  now says every page checks again, which is not true for these.
- Next.js warns that a layout check is not always re-run. The moderation page shows held chat messages
  with sender emails. I did not try the bypass.
- Fix: add `await adminPage()` as the first line of each.

**S5. An admin "viewing as" a parent or teacher can change things as that person. Confirmed.**
`src/lib/parent/server.ts:54`, `src/lib/school/access.ts:48`

- While viewing as a parent, the admin can disconnect a student, send a message in the parent's name
  and open their billing. While viewing as a teacher, Nudge sends a real email to students, and opening
  `/school` accepts that person's pending invite.
- The student and tutor portals already block writes while viewing as someone.
- Fix: refuse writes in these two portals while viewing as someone.

**S6. School invites trust the stored email without checking it is verified. Suspected.**
`src/lib/school/access.ts:67`, `src/lib/auth/ensure-user.ts:26`

- The invite is matched against the first email in the Clerk account, with no check that it is the
  verified one. Whether this can be abused depends on your Clerk settings, which I cannot see. A normal
  sign-up with an email code is safe.
- School invites also never expire. Parent invites expire after 14 days.
- Fix: require the primary, verified Clerk email, and give invites an expiry.

**S7. The reservation link attaches a parent without the student agreeing. Confirmed. Old.**
`src/lib/reserve/service.ts` (`joinAsParent`)

- The parent invite work on this branch says nobody becomes a child's parent without the child's yes.
  This older path still links at once, from a token that is stored unhashed and never expires. With S3
  it also gives billing access.

**Smaller permission items**

- **P1.** A removed teacher can rejoin, and a revoked invite can still be accepted in a race
  (`src/lib/school/access.ts:128-131`). Confirmed. Claim the invite with a conditional update first.
- **P2.** Email lookups in admin treat `_` as "any character", so `a_b@x.com` can match `aXb@x.com` and
  place or link the wrong person (`src/app/admin/cohorts/class-actions.ts:104`,
  `src/app/admin/people/actions.ts:98`). Confirmed pattern. Reuse `exactly()` from
  `src/app/admin/schools/actions.ts:21`.
- **P3.** Anyone who knows a user's id can read that user's name by setting the "view as" cookie by
  hand (`src/app/layout.tsx:151-165`). Confirmed. Old.
- **P4.** `actionRequestPayout` does not validate `method` with Zod
  (`src/app/tutor/_portal/payout-actions.ts:51`). Confirmed. Old.
- **P5.** The old tutor link page redirects any booking id to its student's id without an ownership
  check (`src/app/tutor/[...old]/page.tsx:16-20`). Confirmed. The student page itself is guarded.
- **P6.** Eighteen older admin actions take input without Zod (`src/app/admin/actions.ts:366-505`,
  `inspector-actions.ts`, `inspector-edit-actions.ts:220`). All check the admin role. Old.
- **P7.** Impersonation keeps no record of who viewed whom
  (`src/app/admin/impersonation-actions.ts:72-93`). Confirmed.
- **P8.** The wrong-code limit for parent codes can be passed by sending many requests at once, and
  the site-wide cap then pauses codes for every family (`src/lib/parent/invites.ts:323-332`).
  Suspected.

**Checked and sound**

- Parent invite tokens: stored only as hashes, single use, 7 or 14 day expiry.
- Tutor account linking (Zoom, Google, Microsoft): random state checked in the callback, fixed
  redirect, tokens stored only encrypted, nothing stored if the key is missing.
- Stripe webhook: signature still verified. Cron route: still needs its secret.
- `DEV_IMPERSONATE_CLERK_ID` cannot take effect in production (`src/lib/auth/dev-auth.ts:42-45`).
- The new question review queue writes only to its own table. It never changes what students see.
- The admin search box strips the characters that could break out of the query.

---

## 3. Correctness bugs

**B1. Admin "New class" always fails, or saves the wrong SAT date. Confirmed.**
`src/app/admin/cohorts/class-actions.ts:48`, form at `src/app/admin/cohorts/ClassControls.tsx:66`

- The form asks for "First class". The action saves it as `sat_date`, which must be an official SAT
  date in the `sat_dates` table. Any other date is refused and you see "The class could not be made."
- If the date happens to be a test day, the class is saved with that as its SAT date.
- The test passes because it uses a pretend database.
- Fix: pick the SAT date from the real list, and keep the first class date separately or drop it.

**B2. The parent guarantee tracker changes with the time of day. Confirmed.**
`src/lib/parent/view-server.ts:118-120`, `src/lib/parent/promise.ts:177-195`

- Each exam's real time is thrown away and rebuilt as "that day, at the time the parent is looking".
  It is then compared with the exact start time of the first session.
- A student who takes the weekly test on the same weekday as class can show as "lost" in the morning
  and fine in the evening. For Private there is no late test allowed, so Home shows "Needs you".
- Diagnostics are also counted as weekly full-length tests.
- Fix: use the exams' real finish times, full-length only.

**B3. Cohort absences never reach the parent's tracker. Confirmed.**
`src/lib/parent/promise.ts:84`

- It counts sessions whose own status is "no show". For a cohort, each student's attendance is in the
  new `class_attendance` table, which only the tutor portal reads.
- Every cohort parent sees all classes attended, however many were missed.
- Fix: read `class_attendance` for the child and count `present = false`.

**B4. Lists and totals stop at 1,000 rows with no error. Confirmed in code; when it bites depends on
live data.** The database returns at most 1,000 rows per read (`supabase/config.toml:12`), and asking
for more does not lift it.

- **Library counts:** `src/lib/bank/skills72-read.ts:27-29` reads the new view with no paging. The view
  has one row per skill, level, generated or not, and plan set: up to about 2,000 rows. Past 1,000,
  some skills undercount, differently each time. Fix: make the view return one row per skill.
- **Library fallback:** when a Practice student can reach nothing in a skill, the page shows the old
  inflated count the migration was meant to remove (`src/lib/portal/load.ts:147`). Fix: use 0 when the
  read worked.
- **School:** practice numbers, "finished" homework and the seat count sent to Stripe
  (`src/lib/progress-glance/server.ts:159-162`, `src/lib/school/roster.ts:119-139`, `:248`, `:261`).
  A class of 30 with 7 practice runs each already passes 1,000 answers.
- **Admin money:** every total (`src/lib/admin/money/load.ts:38-59`). A failed read shows as $0.
- **Admin review queue:** after 1,000 decisions the counts go wrong and reviewed questions come back
  (`src/lib/admin/portal/bank.ts:68`, `:184`).
- **Tutor roster:** "Practice this week" and "gone quiet" (`src/lib/tutor-portal/load.ts:81`, `:125`).
- Fix for all: count in SQL, or page until a short page comes back.

**B5. A Zoom transcript can attach to the wrong student. Confirmed logic.**
`src/lib/tutor-portal/zoom.ts:89-101`

- With no meeting of its own, a session takes the recording nearest its start, up to an hour away.
  With back-to-back sessions on one personal link, the 4:00 recording can match the 5:00 student.
- The transcript feeds the status written for parents, so one student's session could be summarised
  for another's parents. Once saved it is never replaced.
- Fix: store the Zoom meeting id with the transcript and only accept a recording inside the session's
  own time window.

**B6. "Today" is London time in the school and tutor portals. Confirmed.**
`src/app/school/_portal/dates.ts:34`, `src/lib/tutor-portal/student.ts:241`,
`src/lib/tutor-portal/load.ts:66`

- From about 6 pm Central, homework due today shows as late, "Practiced today" becomes yesterday, and
  "due in 7 days" lands a day ahead.
- The admin money pages already use Central time correctly.
- Fix: use one time zone helper everywhere (the admin one in `src/lib/admin/money/time.ts`).

**B7. Nudges count as sent even when the email failed. Confirmed.**
`src/app/school/actions.ts:299-323`

- The teacher reads "Nudged 30 students" and those students cannot be nudged again for 20 hours, even
  if a send failed or the student has no email.
- "Nudge all" sends up to 200 emails at the same instant, which the email service is likely to refuse
  in part (suspected).
- Fix: record only the sends that worked, and send as one batch.

**B8. Practice can wrongly say "the questions left are level 7, which comes with Pro". Order of
steps confirmed; how often is suspected.**
`src/lib/play/server/pool72.ts:131-140`, `src/lib/play/server/play-runs.ts:116-123`

- Questions are sampled at random first and filtered to the student's plan second. On a skill that is
  mostly generated or Pro questions, a Practice student's sample can come back empty by chance.
- The same message appears after a brief database error.
- Fix: apply the plan filter inside the sampling query, and decide the Pro message from a count.

**B9. The Stripe webhook errors when an installment plan ends. Confirmed. Old.**
`src/app/api/stripe/webhook/route.ts:117-124`

- A cohort installment plan has no row in `subscriptions`. When it ends, `.single()` fails on zero
  rows, the webhook returns an error, and Stripe retries for days.
- Fix: `maybeSingle()` and accept a missing row.

**B10. School homework: the placement exam uses one of the five exam slots. Confirmed.**
`src/lib/school/homework.ts:109`

- A school student's fifth exam never completes a full-length test assignment.
- Fix: leave the placement exam out before taking the first five.

**B11. A Private student who is also in any class stops getting status prompts. Suspected.**
`src/lib/tutor-portal/student.ts:161`. The tutor is never asked for a status, so is never paid for
those sessions. Decide the track from the tutor's own classes.

**B12. Sessions can go unpaid without any error. Suspected.**
`src/lib/tutor-portal/status-server.ts:370-377` ignores write errors, and a booking with no session
row is marked done but never made payable. The old code stopped with an error.

**B13. Zoom can silently disconnect. Suspected.**
`src/lib/tutor-portal/links.ts:191-200`. Two refreshes at once leave a dead token, while the page
still says "connected".

**B14. Flashcards.** Confirmed, all low.

- "Go through all" works once, then does nothing until the deck is changed
  (`src/app/dashboard/student/_portal/Flashcards.tsx:268-271`).
- Some deck and filter choices are empty and show "Go through all 0".
- Grammar "fix" cards always show the skill's first rule, whichever rule the example tests
  (`src/lib/vocabulary/grammar-deck.ts:38`).

**Smaller, all confirmed**

- Moving a student between classes is two separate writes. If the second fails the student is in no
  class, but the message says nothing changed (`src/app/admin/people/actions.ts:56-65`).
- A comp plan "until Dec 31" ends at 5:59 pm Central that day
  (`src/app/admin/people/plan-actions.ts:59`).
- A school with zero students still renews for one seat (`src/lib/school/seat-sync.ts:20`).
- Archiving a class after a failed read leaves its seats billed but hidden
  (`src/app/school/actions.ts:88-93`).
- A teacher already in one school can never accept an invite to a second, yet the admin is told
  "Invite sent" (`src/lib/school/access.ts:65-69`).
- The parent week strip labels Central-time days with the browser's weekdays
  (`src/app/dashboard/parent/_portal/figures.tsx:19-24`).
- A billing alert that fails to send is never retried, yet shows in Admin as sent
  (`src/lib/billing/alerts.ts:39-40`).
- Each parent message can trigger a paid assistant call with no daily cap
  (`src/app/dashboard/parent/actions.ts:201-207`). Each status draft calls the model twice with up to
  90,000 characters of transcript (`src/lib/tutor-portal/status-server.ts`).
- Affiliate tutors can read Karman tutors' notes to parents (`src/lib/tutor-portal/student.ts:125-132`).

**Plan limits: correct.** Practice is levels 1 to 6 and 5 exams; Pro adds level 7 and 20 exams. Both
are read from `offer.ts` (`src/lib/plans/catalog.ts:61-77`) and enforced on the server
(`src/lib/supabase/queries/catalog-question-pool.ts:41-45`, `src/lib/exams/service.ts:467-469`). A
Practice student asking directly for level 7 or a sixth exam is refused. Two things to know:

- Practice is the fixed set of 5,000, not every question at levels 1 to 6. About 1,800 questions at
  levels 1 to 6 are Pro only. This matches your 2026-11-13 decision.
- The daily challenge and the placement exam serve level 7 to every plan, by design.

**Empty states: sound.** A new student, a parent with no students, a school with no classes and a
tutor with no sessions all render without errors. Money pages handle zero payments.

---

## 4. Secrets and privacy

- **Keys and tokens:** none committed. I searched every added line for Stripe, Supabase, Clerk, Google
  and private key patterns.
- **Email addresses:** only made-up ones (`@karman.local`, `@example.com`) in tests and local seeds,
  plus `hello@karmanprep.com`.
- **Seed files:** `supabase/seeds/overnight/*.sql` hold made-up people and are marked local only.
  Seeding is off in `supabase/config.toml`, so a merge does not run them.
- **Logging:** no log line prints an email, name, token or transcript. Two soft spots: the free-text
  reason for a comp plan is written only to the server log
  (`src/app/admin/people/plan-actions.ts:94`), and several handlers log a raw database error, which can
  include an email (`src/app/admin/people/actions.ts:31`).
- **Private transcripts** are sent to the AI model to draft statuses. Worth a line in the privacy page
  if it is not there.
- **Other parents' details:** each linked parent sees the other parents' names, or their email when no
  name is set (`src/lib/parent/view-server.ts:198`).

---

## 5. Project rules

**R1. Question counts shown to students are higher than the real counts. Confirmed from the comments
in `offer.ts`. Your decision.**

- `src/lib/marketing/offer.ts:56-61` says 4,897 of the Practice 5,000 are live. The site shows
  "5,000+ questions" (`src/lib/marketing/site-copy.ts:352`) and "5,000 questions"
  (`src/lib/portal/locks.ts:138`).
- The Pro card says "10,000+" (`src/lib/portal/locks.ts:132`). With generated questions hidden, a Pro
  student reaches about 7,300.

**R2. Hard-coded numbers.** Confirmed.

- "100" free questions typed into messages: `src/lib/assembler/plan-limit.ts:7`,
  `src/lib/play/server/trials.ts:80`, `src/lib/assembler/time-trial-run.ts:126`.
- "one full-length practice test": `src/app/(site)/terms/page.tsx:55`.
- Payout fee of 2.5%: `src/app/tutor/_portal/payout-actions.ts:34`. Fallback rate of $35 an hour:
  `src/lib/payouts/compute-amount.ts`. Old.
- No prices are hard-coded in the new portal code.

**R3. Old code left behind.** Confirmed.

- Two flashcards components now exist: `src/components/vocabulary/Flashcards.tsx` (used by
  `/learn/daily`) and `src/app/dashboard/student/_portal/Flashcards.tsx`.
- Nothing imports these: `src/components/admin/ProvisionChatButton.tsx`, `src/lib/admin/tutors.ts` and
  its test, `src/app/api/admin/users/[id]/links/route.ts`. `src/lib/admin/money/fixture.ts` is used
  only by a test.
- Stale addresses in `revalidatePath`: `src/app/admin/crm/actions.ts:48`,
  `scholarship/actions.ts:36`, `generated/actions.ts:32` and `:48`.
- Thirteen old admin addresses are kept as redirects on purpose.

**R4. Long dashes in what users see.** Confirmed. Five places.

- `src/lib/tutor-portal/status.ts:80` (a time range shown to tutors).
- Empty-value placeholders in admin: `src/app/admin/_portal/ui.tsx:362`,
  `src/app/admin/money/page.tsx:132`, `src/app/admin/people/[id]/page.tsx:147`,
  `src/app/admin/cohorts/[id]/page.tsx:72`.
- No middle dots in the new user-facing code. The phrase "do the work" appears only in two code
  comments.

**R5. Files over 700 lines.** Confirmed.

- `src/app/tutor/_portal/tutor.module.css` (1,764), `src/app/admin/_portal/admin.module.css` (1,139),
  `src/app/school/_portal/school.module.css` (914). The size check does not look at style files.
- Close to the limit: `src/app/dashboard/student/_portal/Shell.tsx` (697), `practice.tsx` (686).

**R6. One setting flips what students see with a single tap.** The "hide generated questions" switch
is now in admin Settings with no confirm step (`src/app/admin/settings/SettingsControls.tsx:23`). Your
rule is that you see every generated question first. Add a confirm for the "show" direction.

---

## 6. Checks

| Check | Result |
| --- | --- |
| `npm ci` | **Fails.** `package.json` and `package-lock.json` are out of step: "Missing: esbuild@0.28.2 from lock file". Same on `main`; this branch did not touch either file. I installed with `npm install` and put the lock file back. |
| `npx tsc --noEmit` | Passes. |
| `npm run lint` | Passes. No errors, 6 warnings (plain `<img>` tags and similar) in `ProgressScore.tsx`, `practice.tsx`, `useSignOut.ts`, `OnboardingClient.tsx`, `PortalShot.tsx`. |
| `npm run format:check` | Passes. |
| `npm test` | Passes. 714 test files, 11,688 tests passed, 254 expected failures, 3 skipped. |
| `npm run check:sizes` | Passes. 2,896 files, 5 already excused. See R5 for style files. |
| `npm run cf:build` | **Could not finish.** The code compiled, then the build stopped while collecting page data for `/api/schedule/hours`: "Neither apiKey nor config.authenticator provided". That is the missing Stripe key, not a code fault. Needs a run with keys. |

**Could not run, and why**

- The migrations themselves: there is no database here. They were checked by reading them against
  every earlier migration.
- Anything that needs Supabase, Clerk, Stripe, Zoom or the email service. So the "suspected" findings
  that depend on live settings or timing were not tried.
- Browser tests (`tests/e2e`, `tests/visual`): they need a signed-in dev server.
- The `npm ci` problem should be fixed on `main`: run `npm install` once and commit the lock file.

## How this was reviewed

The migrations, the secrets search and the rule checks were done directly. Five separate reads
covered the school, parent, tutor and admin portals and the plan and vocabulary code. I then checked
the findings named as blockers against the code and the schema myself: S1, S2, S3, B1, B3 and B4.
