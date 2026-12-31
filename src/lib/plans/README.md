# Plan access (`src/lib/plans`)

Server-side rules for what each plan opens. Prices and plan facts come from
`src/lib/marketing/offer.ts`; this folder never restates them.

## What each plan sees

| Plan                                                                                                | Questions                    | Explanations    | Limits                               | Tutor admin    |
| --------------------------------------------------------------------------------------------------- | ---------------------------- | --------------- | ------------------------------------ | -------------- |
| free                                                                                                | core                         | written         | 50 questions, the placement exam     | no             |
| pro, tutor-affiliate (the tutor), and `practice` and `school` (Pro from a school or a tutor's code) | every question (level 7 too) | written + video | the placement exam and exams 1 to 20 | tutor: yes, 50 |
| cohort, private-10, private-20                                                                      | every question (level 7 too) | written + video | every exam                           | no             |

`practice` is the stored id of the Pro a school or a tutor's code gives (founder, 2026-12-22, in place of the
old Practice plan): the same questions and exams as Pro. The live workshops and the guarantee are
left out, and from a school the parent portal too (a tutor's code brings it, founder, 2026-12-31), each gated where it lives (`GIVEN_PRO` in offer.ts).

Core = the fixed set of 5,000 that Free reads (`quiz_questions.practice_plan`,
levels 1 to 6, never an exam question): `usesPracticeSet`, and the read caps the
difficulty at 6 too (`fetchCatalogQuestionPool`). Level 7 is only on mastery
plans (founder, 2026-11-13 and 2026-11-29). The legacy label "mastery" maps to 6. An unreadable difficulty counts as mastery. When a core plan's set has no
question for a skill, the practice set says the hardest questions come with Pro
(the "hardest" lock in `src/lib/portal/locks.ts`) instead of an empty set.

Exams: `fullLengthTestLimit` is how many of the numbered exams (taken in order)
the plan opens; the placement exam is outside it. The check is
`examsOnPlan` in `src/lib/exams/plan-exams.ts`, run where a sitting starts. An
exam already started can always be finished and reviewed.

Videos: there are none, and nothing on the site promises them (founder, 2026-12-22). The `video`
explanation type stays in the entitlements for when there are.

## API

```ts
import { getPlan, getUsage, canAccess, canSeeQuestion, difficultyRangeFor } from "@/lib/plans";

const plan = await getPlan(userId);
if (!canAccess(plan, "pool:mastery")) notFound();

// Free plan limits need usage. Skip the query on unlimited plans.
const usage = plan.entitlements.questionLimit === null ? undefined : await getUsage(userId);
if (!canAccess(plan, "question:new", usage)) redirect("/plans");
canSeeQuestion(plan, question.difficulty_level, usage, { alreadyAnswered });
fetchCatalogQuestionPool({ skillId, ...difficultyRangeFor(plan) });
explanationTypes(plan); // ["written"] or ["written", "video"]
```

Features: `pool:core`, `pool:mastery`, `explanations:written`,
`explanations:video`, `question:new`, `tutor-admin`. `question:new` answers
false on a limited plan when no usage is passed.

`@/lib/plans` reaches the database: import it from server code only. The pure
rules (`./access`, `./catalog`) are safe anywhere.

## Where access comes from

- `public.subscriptions` (Stripe): pro, tutor-affiliate. Active and trialing
  count; past_due ends Pro at once, and tutor-affiliate after 3 days
  (`tutorGraceEndsAt` in `src/lib/tutor-affiliate/rules.ts`). Pro's `billing_term` is
  `month`, `quarter` or `year`; `year` is one payment for 12 months that does not
  renew. `practice` is not sold (founder, 2026-12-20): it comes only from a grant
  (a school seat, a tutor's code, an admin), and a `practice` subscription row
  from before then is ignored.
- `public.plan_grants` (migration `20261108110000_plan_grants.sql`): one-time
  purchases, school seats, tutor-affiliate seats, admin grants. A grant counts
  when started, not expired and not revoked. A tutor-affiliate grant also needs
  its tutor's `tutor-affiliate` subscription to be active. A purchase grant also
  needs its SAT day not to be over yet: the Cohort's own SAT (`cohort-sat.ts`),
  or for Private hours the date `access-date.ts` works out from the ones the
  student saved.
- A user can hold several. Access is the union, and `plan.planId` is the most
  generous: free < practice (= school and affiliate students) < pro (= cohort,
  private, tutor-affiliate).
- The testing switch (`tester.ts`, table `public.tester_plans`; founder,
  2026-11-23): while the site lock is on (`SITE_PASSWORD` set), a student may
  pick Free, Pro, Cohort or Private (Private 10) in Settings, Plan, and
  `getPlan` returns exactly that plan, replacing everything above. With the lock
  off the table is ignored. `getActiveSubscription` (bookings, tutor times,
  class placement) leaves it out, so a picked plan never books a real tutor or
  joins a real class. Nothing here calls Stripe.

## Creating and revoking grants

```ts
// Stripe webhook, after a one-time payment. Safe to retry.
await recordPurchaseGrant({ userId, planId: "cohort", checkoutSessionId: session.id });

// School portal: Pro for each student. Pass the license end.
await grantPlan({ userId, planId: "practice", source: "school", sourceRef: licenseId, expiresAt });

// Tutor portal: a student redeems the code. Throws PlanGrantError when the
// tutor's subscription is not active or 50 students already hold a seat.
if (await canSponsorMore(tutorId)) {
  await grantPlan({
    userId: studentId,
    planId: "practice",
    source: "tutor-affiliate",
    sourceRef: redemptionId,
    sponsorUserId: tutorId,
  });
}
await canManageStudent(tutorId, studentId); // before showing progress or assigning work
await revokeGrant({ source: "tutor-affiliate", sourceRef: redemptionId, userId: studentId });
await revokeGrant({ grantId }); // refunds, admin removals
```

- Grants are idempotent on `(source, sourceRef, userId)`. Granting a revoked
  school, affiliate or admin grant again restores it. A revoked purchase (a
  refund) is never restored, so a late webhook retry cannot bring access back.
- The 50-seat cap is checked in `grantPlan`, not in the database. Two
  redemptions at the same instant could reach 51.

## Free usage

`getUsage` counts distinct question ids answered across skill practice
(`catalog_practice_sessions` / `catalog_practice_responses`), the earlier node
quizzes (`quiz_attempts` / `question_responses`) and the quiz runs
(`quiz_runs` / `quiz_run_responses`), in
`supabasePlanDataSource().answeredQuestionCount`. Among quiz runs only the
Daily 10, practice sets, Domain quizzes and time trials count
(`COUNTED_RUN_KINDS`): the free full-length test and the diagnostic do not use
up the 50 questions. A time trial counts every question it was handed in with,
answered or left blank: each one is graded and shown with its answer.

Work already begun can be finished after the questions run out (Pro ended in the middle of it):
today's Daily 10 with an answer in it, and a set, review or time trial that a wider plan started
(`src/lib/assembler/begun-run.ts`). Starting anything new still needs a question left.

The quiz flows read this through `src/lib/assembler/plan-gate.ts`.

## Decisions (2026-11-08)

- Cohort, Private 10 and Private 20 include Pro access.
- The tutor-affiliate subscriber gets Pro, plus tutor-admin rights over up to
  50 active students.
- Mastery = difficulty 6 and 7; core = 1 to 5.
- Effective access is the most generous active source.
- One-time purchases (cohort, private-10, private-20) open their plan until an
  SAT day is over in every time zone (12:00 UTC the next day,
  `purchase-access.ts`). The grant itself has no expiry.
  - The Cohort ends with its own SAT (founder, 2026-12-09): the latest of the
    SAT dates of the student's Cohort classes and of the programs their paid
    seats are for (`cohort-sat.ts`). So an old, finished class never cuts short a
    newer seat, and a move to a later class extends it. The date the student
    saves neither extends it nor cuts it short. Only when none is known does it
    follow the student's dates, as Private hours do.
  - A Cohort seat held with the deposit opens two weeks before its first class
    (founder, 2026-12-28), and one paid in full a month before it, on the same day
    of the month (founder, 2026-12-30), at the start of that day in Central: the class the
    student is in, else the cohort they paid for (`cohort-opening.ts`). It is
    worked out on each read, so a class that moves before then moves it. The
    moment is kept (`cohort_deposits.opens_at`), and a seat that has opened
    stays open even if its class moves after. Paid
    inside that time, it is open at once. With no class day settled it waits. A
    deposit whose installments are all paid opens as one paid in full does. Until then `getPlan` leaves the
    Cohort out and says when it opens (`cohortOpens`); a Pro plan, a trial or
    Private hours go on meanwhile (`checkout/pro-until-cohort.ts`). Only seats
    sold on these terms have a row (`cohort-deposits.ts`); every earlier seat is
    open from the start, and a deposit of 2026-12-28 to 30 opens at once when paid up.
    A Cohort student has their own study plan from the day the seat opens
    (`openedAt`) until the first class day, once the class has homework (`student/class-work.ts`).
  - Private 10 and Private 20 never end with an SAT while any of their hours
    are not yet held (founder, 2026-12-17: "they're going to get what they paid
    for"): unbooked, or booked for a session still to come. Once every hour is
    held, they end with the student's SAT date, by the next rule. With no date,
    access stays open. A revoked package still ends.
  - Which of the student's dates that is (founder, 2026-12-28: "One move, then
    ask us"): the one they had when they bought, or the first saved after it,
    then one move to a later date. A later one after that is saved and used
    everywhere else at once, but access keeps its date until the student's own
    tutor or an admin agrees (`access-date.ts`). An earlier date is always free
    and takes nothing back. Every change goes through `student/save-sat-date.ts`
    into `public.sat_date_moves`; a student with no row there keeps the date they
    have as their first. The yes is `student/keep-pro-open.ts`: on Today for the
    tutor and for the admin. The guarantee's claim window still follows the date
    on the account (`claim-window.ts`): it is about the test they take.
