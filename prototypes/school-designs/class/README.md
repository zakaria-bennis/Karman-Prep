# One class at a glance: three designs (2026-12-26)

Two questions, answered in seconds: how is my class doing, and how is each student doing. The page takes the place
of today's class page (`/school/classes/<class>`); Classes leads there, so the menu stays as it is. Nothing is
built yet: this is `/dev/school/class?look=line | list | groups&class=full | six | fresh`, on made-up students.

| Design | In one line |
| --- | --- |
| 1, the line | The class's score as one line over the weeks. Each student is a thin line behind it. A name lights its own line. |
| 2, the list | One list. Each row shows where a student began and where they are now, practice this week and the last homework. The class is the first row. The headings sort it. |
| 3, the groups | A headline, then every student by name, standing in groups: moved up, about the same, went down. Practice, Homework and Skills move the same names into other groups. |

Pictures: `-computer` is the whole page, `-computer-window` is what fits in one window of 1440 by 900, `-phone` the
whole page on a phone. `-class-of-6`, `-new-class` (one week, no exam) and `-day` are the other cases. `-one-student`
and `-one-area` are what one press opens; they are the same in all three.

## The pick: 3, the groups

It is the only one that needs no scrolling on a computer with 24 students, and no chart to learn: the biggest group
is the answer. The students who need a look are a short list with names. What it gives up is the history: it says "+80
since September" but does not draw the way there. If that is missed, the line of design 1 can open from that sentence.

Design 2 says the most in one place, and is the longest. Design 1 shows the class best and single students least.

## Which numbers exist

| Number | Today |
| --- | --- |
| Days and questions practiced this week | The portal has it |
| Who finished a homework | The portal has it |
| Each student's score on each full-length exam | The portal has it |
| Each student's level on each of the 72 skills | The portal has it |
| Predicted score | To work out, by the rule of the student's own Progress page: none before 2 exams, then the latest. The school reads only full-length exams from the forms; Progress also counts older ones, so both must read the same list |
| Change since the first exam; how many moved up | To work out, from the same exams |
| Class average, and its line over the weeks | To work out. Always the same students from start to end, so a new student never moves the line. Rounded to ten |
| An area as strong, coming along or weak | To work out from the levels: the way to Proficient on its skills, 65% and more is strong, under 35% is weak |

Rules drawn here, open to change:

- **Moved up** is 30 points or more, **went down** is 30 or more the other way. Less is "about the same": two exams of
  one student differ that much by chance.
- A student with one exam has no score yet ("1 of 2 exams taken"). A class without scores opens on Practice.
- In a new class an area says "Too early to say", not "Weak".

## What it does not show

A student's own practice answers stay the student's (`src/lib/school/review.ts`): here they are only counts, days and
levels. There is no list of mistakes and no square to decode. The levels have no history in the database, so "skills
gained since September" cannot be drawn.

Settings is a drawing here. Assign opens the real sheet.
