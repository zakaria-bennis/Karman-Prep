# The student profile: design

Status: approved by the founder, 2026-12-22 ("Build student profile"). Pieces 1 to 4 are built in
`src/lib/student-profile/`; the plan reads them through `src/lib/study-plan/read.ts`.

**Not built yet:**

- the trap tag on every wrong choice (piece 5), which writes to the live bank, so trap habits are not read;
- new kinds of task for some habits: fading late in a sitting, leaving blanks, repeating one typed slip, and
  check questions inside the Daily 10. The profile finds the first three; the plan gives no special work for
  them yet;
- which kind of work helps each student most.

**Built differently:** the profile is worked out from the answers each time the plan is made, so it is never out
of date and needs no table of its own. Reading time is judged as a share of the usual time for a question like
it, not by counting its words. "How well it does" is `npx tsx scripts/study-plan/profile.ts`: made-up students
only, since there are no real ones.

He asked for an algorithm that knows whether a student falls for the questions' traps, how they pace
themselves, how they change answers, and when they guess, on multiple choice and on typed answers, whether or
not time is running out. All of it should become one profile, and the profile should write the study plan.

## The idea

Today the plan counts right and wrong. But two students can both score 60% on a skill for opposite reasons.
So the plan should ask a better question about every answer: **what most likely happened?**

It works in three layers: each answer gets a story, the stories make a picture of each skill, and the skills
make a picture of the student. The plan reads the last two.

## Layer 1: what happened on this question

Every answer gets a likelihood for each story, never one hard label. They add up to 100%.

| Story                | What points to it                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **Knew it**          | Right, one steady pick, a normal time for this student, usually right at this difficulty                                  |
| **Slip**             | Wrong on something they nearly always get right; a typed answer one small step away                                       |
| **Fell for a trap**  | Picked the choice built from a known mistake, took real time, and did not hesitate                                        |
| **Doesn't know it**  | Took real time and still missed; wrong in different ways each time; crossed out the right answer                          |
| **Narrowed it down** | Crossed out one or two choices, went back and forth between the rest, then picked                                         |
| **Guessed**          | Answered faster than the question can be read; or a long wait, then a sudden pick; several choices tried in a few seconds |
| **Ran out of time**  | Little time left for the questions left; the last few answers all very quick, or blank                                    |

A right answer is not proof. With four choices, a blind guess is right one time in four; after crossing out
two, one time in two. So a right answer that looks like a guess counts for little, and one that looks known
counts in full.

### Traps

Each lesson already names its traps: 215 of them over the 72 skills ("Diameter for radius", "Too extreme",
"Half right"). Tag every wrong choice in the bank with the trap it was built from, and a miss says _which_
mistake it was. Three more signs come from the path, not just the final answer:

- Picked the trap, then fixed it: tempted, but caught it.
- Crossed the trap out: they saw it coming. That is a good sign.
- Crossed out the right answer: a real misunderstanding, stronger than an ordinary miss.

Popular wrong choices are popular with everyone. A trap counts as a habit only when this student picks it more
than chance, and later more than other students do.

### Typed answers

A typed answer is almost never right by luck, so a right one is the strongest proof of knowing. A wrong one is
compared with the mistakes that are easy to make:

- the sign flipped, the fraction upside down, double or half, off by one, a percent for a decimal, rounded
  too soon: a **slip** or a named trap;
- the value of _x_ when the question asked for _2x + 1_, or another step on the way: **answered the wrong
  question**;
- a number copied from the question, or 0, 1 or 2 typed quickly with no working time: a **guess**;
- left blank, or typed in the last seconds: **ran out of time**, or gave up if there was time left.

### Being fair about speed

Fast is not the same as guessing: strong students are fast. So speed is judged three ways at once: how long
the question takes to read, how long questions like it usually take, and how fast this student usually is.
Then their own record settles it. If their very quick answers are right about a quarter of the time, they are
guesses. If they are right nine times in ten, they are knowledge.

Time away from the page, and long stretches with no movement, are left out of the pace.

## Layer 2: each skill

For each of the 72 skills:

- **How well they know it**, with how sure we are. Recent answers count more, hard ones say more, likely
  guesses say little.
- **Why they miss it**: the share of misses from each story.
- **Their main trap** on it, if one stands out.
- **Pace**: against the SAT's time and against themselves.
- **Fading**: how fast they lose it when they leave it alone.
- **What sits under it**: when several weak skills lean on the same simpler skill, that one is the real
  problem.

"Not sure yet" is an allowed answer. It leads to a few check questions, not to a lesson they may not need.

## Layer 3: the student

- **Trap habits across skills.** The 215 traps fall into about ten families: wrong quantity, lost sign, half
  right, too extreme, right topic but wrong claim, and so on. A habit seen in five skills matters more than
  five separate misses.
- **Changing answers**: how often a change helps and how often it hurts. Only a student whose changes hurt is
  told to trust the first pick.
- **Pacing in an exam**: where the minutes go, which skills eat them, and whether they skip and return.
- **Stamina**: whether they miss more late in a module than early, on questions equally hard.
- **Guessing**: how often, on what, and whether it is from not knowing, not trying or no time.
- **Leaving blanks**: the SAT takes nothing off for a wrong answer, so a blank is always a point given away.
- **What works for them**: whether lessons, sets, time trials or cards have moved their skills most.

### Seeing it before it happens

Before each question the profile predicts the chance they get it right, and how long they will take. In an
exam it also predicts, from the pace so far, how many questions will be left when time runs out. This gives
the plan an early warning: "will run out of time in Math module 2" is known before the next practice test,
from their timed work.

## What the plan does with it

| What the profile says                   | What the plan assigns                                                 |
| --------------------------------------- | --------------------------------------------------------------------- |
| Doesn't know it                         | The lesson, then an easier set                                        |
| Several weak skills share a simpler one | The simpler one first                                                 |
| One trap keeps catching them            | The lesson, then a set full of questions with that trap               |
| The same trap family in many skills     | A mixed set built around that family                                  |
| Slips                                   | No lesson. A short mixed set where only accuracy counts               |
| Guesses often, even when right          | Treated as not known yet: lesson and check questions                  |
| Knows it, slow                          | A time trial                                                          |
| Fine alone, falls apart when timed      | A time trial on skills they know, Level 1 first                       |
| One kind of question eats the clock     | A time trial on that skill, plus practice at skipping and coming back |
| Fades late in a module                  | Longer mixed sets, then a full practice test                          |
| Changes hurt                            | A set that asks for a reason before changing an answer                |
| Leaves blanks                           | A last-two-minutes habit: fill every blank                            |
| Used to know it                         | A short review, sooner next time                                      |
| Not sure yet                            | Three or four check questions inside the Daily 10                     |

His earlier choices stay: most points first, three or four focus skills a week, the plateau rules, and Endless
as an extra. The list still says only what each task is.

## Keeping it honest

- **It is tested on made-up students first.** Each is given a hidden problem (a trap habit, guessing, a slow
  pace, poor stamina, a mix), and we count how often the profile finds it, and how often it names a problem
  that is not there. The seven made-up students we have become a few hundred.
- **It checks itself on real ones.** Every prediction is compared with what happened. If it says 80%, it
  should be right eight times in ten.
- **It checks the plan too.** If the task it chose did not help, it tries another kind.
- **One bad day never makes a label.** A habit needs several questions on at least two days, and it fades when
  the student stops doing it.
- **It never accuses.** Students do not see "you guessed". The cheating checks in `src/lib/integrity/` stay
  separate and share no verdicts.
- With no real students yet, every starting number is an estimate. They are replaced as answers come in.

## What must be made

| Piece                                                                               | Touches live data?                                       |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 1. The stories, the skill and student pictures, and the made-up students            | No                                                       |
| 2. The plan reads the profile instead of today's simpler reading (`read.ts`)        | One database change, when the pull request merges        |
| 3. Practice tests keep the path too (every pick, cross-outs), as quizzes already do | One database change, when the pull request merges        |
| 4. Typed-answer mistakes worked out from the right answer                           | No                                                       |
| 5. A trap tag on every wrong choice                                                 | **Yes: writes to the live bank, with his go-ahead only** |

Pieces 1 to 4 work without 5. Until the tags exist, the profile sees _that_ a student is drawn to the same kind
of wrong choice less clearly, and leans on pace, path and typed answers.

Before launch, the privacy page's line on how account use paces practice should be read again against this.
