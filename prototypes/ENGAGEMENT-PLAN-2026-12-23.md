# Engagement plan: the 80 changes, in small steps

Started 2026-12-23. The full list, with why each one is there, is the founder's private page "Karman
engagement list". This file says the order, what is decided, and where each step stands.

## The rule that comes first (founder, 2026-12-23)

Karman is SAT prep. Raising scores comes first at all costs. Do as many of the 80 as possible around that.
Before a change that could weaken practice, exam realism, scoring or the study plan, stop and ask him.

So each item is checked with one question: **does it get the student to more of the right SAT work, or only to
more time in Karman?** If it is only time, or if it could cost accuracy, it waits for his word.

## Two versions

- **Without:** branch `claude/engagement-before`. `main` with pull requests 707, 708, 710 and 659.
- **With:** branch `claude/engagement`, built on top of it.

Nothing here is merged or deployed until he says so.

## What he decided

- **One streak.** One finished task a day keeps it: a Daily 10, a set, a lesson, a pack of cards or the
  Challenge (8). The Pro guarantee still counts full Daily 10s on its own.
- **The Challenge comes right after the Daily 10.** No pop-up before Today (35). Its city scene stays.
- **Challenge first, even after mistakes.** It is the big button after every Daily 10; Review mistakes stays
  beside it, smaller.
- **The Daily 10 keeps its start card.** Two taps (25 is a no).

## The steps

One step at a time: build it, test it, show him before and after, then ask what the next one needs.

| Step | What it is | Items | Where it stands |
| --- | --- | --- | --- |
| 1 | Broken things that stop a student who wanted to go on | 1, 3, 4, 5, 9, 36, 37 | Built |
| 2 | The path: every ending names the next task, always on the screen | 33, 34, 35, 40, 24 | Built |
| 3 | One streak | 8, 26, 27 | Next. Rule decided; 27 needs his word |
| 4 | One big Start on the phone | 23, 38, 39, 32, 41 | Needs his pick from pictures |
| 5 | The Mistake Log and exams lead somewhere | 56, 57, 58, 59, 51 | |
| 6 | The other dead ends | 54, 55, 60 to 68 | |
| 7 | What Karman knows about them | 70, 71, 72, 77, 75, 76 | 72, 75, 76 need his word |
| 8 | Characters and rewards | 6, 7, 44 to 50, 52, 53, 73, 74, 28 | 44, 45, 47, 49, 53, 73, 74 need his word |
| 9 | Emails and reminders | 2, 10 to 22 | 12, 13, 18 need his word |
| 10 | Sign-up | 29, 30, 31 | 29, 30 need his word |
| 11 | Measure it | 79, 80 | |
| 12 | Endless hearts and friends | 69, 78 | Both need his word |

42 and 43 stay as they are: both would cost the student a tap or accuracy.

## What step 2 does

- **33.** Every ending's big button is the next thing on Today's list, by name: `nextTask.ts` keeps the order
  (Daily 10, Challenge, then the plan). A tough set is the exception: its lesson comes first. When the day is
  done, or for a student with no list, an ending offers its own steps as before.
- **34.** On a phone that button stays at the foot of the screen; on a computer it is right under the answers.
  Done is a small X.
- **35.** The Challenge never opens by itself. Its card waits on Today, and in the Library's corner for
  students whose home is the Library.
- **40.** A perfect set with nothing left that day offers the skill to work on next.
- **24.** On a study plan the full-length exam sits under the day's tasks, and moves to the top on the day it is
  due. It is never hidden or locked. Class and 1:1 students keep it at the top.

## Items to weigh against SAT prep before building

- **27, a two-minute day.** Three questions must never stand in for the day's plan.
- **44, 45, 53, surprise rewards.** Never inside a quiz, and never for speed or guessing.
- **69, a heart back in Endless.** Only by getting a missed question right.
- **72, "too easy" and "too hard".** It may nudge the plan. It must not let a student skip a weak skill.
- **28, coins for right answers.** Not for a set left on purpose, so finishing still pays more.
