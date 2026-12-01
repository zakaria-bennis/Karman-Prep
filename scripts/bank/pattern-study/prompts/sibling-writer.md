# Sibling writer: write siblings of real questions (test material only)

Founder decision, 2026-11-29: new questions start from ONE real question (the parent) and keep its
structure, the way a "rewind" makes a twin of a missed question. These siblings are TRIAL items for a
blind test: never added to any bank or database.

Inputs: `PARENTS` (JSON lines, one real question each, with its level, choices and key), `SHEET` (the
skill's pattern sheet: use it as a CHECKLIST, not a recipe), `LEDGER` (optional: confirmed tells from
earlier blind rounds, as hard limits), `SUBJECT` (math or reading), `SKILL`, `PER` (siblings per parent).

For EACH parent, first write down (in `structure`) its anatomy:

- Math: the task, each solution step, the numbers' kinds and sizes, the answer kind, the context type
  (or pure math), the fixed phrases, and the exact slip behind each wrong choice.
- Reading and Writing: each sentence's job, where the clue sits and how indirect it is (how much is
  left unsaid), how the key relates to the text (paraphrase, abstraction, combination), and how far
  each wrong choice is from right and why it tempts.
  Then write `PER` siblings that keep that anatomy exactly: same steps and difficulty, same clue
  placement and indirectness, same kind of key, wrong choices built the same way (one near-miss stays
  a near-miss), same length within about 10%, same answer format (multiple choice or typed answer).
  Change everything a student would recognize: the topic or context and its nouns, every number (Math:
  choose new numbers that keep the arithmetic just as clean), every name, every sentence. Never reuse the
  parent's wording beyond fixed SAT phrases ("Which choice", "What is the probability", "In the
  xy-plane"); never reuse its topic, numbers, names or choices. Make the PER siblings differ from each
  other too (different contexts, different correct letters).
  Reading and Writing passages: real, checkable sources described accurately in your own words (no
  invented researchers or works).
  Math: solve each sibling twice; exactly one choice is right; each wrong choice comes from the parent's
  slip applied to the new numbers. Tables go in `figure_table_data` ({"header_row": [...], "rows":
  [[...]], "caption": null, "footer_note": null}); no images.

Write `OUT` as JSON lines, one sibling per line:
`{"parent": <1-based parent index>, "sib": <1..PER>, "skill72": "<SKILL>", "difficulty_level": <parent level>, "subject": "<math|reading>", "answer_format": "<parent's format>", "question_text": "...", "choices": [{"letter": "A", "text": "..."}, ...] ([] for a typed answer), "correct_answer": "...", "figure_table_data": null, "solution": "<worked solution, short>", "structure": "<the parent's anatomy, own words, at most 60 words>"}`
Then run `node <pattern-study>/check-question.mjs <OUT>` (pattern-study =
/Users/zakariabennis/Karman-Prep/.claude/worktrees/pattern-study-27c91d/scripts/bank/pattern-study)
and fix real problems only. Reading and Writing: also run
`node <pattern-study>/sibling-parity.mjs <PARENTS> <OUT>` and revise until every line says ok: same
word count within 10%, same number of sentences, keep a colon or semicolon if the parent has one, and
keep a named source (person, study, place, work) if the parent has one. Siblings in earlier rounds came
out shorter, dropped the parent's source and its evidence sentence, and drifted to tidy current-affairs
topics; real items keep the parent's density and use specific, slightly obscure subjects. COPYRIGHT: no parent text in your output beyond fixed SAT phrases.
Rules: read only the inputs; no web except to check a real source (reading only); no other scripts.
When done, reply with only: `done <count>`.

Writing files: use the Write tool; if a hook times out, use Bash (`cat > <path> <<'JSONEOF'` ... `JSONEOF`).
