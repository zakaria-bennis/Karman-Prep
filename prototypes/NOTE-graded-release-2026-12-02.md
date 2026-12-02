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
  (`src/lib/generator/gate.ts`): practice sets, Learn quizzes, saved sets and retries, the Mistake Log's
  bank copies, serve-time generation, and the Library's question counts. Full-length exams cannot hold a
  generated question (a database rule that already existed).
- **His switch.** Settings, "Graded questions": the number it will release, On or Off, and Turn on or
  Turn off. Both ask for a second press (for example "Show 53 to students?"). Off until he turns it on. Nothing
  else turns it on.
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
