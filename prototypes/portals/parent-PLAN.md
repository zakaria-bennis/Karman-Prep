# Parent portal: the plan (2026-11-29 night)

Built from scratch in the student portal's own world: the live landscape behind, the same glass, rail,
phone bar, fonts, springs and sounds (imported from `src/app/dashboard/student/_portal/`, not copied).

## Who and what they need (from `prototypes/portal-pain-points-2026-11-17.md`)

A parent who paid, on a phone, wants three answers in ten seconds: **is my child practicing, is it
working, is my money safe?** The research ranks the pains: nobody told them it was not working; the
guarantee's conditions were a surprise; billing surprises; silence after paying; late or empty feedback.
They ask for a recap after every session, one weekly summary, early warnings, and a person. They did
**not** ask for more charts.

## Menu

| Item | Who sees it | One job |
|---|---|---|
| Home | everyone | The plain answer: this week in three lines, the guarantee's state, the next session, the tutor's last note |
| Progress | everyone | Predicted score over time against the target, exams in plain words, skills by level, practice days |
| Guarantee | Cohort, Private | Each requirement, met or what is missing, warned early; what the family gets at each result |
| Chat | Cohort, Private | Tutor notes and the student's tutor chat (read only); write to the tutor |
| Schedule | Private | Next session on a living painted photo, hours left, sessions; ask to book or move |
| Account (profile) | everyone | Billing and receipts, students and other parents, the daily email and alerts, light or dark |

More than one child: a switch at the top of every page (the child's name in a glass pill); the choice is
in the address (`?child=`), so a link opens the right child.

No linked student: one beautiful page to link one (send your student a link, or type their code).

## Data (all real, read on the server)

- The child's own portal data, read by the student portal's loader (`loadPortalData` via
  `studentContextFor`), so the parent sees the same numbers the student sees. It is cut down to a
  parent's view on the server (`src/lib/parent/view.ts`): no answers, no questions, no Mistake Log.
- Tutor notes (`parent_session_notes`), the team thread (`family_messages`), the tutor chat
  (`direct_messages` between the child and their tutor, text only; shared questions and photos are named,
  never shown).
- Sessions and attendance (`bookings`, cohort `sessions`), homework, exams: the guarantee tracker is a
  pure function (`src/lib/parent/promise.ts`, tested).
- Billing: the plan (`getPlan`), Stripe payments with receipts (listed live from Stripe for the
  family's customer), Private hours from the Schedule's own ledger.
- Settings: the existing daily-email time, alerts, invites and links (`src/lib/parent/*`, unchanged).

## What makes it stand out

1. **The week in three lines** at the top of Home: practice, score, homework, written like a person.
2. **A guarantee tracker that warns early**: each requirement with its count, and exactly what is missing
   this week. The refund is shown as real and earned.
3. **One tap to the tutor** from Home and Chat; **one tap to ask for a session** on Schedule.
4. **The next session on a living painted photograph** (the Schedule's own scenes).
5. **Every child in one tap.**

## Next (not tonight)

A cheer the parent sends that the student sees; booking and moving directly against the tutor's
calendar for parents (tonight a request goes to the team); celebrating a level-up together; colleges a
score reaches (no data source yet); the join-a-parent invite page in the new look.
