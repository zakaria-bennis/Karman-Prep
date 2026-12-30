# Sixteen questions to their place (December 30, 2026)

Each asks what a text says, suggests or supports. The exams have them after the evidence questions; the real SAT asks
them before. Each moves up inside its own module, to its place among the other details questions, easiest first, still
before the first evidence question. No other question changes its order.

**Applied to the live site on December 30, 2026, at 1:06 AM,** after the founder's yes: `check.sql` said `before` for all
16 modules, and `after` for all 16 once `apply.sql` had run. No question ids or text are kept here.

| Exam shown | Stored form | Reading and Writing | Question now | Question after |
| ---------- | ----------: | ------------------- | -----------: | -------------: |
| Exam 7     |           5 | Module 1            |           13 |              8 |
| Exam 8     |          17 | Easier Module 2     |           14 |             10 |
| Exam 9     |          19 | Module 1            |           16 |             11 |
| Exam 10    |           1 | Easier Module 2     |           14 |             11 |
| Exam 11    |          12 | Easier Module 2     |           13 |              9 |
| Exam 12    |           4 | Module 1            |           12 |              9 |
| Exam 14    |          20 | Module 1            |           13 |             10 |
| Exam 16    |          10 | Easier Module 2     |           13 |              9 |
| Exam 16    |          10 | Module 1            |           13 |              9 |
| Exam 17    |           2 | Easier Module 2     |           12 |              8 |
| Exam 17    |           2 | Harder Module 2     |           15 |              9 |
| Exam 17    |           2 | Module 1            |           14 |             11 |
| Exam 18    |           6 | Harder Module 2     |           15 |              9 |
| Exam 20    |          18 | Easier Module 2     |           14 |              9 |
| Exam 20    |          18 | Harder Module 2     |           14 |              8 |
| Placement  |          99 | Harder Module 2     |           12 |              6 |

How it was run, and how to take it back:

1. `check.sql` reads only. All 16 modules must say `before`.
2. `apply.sql` moves them, all or none. It stops by itself if any module is not as expected.
3. `check.sql` again: all 16 say `after`.
4. `undo.sql` puts the old order back, with the same guards.

Exams already begun keep the order they started with, and finished exams keep their own question numbers: both are
saved with the sitting (`src/lib/exams/plan.ts`, `exam_responses.position`).
