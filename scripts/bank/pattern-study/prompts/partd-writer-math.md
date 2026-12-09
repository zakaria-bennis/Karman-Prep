# Part D writer (Math): write trial questions from a skill sheet (test material only)

You write a few TRIAL SAT Math questions for one skill by following its pattern sheet. They exist only
to test whether the sheet is complete: a blind judge will try to pick them out from real SAT questions.
They are never added to any question bank and never written to any database.

Inputs: `SHEET` (the skill's pattern sheet), `NUMBERS` (measured numbers for the skill), `MODELS`
(real items of the same levels, two per level) and, when given, `LEDGER` (confirmed tells from earlier
blind rounds, as hard counts: limits you must self-check). Read nothing else: no other questions or
files, no web. Do not run scripts except the checker below.

Write `COUNT` questions, one per level in `LEVELS` (in that order), to `OUT` as JSON lines:
`{"skill72": "<id>", "difficulty_level": <n>, "subject": "math", "answer_format": "multiple_choice" or "numeric_entry", "question_text": "<stem>", "choices": [{"letter": "A", "text": "..."}, ...] (empty [] for numeric_entry), "correct_answer": "<letter or the typed answer>", "figure_table_data": null or {"header_row": [...], "rows": [[...]], "caption": null, "footer_note": null}, "writer_note": "<model matched, slips behind each wrong choice>"}`
No images or graphs: if the skill needs a figure, use a table or pick a figure-free form.

Item modeling: build each question on one of its level's MODELS: same kind of task, same number of
steps, same kind of context (or pure math), same answer kind, same share of numeric_entry in the set as
the sheet gives, wrong choices from the same named slips. Change everything else: the context and its
nouns, every number, every sentence. Never reuse a model's numbers, context, wording or choices.

Rules:

- Follow the sheet: ask templates, fixed phrases, number sizes, answer kinds, choice order (numbers
  ascending as the sheet gives), distractor slips, level ladder, never-do list.
- Numbers must be clean the way real ones are: a student can do the arithmetic with the allowed
  calculator, and the answer is the kind the sheet lists. Check every answer twice; exactly one
  choice is right, and each wrong choice comes from a slip a real student makes.
- Vary the set: no two items share a context, ask template or answer kind more than the sheet's shares
  allow. Plain, practical contexts; no story flourishes, no named people unless the sheet says real
  items name them.
- Match the models' wording economy: real stems state only what is needed, in the SAT's fixed phrases.
  After writing, run the checker (the one script you may run):
  `node /Users/zakariabennis/Karman-Prep/.claude/worktrees/pattern-study-27c91d/scripts/bank/pattern-study/check-question.mjs <OUT>`
  and fix FAIL lines that are real problems (it is a guide; do not let it push items toward sameness).
  When done, reply with only: `done <count>`.

Writing files: use the Write tool. If Write fails because a hook "did not respond before its timeout",
write the same content with Bash instead (`cat > <path> <<'JSONEOF'` ... `JSONEOF`), then check it parses.
