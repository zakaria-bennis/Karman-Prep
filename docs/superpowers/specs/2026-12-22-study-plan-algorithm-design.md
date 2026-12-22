# The study plan's algorithm: design

Status: approved by the founder on 2026-12-22 and built in `src/lib/study-plan/`: `read.ts` (why a skill is
missed, points to gain), `engine.ts` (the day, the week's focus, plateaus), `skill-map.ts`, `student.ts`,
`answers.ts` and `store.ts`. The skill map (which skill sits under which) is a draft for him to correct.
`npx tsx scripts/study-plan/simulate.ts` prints eight weeks for seven made-up students.

Three things differ from the text below. The SAT share of a Math skill is its domain's, shared evenly,
because only the domains were measured. An easier set can raise a skill to Understanding but never to
Proficient. A review day opens the student's missed quiz questions, not the exam's own review page.

Changed by the founder the same day: the list says only what a task is ("Lesson", "20 flashcards", "Time
trial"), with no reason under it. A time trial is 15 to 18 questions on one to three skills of one section,
at the SAT's own time, then 0.9 and 0.8 of it, each after a pass. A pass needs the accuracy and every
question answered in time. Only skills already known are timed.

## What it does

It reads everything recorded about a student, works out why they miss, and assigns the work that fixes it:
lessons, skill sets, time trials, flashcard packs and full-length exams. Endless mode is offered as an
extra once the day is done and never counts as unfinished work (founder).

## What it reads

| Signal                                      | Where it is                                         |
| ------------------------------------------- | --------------------------------------------------- |
| Right or wrong, difficulty, hint, seconds   | `quiz_run_responses`, `exam_responses`              |
| First and last pick, active time            | `quiz_response_signals` (quizzes)                   |
| Expected seconds for a skill and difficulty | `src/lib/exams/pacing.ts`                           |
| Points each skill cost on the last exam     | `reinforceSkills` in `src/lib/exams/reinforce.ts`   |
| Levels and review dates                     | `student_skill72_levels`, `student_skill72_reviews` |
| Hours and study days                        | `student_settings.prefs.studyPlan` (PR 706)         |

## Step 1: why they miss

Each of the 72 skills gets one reading from its recent answers, exams included. With under four answers it
is "not known yet". An answer reported by the browser is evidence, never proof.

| Reading          | The sign                                          | The work                                    |
| ---------------- | ------------------------------------------------- | ------------------------------------------- |
| Doesn't know it  | misses easy and medium questions at a normal pace | lesson, then an easier set                  |
| Knows the basics | right on easy, misses hard                        | a harder set                                |
| Too slow         | right, but well over the expected time            | time trial                                  |
| Rushing          | wrong, well under the expected time               | set, with a line to slow down               |
| Second-guessing  | changed a right pick to a wrong one               | set, with a line to trust the first reading |
| Forgot it        | was Understanding or higher, misses now           | short review set                            |
| A slip           | one miss on a strong skill                        | nothing; the Daily 10 checks it             |

Repeated misses on transitions or on words in context also move that flashcard set to the front.

## Step 2: what comes first

Skills are ranked by points to gain (founder): how often the SAT asks the skill, times how much the student
still misses, times how likely it is to move soon. The last exam's real cost per skill leads when there is
one. The section with more to gain gets up to 70% of the tasks; the other always gets some (founder).

## Step 3: the week

- Week 1 is the schedule the diagnostic made, the same on the result page and on Today (founder).
- From week 2, each Sunday picks 3 or 4 focus skills and shows them (founder). They mix skills on purpose.
- Each day is still rebuilt from what was done and missed.

## Step 4: the day

- The Daily 10, the Challenge and a due exam never drop. Five things at most, eight with carry-over.
- The hours picked at sign-up set the size of the day, then what they really finish adjusts it (founder).
- One hard skill at a time: a lesson and its set, then something different.
- Each task has one short, gentle reason (founder): "Let's take this one slower", never a count of misses.

## Step 5: progress and plateaus

A skill is stuck after its lesson and two sets with no level gained.

- **Struggling:** easier questions, or the simpler skill under it, then three days' rest, then again.
- **Strong:** new, harder questions on it, spread over the week and mixed with other skills.
- Strong means 700 or more in that section; with a goal under 1350, within 50 points of the goal (founder).
- Stuck a third time: it waits two weeks and the points go to another skill.
- A whole score that stays flat over two exams changes the mix: more lessons if they miss easy questions,
  more time trials if they run out of time.
- A mastered skill leaves the plan and comes back in the Daily 10's spaced reviews.

## Research behind it

Wheel spinning (Beck and Gong): about two-thirds master a skill within ten tries; low prerequisite knowledge
goes with getting stuck. Expertise reversal (Tetzlaff and others, 2025): help matters most to novices.
Interleaving (Rohrer and others, 2019): 61% against 38% on a delayed test. Spacing (Cepeda and others,
2008). These were read as search summaries, not in full.

## What has to be made first

1. A map of which skill sits under which, for the 72. It does not exist; the founder approves it.
2. Skill sets that can be easier or harder; today's always spread across difficulty.
3. Each skill's share of the SAT, from the measured exams in `src/lib/sat-engine/module-blueprint.ts`.
4. Tests with made-up students (new, rushing, slow, stuck, strong, two hours a week), each run for eight
   weeks, so the plan can be read before a real student gets it.
