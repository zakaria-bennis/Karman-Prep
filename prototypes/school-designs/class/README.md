# One class at a glance (2026-12-26)

Built as `/school/classes/<class>`. The founder picked the third of three drawings, "the groups". The other two, one line
over the weeks and one list, are in the history of this folder. The pictures here are the real page, on made-up students:
`-computer` at night, `-phone` by day; `one-student` and `one-area` are what one press opens.

Two questions, answered in seconds: how is my class doing, and how is each student doing. A headline says it, then every
student stands by name in a group. Practice, Homework and Skills move the same names into other groups.

## Rules

- **Moved up** is 30 points or more, **went down** is 30 or more the other way. Less is "about the same": two exams of
  one student differ that much by chance.
- A student with one exam has no score yet ("1 of 2 exams taken"). A class without scores opens on Practice.
- **An area** is strong from 65% of the way to Gold on its skills, weak under 35%, coming along between. Until half
  of its skill levels are started it says "Too early to say", not "Weak".
  A skill nobody there has answered yet is left out of the count, so a skill new to the list never makes an area look
  weaker.
  A skill is started once a student has tried it: Bronze takes three right in a row, and a class that
  tries and does not get there is weak, not early.
- **The predicted score** is the student's own: teacher and student read it by one rule (`src/lib/portal/predicted.ts`),
  none before 2 exams, then the latest. The class average holds only students with a score, in tens.
- **Homework** is the class's one that is due next, else the last one.
- The groups and the words: `src/lib/school/glance.ts`.

## What it does not show

A student's own practice answers stay the student's (`src/lib/school/review.ts`): here they are only counts, days and
levels. The score's way over the weeks is not drawn, and the levels have no history in the database, so "skills gained
since September" cannot be.
