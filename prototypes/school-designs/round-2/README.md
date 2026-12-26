# School portal, Today: one thing to teach (round 2, 2026-12-26)

Made-up class, made-up questions. The page is `/dev/school?week=shared | spread | scattered | small | fresh`.

| Picture | What the teacher sees |
| --- | --- |
| a | A skill many miss, with one shared mistake |
| b | A skill many miss, no shared mistake; too many quiet students to name, so they share one row |
| c | The usual week: nothing for the whole class |
| d | A class of 6 |
| e | A new class without practice |

`-question` is what "See a question" opens. `-day` is the day look.

## Proposed rules

- **A student misses a skill** as the portal already counts it: at least 4 tries in 14 days, under half right.
- **A lesson for the class:** at least one in three students miss the skill, and at least 3 students. That is
  3 of 6, 4 of 12, 8 of 24, 10 of 30. A lesson costs everyone's time, so fewer than one in three is better
  served by each student's own Daily 10; and two students are a talk, not a lesson. Most missed skill wins.
- **A shared mistake:** on one homework question, at least 3 students and at least half of all who missed it
  picked the same wrong answer. Else no mistake is named.
- **Needs you:** at most 4 rows. Quiet is 7 days without practice. Slipping is 20 points or more down from last
  week, with at least 20 answers in both weeks. When they do not fit, the quiet ones become one row.

## What limits it

- The portal shows a teacher the answers to assigned homework only; a student's own practice stays theirs
  (`src/lib/school/review.ts`). So a shared mistake can only come from homework. In week b the question is an
  example from the bank, without how many picked what.
- "Show on the board", "Nudge", "See work" and the homework rows are drawings here. "Assign practice" opens the
  real sheet.
