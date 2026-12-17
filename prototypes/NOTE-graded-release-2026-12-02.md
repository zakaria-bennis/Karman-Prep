# Graded questions, released only by the founder, 2026-12-02

The founder: generated questions that pass all three graders "can go live without me having to read
them ... they're generated, so they should be stored [apart and] by default be turned off until I
actually turn them on myself."

## What changes

- **A marker on the row.** `quiz_questions.release_tier`: `graded` for a generated question that passed
  all three graders, `variant` for number variants (they stay out). Only a generated row can carry one.
  Only the generation loader sets it.
- **One gate, in the database.** `public.servable()`: a question may reach a student only when it is not
  generated, or it is graded and his switch is on. An ungraded generated question is never served,
  whatever any switch says. Every student read asks the database for `servable` rows
  (`src/lib/generator/gate.ts`): practice sets and every practice mode (loadAdmittedBank), Learn quizzes, the Mistake Log's
  bank copies, serve-time generation, full-length exams (their questions are real ones, which the gate
  always lets through), and the Library's question counts. Only the admin's own previews read without
  it.
- **His switch.** Settings, "Graded questions": the number it will release, On or Off, and Turn on or
  Turn off. Both ask for a second press (for example "Show 53 to students?"). It is always shown, so
  he can turn it off even if the count fails to load. "Turn on" waits for a count above 0, and the
  server refuses "on" when nothing graded is ready. Off until he turns it on. Nothing else turns it on.
- **Serve-time generation has its own switch** (`generate_on_demand`), off, with no control. Even if it
  were on, what it makes is ungraded, so the gate would refuse it.
- **The old "Hide generated questions" switch is gone** from Settings and from the code. Its row stays
  in the database until this code is live (see below).

## Counts today (live database, read only)

- 29,432 generated questions exist.
- **29,232 of them are live, ready and in practice today.** None is graded. Only the old switch (on)
  keeps them from students now. After this change they can never reach a student.
- The 200 newer graded batch rows (`math-v2`) are all held (not live, waiting for review). None carries
  the marker yet, so his switch would release **0** today.

## What is left for the generation session

The loader (`scripts/generator/load-v2.ts`, branch `claude/pattern-study-scripts`) must set
`release_tier = 'graded'` on the all-three-pass rows and make them live and ready. Until then the
switch shows 0 and cannot be turned on.

## Two things the switch does not do

- **Turning it off does not pull graded questions already handed out**: inside a run a student has
  open, a review set, or the Mistake Log's copy of a question already answered. New runs get none.
- **A homework assignment holding a graded question stops opening** ("Assigned question is
  unavailable") if he turns the switch off. Dropping just that question was not a small change: the
  assignment's saved session is matched to its full list of questions, so a shorter list would reopen
  the session on every visit and lose the student's progress. Only graded questions could be in an
  assignment, and only while the switch was on.

## Speed

Measured on the local Docker database (a copy of the bank, about 41,000 questions), three runs each.

| What | Before | After |
| --- | --- | --- |
| Library counts view, first run | 1,082 ms | (warm after the first) |
| Library counts view, warm | 279 ms | 102 to 119 ms |
| Same view with no gate at all | 75 ms | |
| Loader: stored rows of given variant families | sequential scan | 0.4 ms (family index) |
| Loader: paged read of the held batch | sequential scan | 0.2 ms (held index) |
| Admin review list for one skill | | 11 ms, index only (live generated index) |
| Release count | | under 0.1 ms, index only |

On production, once, cold: the Library counts view timed out at 8.3 s, then answered in 2.9 s on
the next try (2026-12-02). Still to look at: the first read after a quiet spell.

The gate was first a security-definer function, which Postgres cannot inline, so it ran once per row.
It is now one plain expression that inlines; the switch is read by a separate small function only for
graded rows. The admin's generated-question counts (`skill72_origin_counts`) count every live
question of both kinds, so a full scan (88 ms locally) is the right plan; no index changes it.

## Variant separation (2026-12-03)

The founder, 2026-12-02: "Pure math questions that keep a real question's wording but have new
numbers are actually good." A student must never meet such a variant in the same set as its real
question, or beside another variant of it. This must be live before any variant is marked `graded`.

- **The rule** (`src/lib/assembler/variant-family.ts`). A variant names its family in its generator
  record (`generator.checks.variant_family`, `vf:<real question id>`; a row stored before that field
  falls back to `checks.source_id`, unless graded new). A real question counts as a member of the
  family named after it.
- **Where it runs.** Every practice set is built from one fresh load of the bank (`loadAdmittedBank`).
  That load keeps one member of each family, so no set built from it can hold two: skill and domain
  sets, endless, time trials, review sets and homework (pool72), and the Daily 10.
- **Which one it keeps.** One the student has never answered; among those the real question; and
  only between equal variants at random. Where the load does not know the student, the real question.
  So a real question is never crowded out by its variants, and a student who has done the real one
  gets a fresh sibling.
- **A student's own misses are never dropped.** Reviewing mistakes looks up questions the student
  already has, so that load does not apply the rule; it runs among the misses picked instead.
- **A small skill gives a short set.** A set is never padded with siblings: when a skill has fewer
  than eight questions left after the rule, the set is shorter and ends when they are done. The set's
  start screen on `/learn/set` still says 8 (its copy, unchanged).
  - The Daily 10 merges two loads and its spaced reviews, and runs the rule across all of them.
  - The older single-skill practice page (`/learn/practice`) runs it before picking.
  - The daily challenge is one question, so it needs no change. Exams are unchanged.
- **Exams.** The exam scripts take only questions whose origin was read as original, so no generated
  row, a variant included, can enter an exam form or the Practice plan's fixed set (tested).
- **No cost.** The family is read from the row the loader already reads, so there is no extra query.
- **Unchanged without variants.** A bank with no variants is returned exactly as before, which the
  tests show.
- **Not done: spacing across sets.** The same student can meet a variant in one set and its real
  question in a later set the same day. Doing that honestly would need a family read of each
  student's recent answers on every set start. It is left out until variants are graded.
- **Not covered: a tutor's hand-picked homework.** The tutor chooses each question, so a tutor could
  pick a real question and its variant together.

## Order on release

1. Merge: the migration adds the marker, the two switches (off) and the gate. It changes no question.
2. Deploy. From then on, no ungraded generated question reaches a student.
3. Later, a small migration drops the old `hide_generated` row. It is kept until step 2 because code
   deployed before this change still reads it, and a missing row would read as "show everything".

## How it was checked

- Migration run twice on the local Docker database only.
- Through the local database's API, the way the app reads: with the switch off, 0 generated questions
  are servable; on, only the graded test row; ungraded generated questions stay at 0 either way, also
  with serve-time generation on. An original question cannot take a marker. The Library's counts view
  shows no generated question.
- Tests: `src/lib/generator/gate.test.ts` fails if any read of questions outside the admin's own pages
  skips the gate, and checks the rule; switch, serve and pool tests updated.
