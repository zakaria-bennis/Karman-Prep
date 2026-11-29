# Skill audit, phase 2 report (2026-11-29)

Every real live question (10,565) has a verdict. Nothing in the database was changed. The proposal is
`phase2/proposal.json`; the apply script is `apply-moves.mjs` (dry run unless `--apply`).

## Result

|                | Reading and Writing | Math | All     |
| -------------- | ------------------- | ---- | ------- |
| Moves to apply | 191                 | 411  | **602** |
| Moves held     | 127                 | 110  | **237** |

- **Apply** means high or medium confidence AND a blind second read picked the same skill. All 602 passed
  the second read. By pool: 433 practice, 153 test, 16 tryout.
- **Hold** (237): 34 low confidence, 144 where the second read kept the current skill, 43 where it chose a
  third skill, 16 where the first reader found no fitting skill in the domain card ("outside"; the
  second read's pick is shown, never auto-applied). No orchestrator review of holds was run: they stay
  where they are unless someone rules on them.
- Second-read agreement on proposed moves: 614 of 823 (75%). Twelve agreed moves were low confidence and
  were held.
- Dry run against the live database (read only, 06:57 CST): 602 listed, 602 ready, 0 changed since the
  audit, 0 missing.

### Largest moves to apply

| Move                                                              | n   |
| ----------------------------------------------------------------- | --- |
| m-systems-in-context → m-solving-systems (ruling 4: bare systems) | 91  |
| m-solving-linear-equations → m-equations-from-words               | 60  |
| m-slope-and-rate-of-change → m-linear-functions                   | 41  |
| rw-advanced-vocabulary → rw-precise-word-choice                   | 41  |
| m-linear-functions → m-equations-from-words                       | 31  |
| rw-key-details → rw-completing-an-argument                        | 24  |
| m-linear-functions → m-graphs-of-lines                            | 22  |
| m-circles → m-area-and-perimeter (ruling 1: whole circles)        | 19  |
| rw-unneeded-punctuation → rw-essential-and-extra-details          | 17  |

Full list and per-skill counts (all and practice only, before and after) are in the proposal file.

### Skills under 10 practice questions

Only **m-probability**: 8 practice questions before and 8 after (50 in all pools). The moves do not cause
it; it was already short.

## What reads the old `quiz_questions.skill_id` column

No live row's old column agrees with `question_skills72`: it differs on 9,829 real questions and is
empty on the other 736. It holds 72-style ids for Reading and Writing and old catalog `ma-…` ids for
Math. The exam builder (`src/lib/exams/questions.ts`) falls back to it only when a snapshot's catalog
binding is empty; the admin bank view (`src/lib/admin/bank.ts`) shows it beside the approved tag when
they differ; the generator (`src/lib/generator/store.ts`) still writes it for generated rows (old catalog
ids such as `ma-skill-circles`). The apply script does not touch it. Leaving it as is keeps the exam
fallback pointing at stale ids; retiring the fallback or rewriting the column is a separate change.

## Lesson gaps (rulings 1 and 3)

- **Area and perimeter**: the lesson covers circles only as half circles inside composite shapes; it
  needs a whole-circle area and circumference example.
- **Textual evidence: quotations**: the lesson needs a non-literary example.

## How it was run

- Readers saw no current skill. Phase-2 first reads used compact domain cards (the question's current
  domain plus its nearest neighbours, with an "outside" option), at most 20 questions per reader,
  Sonnet. Grouping by current domain does reveal the domain to the reader; the second read used the
  whole-section card to offset that.
- Second reads: Opus, whole-section card, at most 20 per reader, 44 batches (39, then 5 for moves found
  in the last first-read batches).
- About 520 reader contexts at roughly 45 to 55 thousand tokens each. A memory-pressure stop and an app
  restart killed readers mid-run; every incomplete batch was re-run from its file state.
- Known blemishes, none affecting decisions: a few lines carry a stray `"runner-up"` key or an invalid
  `runner_up` id; the parser ignores both.

## Open items

1. The orchestrator runs `apply-moves.mjs <env> phase2/proposal.json --apply` when approved (backup of
   old rows is written first).
2. Rule on the 237 held moves, or leave them.
3. psda-021 reader flagged question `86352a14-da37-4722-8061-9e2d85e66761` as a possible wrong answer key
   (got 6 where the key says 600).
4. Probability has 8 practice questions.
