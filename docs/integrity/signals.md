# Possible academic dishonesty detected

Rebuilt 2026-12-17 from the founder's notes of 2026-12-16: less to read, a plain title, the student's
name, short evidence, and "a reasonable expectation of cheating before we tell the tutor".

## The rule

**A tutor is told only when two different kinds of evidence, each one an honest student would show
less than once in a thousand times, appear across at least two sets or days, and one of them is
leaving the page; or when leaving the page is so strong that chance is out of the question (under one
in a million) and repeats in three sets on three different days. Speed, the hard and easy split and
"better alone than watched" never decide it together. Matching a classmate, a rise on hard questions,
a second device and copying only ever support.**

Why (founder and review, 2026-12-17): a student who knows the questions already, from class or from
official tests practiced elsewhere, is fast, right on hard questions while easy ones still slip, and
better alone than in an exam that holds other questions. All three follow from one honest cause, so
none of them may be the deciding second kind. In the simulation, letting "better alone than watched"
count as direct still flagged those students 1.2 to 1.8 times in 1,000 months; leaving the page alone
as direct flags none. Friends and siblings share wrong answers honestly, so the classmate check only
supports.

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
- **Not an issue** hides the card for the person who pressed it, until evidence newer than what they
  dismissed comes in. Another tutor and every admin still see it, and an admin's card says who
  pressed **Not an issue** and when (`integrity_dismissals`, one row a dismissal, never
  overwritten).
- On the Students roster the student's row says **Possible dishonesty**. The roster never runs the
  check: it reads each student's saved result, all in one query.

## Saved results

Each student has one saved result (`integrity_results`): flagged or not, the kinds and questions
behind a flag, the newest evidence, the newest answer it saw, the rule version and when it was made.

- **Made** when a tutor or admin opens the student and answers came in since (or the result was
  flagged, as the card needs its questions), and by a nightly job: every 2 minutes from 07:00 to
  09:00 UTC, on the existing 2-minute cron, after its failed-email retries, at most 6 checks and
  15 seconds a run; the cron stops waiting for it at 20 seconds, so a database call that never
  answers cannot hold up the emails. The job looks
  only at students with a set or exam started in the last two days, skips anyone looked at in the
  last 20 hours, and only notes the time for students with no new answers. It keeps no state of its
  own, so a run cut short is picked up by the next.
- **Shows nothing** when it is older than the 30 days shown, when its newest evidence is, or when
  the rules have changed since it was made (`RULE_VERSION` in `saved.ts`, raised with every rule
  change), or when no check has confirmed it in two days (the job checks every flagged result
  again each night).
- **A failed check** saves nothing and shows nothing. Each check first notes that it begins, before
  it reads anything, and a result shows only if it was saved after the last check began, so a
  check that fails needs no second write to hide the old result. If the note itself cannot be
  written, no check runs. A result is written whole, in one go, only after its check has finished.
- **"Not an issue"** works on it per person, as on the card.
- **While the switch is off** the job does nothing, and nothing is read or saved.

Every read the check makes fails closed (`reads.ts`): a read that fails, or comes back cut at the
database's 1,000 rows, means no alert for that student this time, never "nothing found", since a lost
row could be the one that excuses them. Long reads go a page at a time to the end.

It is for the student's own Karman tutor and admins only. Outside tutors on the affiliate plan do not
see it (one line, `SEES_ALERT` in `dishonesty-actions.ts`). Students and parents never see it. Nothing changes a
grade, a level, a score, coins or access. The switch, `DISHONESTY_CHECK_ON` in
`src/lib/integrity/switch.ts`, is on since 2026-12-17 (the founder's decision), before the first real
students: check the first real alerts by hand. While it is off nothing is read or written.

## The kinds of evidence

Counted from the last 30 days; the 30 before are read only for comparison. A hard question is level 5
to 7, an easy one 1 to 3. "Chance" is how often an honest student would show this much, worked out
from the student's own answers with room to spare.

| Kind                              | Family  | Found when                                                                                                      |
| --------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------- |
| Faster than reading               | timing  | 3 or more hard questions in one set right in less time than the words take to read at 12 words a second         |
| One fixed pace                    | timing  | 10 or more answers in one set, 90% within a fifth of the same quick time, 80% right                             |
| Right after leaving the page      | leaving | Right far more often after 10 seconds or more off the page than when staying, at the same levels                |
| Changed to right after leaving    | leaving | Wrong first choices changed to the right one after leaving, far more often than when staying                    |
| Hard right, easy wrong            | pattern | In one skill, hard questions nearly all right while easy ones mostly go wrong                                   |
| Better alone than watched         | watched | In one skill, hard questions far better alone than in a timed exam or a live session                            |
| Same wrong answers as a classmate | support | Shared misses with one classmate match far more than that wrong answer's popularity among all students explains |
| Rise on hard questions            | support | A set of hard questions nearly all right after 20 mostly wrong                                                  |
| Two devices in turn               | support | Twice or more, answers go to a second device and back within minutes                                            |
| Copies and screenshots, pastes    | support | 3 or more questions copied or captured in each of two sets, or 3 typed answers pasted in                        |

Kinds in one family share an innocent cause, so they never count as two. Only the two leaving kinds
may stand alone (three sets, three days). Faster than reading never stands alone. Classmates who share
a parent account (brothers and sisters) are never compared. On the card it says what was measured, for example "5 hard questions right in
under 3 seconds each".

## Innocent causes taken out first

- **Questions met before**: only the first time a question is met counts, across the student's whole
  history on Karman, not only the 60 days read, and in every place an answer is kept: practice sets,
  Daily 10s, Domain quizzes, full tests, time trials and homework runs (`quiz_run_responses`), exams
  (`exam_responses`), the older skill practice (`catalog_practice_responses`), the older lesson
  quizzes (`question_responses`) and the daily challenge (`daily_challenge_answers`). Homework tables
  hold assignments, not answers. One lookup per 150 questions in the window, read to the end a page
  of 1,000 at a time (`met-before.ts`).
- **Released official tests**: the bank records only whether a question is original or generated, not
  which originals come from a released official test, so these cannot be left out yet. A note in
  `load.ts` marks where to add it when the bank records it.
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
| Careless on easy questions                      | 0 (was 0.2)                            |
| Studies with a friend                           | 0 (was 0.2)                            |
| Siblings who study together                     | 0                                      |
| Saw the exact questions earlier, outside Karman | 0 (was 1.2, and 13.4 before that)      |
| Practiced the official tests elsewhere          | 0 (1.8 if "watched" counted as direct) |
| All of the above (70,000 months)                | 0                                      |

| Cheating students                                      | Caught                               |
| ------------------------------------------------------ | ------------------------------------ |
| Looks answers up in another tab                        | 68%                                  |
| Screenshots questions out                              | 44%                                  |
| Has the answer list                                    | 0% (was 5%, and 80% before that)     |
| Copies a classmate                                     | 0% (was 38%: the classmate supports) |
| Cheats now and then (one hard question in four to ten) | 4%                                   |
| Asks a phone or a person, never leaves the page        | 0%                                   |

## What it misses, and where it can be wrong

It can never be foolproof.

- **A student who asks a phone, a person or an AI on another device and never leaves the page** looks
  like a strong student. Only "better alone than watched" can show it, and that needs exams or live
  sessions in the same skill, and a second kind besides.
- **Cheating now and then** stays under every bar on purpose.
- **A classmate copier who also copies right answers only** shows nothing: right answers agree anyway.
- **A student with the answer list who stays on the page** is fast and nothing else, so goes untold.
  That is the price of never telling on a student who knows the questions honestly.
- **A classmate copier** goes untold unless they also leave the page: shared wrong answers only
  support, because friends and siblings share them honestly.
- **A student shown the exact questions earlier** (on a tutor's screen, in class, from a friend's
  photo, an official test practiced elsewhere) looks like someone with the answer list. Without
  leaving the page they are never told on; "Not an issue" covers anything left.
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
- `src/lib/integrity/saved.ts`: one saved result per student; the card, the roster and "Not an
  issue" work on it. `job.ts`: the nightly job that keeps it fresh.
- `supabase/migrations/20261217060000_integrity.sql`: `integrity_results` (one saved result a
  student) and `integrity_dismissals` ("Not an issue", one row a dismissal; a trigger refuses any
  change to a row).
- `scripts/dev/seed-dishonesty.sql`: made-up answers that meet the bar, for a local or CI database.

## For the privacy policy

No new field is recorded about what a student does; the saved results are drawn from what is
already kept. The policy still owes the cover for what `quiz_response_signals` already
keeps, and should say that a student's tutor may be told of patterns drawn from it, including, for a
class, that two classmates gave the same wrong answers.
