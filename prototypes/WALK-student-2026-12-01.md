# Student walk, 2026-12-01

The whole student path, walked as a brand-new student in a real browser on a local copy: phone 390 first,
then iPad 820 and desktop 1440, dark and light. The full report, the raw log and about 400 screenshots are
outside the repository (they show real questions), in `Karman-Prep-walks-2026-12-01/student/`.

Counts: 0 blockers, 22 major (10 fixed here, 12 remain), about 37 minor (1 fixed here).

Timings come from a local dev server on the live database. They show which steps are slow, not the exact
number on karmanprep.com.

## Fixed on this branch

| What was wrong | Now | Re-walked |
| --- | --- | --- |
| Onboarding: with "No SAT yet" the goal wheel opened on 550 and saved it | opens on 1200 | yes |
| Exam result: two missed questions "cost" 429 points on a 200 section | a section's misses never cost more than it has left | yes, on a fresh exam |
| Daily challenge: 8 s to open and 8 s to grade | 0.25 s and about 2 s (the day's pick is kept ten minutes) | yes |
| The daily challenge used up Free's 100 questions | not counted | test; counter read as Free |
| Endless mode: the forward button said "Finish" after every answer | "Next" until the last heart is gone | yes |
| Progress called the placement exam "Full-length exam 1" | "Placement exam" | yes |
| Mistake Log listed an endless run as a skill set | "Endless mode" | yes |
| The streak read 0 in the evening after the challenge was done | one streak everywhere | yes |
| Keyboard: focus stayed behind an open quiz, about twenty Tabs from the first answer | focus moves into the quiz and comes back on exit; the page behind is out of reach | yes |

## Still open: needs the founder

1. Home on a phone: the cookie banner covers the hero's Start free button on a first visit.
2. Challenge end screen: serif heading, coins and flame land on the words, green outline, "1 of 1" on a
   two-question day.
3. Invite a parent opens the device's mail app. On a school Chromebook nothing opens. Send it from Karman,
   or show a link to copy?
4. The challenge's day turns over at 6 pm Central (midnight UTC). One day for everyone, or each student's own?
5. The browser's Back button in a quiz leaves the portal (answers are kept). Close the quiz, or ask first?

## Still open: speed

| Step | Measured locally |
| --- | --- |
| Portal home, every full load | 4.4 to 7.6 s of server time |
| Endless mode, Start on a whole section | 16.8 s (known) |
| Time trial, Start | 8.2 s |
| Checkout, Pay | about 11 s on "paying" |
| Skill set, Submit to Next | 5 to 6 s (2.2 s of grading, then the 3 s hold after a miss, which is by design) |

## Still open: already known

- The Library shows the whole bank's question count to a Free student.
- The Strategy quizzes tile does nothing.
- The placement exam, the challenge and the time trial are not in the Mistake Log.

## Minor (the full list is in the report)

Colored outlines on the exam card and on end-screen answer cards. "Put your phone away" on a phone. Exam
reload reopens on question 1. "Section" where the rules say "module". No busy state on the challenge's
Submit. Dots run under the Hint button on a phone. Word Line's Next word lands under the bottom bar. Reload
always returns to the Library home. Middle dots between facts on the skill page and the time trial start.
"No run yet" after a best endless run. The time trial's exit uses the exam's words. "0 skills improved" on
a day with 119 answers. Billing receipts shown to a student who never paid. A locked exam does nothing when
tapped. Small touch targets on the Mistake Log's question dots and on switches. Progress on desktop leaves
the lower half empty. The exam pages stay dark in the light look.

## Worked well

Offline in the middle of a quiz. Two tabs. Reduced motion. Reload in the exam keeps every answer. The exam's
weekday lock and countdown. Checkout to a paid screen with a test card. The Practice, Pro, Cohort and Private
menus. No sideways scroll on 31 portal screens at three sizes. No console errors from the product.

## Not walked

Real sign-up and sign-out (Clerk refuses localhost). Apple Pay. A real tutor, class, booking or chat (seen
empty). A real invite email. A real iPhone in Safari. A full-length exam beyond the placement exam.
