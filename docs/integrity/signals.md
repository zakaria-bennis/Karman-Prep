# Possible academic dishonesty detected

Rebuilt 2026-12-17 from the founder's notes of 2026-12-16: less to read, a plain title, the student's
name, short evidence, and "a reasonable expectation of cheating before we tell the tutor".

## The rule

**A tutor is told only when two different kinds of evidence, each one an honest student would show
less than once in a thousand times, appear across at least two sets or days, or when one kind is so
strong that chance is out of the question (under one in a million) and repeats in three sets on three
different days. Speed never stands alone, however often it repeats. A rise on hard questions, a second
device and copying only ever support.**

Speed needs a second kind beside it (founder, 2026-12-17) because a student shown the questions earlier
is fast for an honest reason.

The rule is `verdict()` in `src/lib/integrity/verdict.ts`; every number is in `RULES` in
`src/lib/integrity/signals.ts`.

## What the tutor sees

- On the student's page, at the top: **Possible academic dishonesty detected**, the student's name,
  at most three lines of evidence (number first, about ten words each), **See the questions** and
  **Not an issue**.
- **See the questions** opens every question behind each line: the set, the day, the question's
  opening words, right or wrong, and the time taken beside what it is compared with, in words ("At
  least 10s to read", "Off the page 40s", "After leaving the page", "Earlier hard question", a
  classmate's answer, alone or in an exam).
- **Not an issue** hides the card until evidence newer than what was dismissed comes in
  (`integrity_dismissals`, one row a student).
- On the Students roster the student's row says **Possible dishonesty**.

It is for the student's tutor and admins only. Students and parents never see it. Nothing changes a
grade, a level, a score, coins or access. The switch is off: `DISHONESTY_CHECK_ON` in
`src/lib/integrity/switch.ts`. While it is off nothing is read or written.

## The kinds of evidence

Counted from the last 30 days; the 30 before are read only for comparison. A hard question is level 5
to 7, an easy one 1 to 3. "Chance" is how often an honest student would show this much, worked out
from the student's own answers with room to spare.

| Kind                              | Family    | Found when                                                                                                      |
| --------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------- |
| Faster than reading               | timing    | 3 or more hard questions in one set right in less time than the words take to read at 12 words a second         |
| One fixed pace                    | timing    | 10 or more answers in one set, 90% within a fifth of the same quick time, 80% right                             |
| Right after leaving the page      | leaving   | Right far more often after 10 seconds or more off the page than when staying, at the same levels                |
| Changed to right after leaving    | leaving   | Wrong first choices changed to the right one after leaving, far more often than when staying                    |
| Hard right, easy wrong            | pattern   | In one skill, hard questions nearly all right while easy ones mostly go wrong                                   |
| Better alone than watched         | watched   | In one skill, hard questions far better alone than in a timed exam or a live session                            |
| Same wrong answers as a classmate | classmate | Shared misses with one classmate match far more than that wrong answer's popularity among all students explains |
| Rise on hard questions            | support   | A set of hard questions nearly all right after 20 mostly wrong                                                  |
| Two devices in turn               | support   | Twice or more, answers go to a second device and back within minutes                                            |
| Copies and screenshots, pastes    | support   | 3 or more questions copied or captured in each of two sets, or 3 typed answers pasted in                        |

Kinds in one family share an innocent cause, so they never count as two. The strong kinds that may
stand alone (three sets, three days) are both leaving kinds and the classmate. Faster than reading
never stands alone. On the card it says what was measured, for example "5 hard questions right in
under 3 seconds each".

## Innocent causes taken out first

- **Questions met before**: only the first time a question is met counts.
- **A hint open**: answers with a hint are left out.
- **Time trials**: racing on purpose, left out.
- **A live session going on** (a Private booking or the student's class): those answers are never
  evidence against the student; they are only the fair comparison for "better alone than watched".
- **Extra time set in Settings**: the student is not compared with timed work at all.
- **Dropped connection**: only the browser's own stopwatch is used for speed, never the server's time,
  which a resent answer can cut short. Answers with no browser record count for nothing but accuracy.
- **A slow device clock**: only durations are used, never the device's time of day.
- **Popular wrong answers**: two friends who fall for the same trap are judged against how often all
  students pick that wrong answer.
- **Review**: answers to questions already met (the Mistake Log, a redo) are left out as above.

Nothing new is recorded. Everything comes from `quiz_run_responses`, `quiz_response_signals`,
`exam_responses`, `bookings`, `sessions` and `student_settings`.

## Tested on simulated students

**These are simulations, not real students.** `src/lib/integrity/simulate.ts` writes 60 days of
answers for each kind of student below; `npx tsx scripts/dev/integrity-sim.ts 5000 1` runs them
(5,000 months of each honest kind, 1,250 of each cheat).

| Honest students                                 | False alarms per 1,000 student months  |
| ----------------------------------------------- | -------------------------------------- |
| Typical, fast reader, strong, steady improver   | 0                                      |
| Distracted, shared family devices, bad wifi     | 0                                      |
| Nervous in exams, copies notes                  | 0                                      |
| Careless on easy questions                      | 0.2                                    |
| Studies with a friend                           | 0.2                                    |
| All of the above (55,000 months)                | 0.04                                   |
| Saw the exact questions earlier, outside Karman | 1.2 (was 13.4 while speed stood alone) |

| Cheating students                                      | Caught                               |
| ------------------------------------------------------ | ------------------------------------ |
| Looks answers up in another tab                        | 68%                                  |
| Screenshots questions out                              | 44%                                  |
| Copies a classmate                                     | 38%                                  |
| Has the answer list                                    | 5% (was 80% while speed stood alone) |
| Cheats now and then (one hard question in four to ten) | 4%                                   |
| Asks a phone or a person, never leaves the page        | 0%                                   |

## What it misses, and where it can be wrong

It can never be foolproof.

- **A student who asks a phone, a person or an AI on another device and never leaves the page** looks
  like a strong student. Only "better alone than watched" can show it, and that needs exams or live
  sessions in the same skill, and a second kind besides.
- **Cheating now and then** stays under every bar on purpose.
- **A classmate copier who also copies right answers only** shows nothing: right answers agree anyway.
- **A student with the answer list who stays on the page** is fast and nothing else, and speed never
  stands alone, so most go untold (5% caught, against 80% when speed stood alone). That is the price
  of not telling on a student who saw the questions earlier.
- **A student shown the exact questions earlier** (on a tutor's screen, in class, from a friend's
  photo) looks like someone with the answer list. It now needs a second kind besides speed, so it is
  flagged 1.2 times in 1,000 months, down from 13.4. The tutor knows when they showed questions;
  "Not an issue" is for this.
- The simulated students behave as written in `simulate.ts`. Real students will do things it does not
  imagine, so the rates above are a floor on what to expect, not a promise. Check the first real
  months by hand before trusting it.

## Where it lives

- `src/lib/integrity/signals.ts`: the kinds, pure. `verdict.ts`: the rule. Tests beside each.
- `src/lib/integrity/load.ts` and `classmates.ts`: read one student's answers (service role, read
  only).
- `src/app/tutor/_portal/dishonesty-actions.ts`: checks the tutor teaches the student; classmates are
  compared only for the tutor who leads the class.
- `src/app/tutor/_portal/Dishonesty.tsx`: the card and "See the questions".
- `supabase/migrations/20261217060000_integrity_dismissals.sql`: "Not an issue".
- `scripts/dev/seed-dishonesty.sql`: made-up answers that meet the bar, for a local or CI database.

## For the privacy policy

No new field is recorded. The policy still owes the cover for what `quiz_response_signals` already
keeps, and should say that a student's tutor may be told of patterns drawn from it, including, for a
class, that two classmates gave the same wrong answers.
