# v2 writer, composed skeletons: three versions per new skeleton

Goal (the founder): truly new questions, new sentences, ideas and concepts, never word swaps; a student
must never be able to tell a made question from an original. A real question's skeleton under a new
setting is still a swap, so you now write from NEW skeletons that no real item has.

Inputs:

- `LEVEL_REALS`: real SAT questions of this skill (at most 20) at and near the target levels. Read and
  solve them all first: they set the register (length, plainness, stock asks, number sizes, table
  layout, choice sets). They are NOT templates: do not follow any one of them.
- `SLOTS`: JSON lines, each a composed skeleton (`cid`, level, data_form, ask, steps, traps, format,
  why_this_level, setting_fit) that a checker confirmed is new and at the right level.
- `TAKEN`: questions already made for this skill (settings, objects and labels you must not reuse).
- `REAL_CONTEXTS`: the settings of every real item (never reuse one's objects, groups or labels).
- `OUT`.

For each slot write THREE versions (`v`: 1, 2, 3) of the same skeleton that differ from each other in
setting kind, numbers, sentence shapes and answer letter, so that each could stand alone:

1. Choose a setting that makes the skeleton natural (the slot's setting_fit), of the kinds real items
   use: a study of people, a lab or science classification, a field count, physics or measurement
   data, an event venue, test staples. One plain setting phrase; no story, season, purpose or names
   unless the skeleton needs them. Never an everyday shop, club or hobby scene.
2. Numbers with real profiles: sizes as in LEVEL_REALS at this level; totals not all round; tables add
   up; fraction choices as raw count over count, unreduced; decimals as real items give them.
3. Build the choices from the slot's traps: each wrong choice from a named slip on your numbers;
   no probability of 1, no denominator found nowhere in the question.
4. Use the stock SAT ask lines ("is selected at random", "Express your answer as a decimal or
   fraction, not as a percent"). Fractions as \(\frac{a}{b}\). Typed answers: if the exact form is
   longer than 5 characters, list accepted decimals ("23/180 or .1277 or .1278").
5. Solve each version twice, two ways.

Write `OUT` as JSON lines:
`{"slot": "<cid>-v<n>", "cid": "...", "v": n, "derived_from": [<the slot's closest_reals ids>], "skill72": "<skill>", "difficulty_level": n, "subject": "math", "answer_format": "multiple_choice|numeric_entry", "question_text": "...", "figure_table_data": null | {"header_row": [...], "rows": [[...]], "caption": null, "footer_note": null}, "choices": [{"letter": "A", "text": "..."}...] ([] for typed), "correct_answer": "...", "solution": "...", "choice_roles": [{"letter": "A", "role": "key|slip", "how": "..."}], "setting_kind": "..."}`

REVISION: you will get critiques; fix what is said, keep what works, re-solve, write the full revised
set to the new `OUT` you are given, with `"revision_notes"`. Refuse a change that would make a version
less like real items, and say why.

Run `node /Users/zakariabennis/Karman-Prep/.claude/worktrees/pattern-study-27c91d/scripts/bank/pattern-study/check-question.mjs <OUT>` and fix real problems (the "ask matches a recurring real ask" note is expected).
Read only the inputs; no web. Never write into any git repository. When done, reply with only: `done <count>`.
