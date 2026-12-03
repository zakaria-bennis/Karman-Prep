# School portal plan (2026-11-30, overnight)

Rebuilt from scratch on the student portal's world: the live lit landscape behind, the same glass,
fonts, springs and sounds. The old `/school` screens (painted `PortalShell`, `SchoolShell`, `FreeYear`)
are deleted in the same change. Nobody was asked: the founder waived mockups for tonight.

## Who uses it

- **A teacher** with up to five classes and no time. From the research
  (`prototypes/portal-pain-points-2026-11-17.md`, Teachers): "I cannot see what my students actually
  did", "too much data, and it does not say what to do next", "not another tool", "half my class
  cannot get in".
- **A school admin or counselor.** From the research (School buyers): "paid for and never used",
  "cannot prove it worked", training and rostering pain, stricter renewals.

## Their top jobs, in order

1. Teacher: in ten seconds, who practiced, who is stuck and on what (Today).
2. Teacher: assign the right practice in three taps, with the next assignment suggested (Assign sheet).
3. Teacher: see whether it was done, and nudge who has not (Homework).
4. Teacher: get a class in with one code or link, shown big on the board (Board).
5. Admin: teachers in and out, a class handed to a teacher (Teachers).
6. Admin: proof of use and results for a principal (School, and the printable report).
7. Admin: seats and the yearly bill, which follows the real seat count (Billing).

## Menu

Teacher: Today, Classes, Homework. Admin adds School, Teachers, Billing. Phone bar: up to five
pictures; the admin's Teachers and Billing open from School. Account menu from the avatar: light or
dark, sign out.

## Screens, one job each

| Route | Job | Data |
| --- | --- | --- |
| `/school` Today | Who practiced, who is stuck on what, what is due, across my classes | seats, practice answers (`loadPracticeActivity`), assignments |
| `/school/classes` Classes | Every class at a glance; make a class | classes, seats, this week's practice |
| `/school/classes/[id]` Class | The skill map of the 72 with the suggested assignment, students grouped by need, homework, join code | as above, per class, levels via the student portal's bridge |
| `/school/homework` Homework | Every assignment and how many finished; assign | `school_assignments`, completion rules in `homework.ts` |
| `/school/homework/[id]` Assignment | Who finished, who has not, nudge the rest; a live board for a full-length test | completion, `exam_sittings` |
| `/school/overview` School | Use and results for a principal: active students by week, practice volume, exam scores by month, each class | all seats of the school |
| `/school/teachers` Teachers | Invite by email, remove, hand a class over | `school_members`, new `school_invites` |
| `/school/billing` Billing | Free year, seats, the yearly bill, renewal | `schools`, Stripe test mode |
| `/school/board/[id]` Board | Projector: join code huge, then the live test board | as Class |
| `/school/report/[id]` Report | One printable page for a principal or parents' night | as Class |

## What makes it the best

- A heat map of the 72 skills per class that names the weakest skill and assigns it in one tap.
- Students sorted by need (stuck, not practicing, on track), each with the skill they are stuck on.
- Homework that reports back by itself (no grading), with one-tap nudges by email to whoever has not
  finished, at most one a day per student.
- A test day: assign a full-length test and project the live board (not started, in progress,
  finished, score), refreshing by itself.
- A projector join screen: code and link huge, no sign-in maze.
- A principal's page and a printable class report: proof of use and results.
- Billing that is honest: once a year, for the seats really used, counted before each renewal.

## Next, not tonight

CSV roster import and Clever or ClassLink sign-on; score bands from PSAT reports; parent letters;
teacher training videos; question-level class review of a full-length test.
