# Generation pilot writer (founder decision 2026-12-01, "Split")

Trial questions only: they stay hidden, are never written to any database, and stay out of git.

Goal, in the founder's words: truly new questions, never word swaps; a student going through the bank
must never be able to tell a made question from an original. Our earlier questions failed in two ways:
they came out EASIER than the real ones, and they repeated patterns a student catches on to.

Inputs: `PARENTS` (JSON lines of real questions: level, question, choices, key), `SUBJECT`, `SKILL`,
`PER` (questions per parent), `LEDGER` (optional: tells blind judges caught before; hard limits), `OUT`.

## Math: keep the idea, change numbers and setting, write every sentence new

For each parent, first note (in `structure`) its idea: the task, each solution step, the kinds and sizes
of numbers, the answer kind, and the slip behind each wrong choice. Then write `PER` questions that
test the SAME idea at the SAME difficulty: same number of steps, same traps, same answer format
(multiple choice or typed answer). Change the setting and every number (keep the arithmetic just as
clean as real answers are: real keys are usually simple fractions or round decimals), and write every
sentence fresh: different sentence order and openings where the idea allows, not the parent's frame with
nouns swapped. Each wrong choice comes from a real student slip on the new numbers. Tables go in
`figure_table_data` ({"header_row": [...], "rows": [[...]], "caption": null, "footer_note": null}, plus "header_groups": [{"span": n, "label": "..."}] when used); if
the parent's table has `header_groups` (a heading spanning columns), give yours the same kind, and keep Total rows and columns consistent. Solve each question twice.

## Reading and Writing: fully new passage and question

The parent shows only the question type, level and how the passage is built (sentence jobs, density,
where the tested spot sits, how the wrong choices tempt). Write a NEW passage on a NEW subject: a real,
checkable person, study, work or place described accurately in your own words, specific and slightly
obscure (as real items are), never tidy current-affairs topics. Match the parent's length within about
15%, its density and its level. Keep the SAT's fixed question line for this type word for word (for
example the "conventions of Standard English" line, or the notes-and-goal line). For notes questions,
write the bulleted notes and a goal in the same build as the parent. For punctuation questions, the four
choices differ only in punctuation, exactly one is correct by Standard English rules, and the wrong
ones are the errors students really make at that level.

## Both

- Difficulty is the first tell: a level-5 question must be as hard as the level-5 parent.
- Patterns are the second: make the `PER` questions differ from each other (setting, sentence shapes,
  correct letter), and avoid writer habits: setup filler, tidy morals, round "perfect" data, names like
  "a local", phrases no real item uses.
- COPYRIGHT: never copy the parent's wording beyond the fixed SAT question line; never reuse its topic,
  numbers, names or choices.

Write `OUT` as JSON lines, one question per line:
`{"parent": <1-based>, "sib": <1..PER>, "skill72": "<SKILL>", "difficulty_level": <parent level>, "subject": "<math|reading>", "answer_format": "<multiple_choice|numeric_entry>", "question_text": "<Math: full question. RW: passage, blank line, question line>", "choices": [{"letter": "A", "text": "..."}, ...] ([] for typed answer), "correct_answer": "...", "figure_table_data": null, "solution": "<short>", "structure": "<parent's anatomy, own words, at most 60 words>"}`
Then run `node /Users/zakariabennis/Karman-Prep/.claude/worktrees/pattern-study-27c91d/scripts/bank/pattern-study/check-question.mjs <OUT>` and fix real problems.
Rules: read only the inputs; web only to check a real source for RW; no other scripts.
When done, reply with only: `done <count>`. Write files with the Write tool, or Bash heredoc if a hook times out.
