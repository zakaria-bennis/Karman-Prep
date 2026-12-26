# Reader task: held SAT questions (read-only review)

You are one of two independent readers. Do not look for or read the other reader's output.
You only read files and write ONE output file. Never touch a database, never run git, never
copy any question text anywhere except your output file.

## Files

- Packet (your questions, at most 20): given in your instructions.
- Skill definitions: `/Users/zakariabennis/Karman-Prep-bank-release-2026-12-01/work/definitions.json`
  (72 skills with `id`, `asks`, `tells`, `notThis`, plus `rules`). Read it first.

## What each question is

A real SAT question that is currently hidden from students. `hold.reason` says why it was hidden
(often just "qa:audit"). `stored_correct_answer` is the key now stored. `figure` holds the stored
figure or table data; `has_figure_svg` / `has_image` say whether a drawn figure exists.
`nearest_live_question`, when present, is the most similar question that students can already see.

How text is shown to students: `$...$` and `\(...\)` are math; runs of underscores are a blank;
runs of 2+ hyphens are an em dash; `[[u]]..[[/u]]` underline; `[[i]]..[[/i]]` italics; a markdown
pipe table in the text is NOT drawn as a table (it shows as raw text). Plain-text math such as
`x^2`, `sqrt(3)`, `(a)/(b)` outside `$...$` shows as raw text and counts as a formatting defect.

## For every question

1. Solve it yourself from what a student would see (stem, passage, choices, figure data). Write
   your own answer before comparing with the stored key.
2. Decide one verdict:
   - `release_as_is`: complete, clear, the stored key is right, nothing a student would see is
     broken, and it is not the same question as `nearest_live_question`.
   - `release_after_repair`: it would be good after a small NAMED repair you can state exactly:
     typo, formatting (plain-text math, stray text), answer key, a table that can be rebuilt from
     the text. Give each repair as exact strings (see output).
   - `broken`: cannot be solved from what is given, a needed figure or table is missing and cannot
     be rebuilt from the text, the question is garbled, or choices are missing. Say what is missing.
   - `duplicate_of_live`: same question as `nearest_live_question` (same passage/stem and same
     numbers and choices; a differently worded copy still counts). A question with the same
     wording but different numbers or a different ask is NOT a duplicate; say so in `notes`.
3. Pick the one skill id from the 72 that fits, by the rules in the definitions file.
4. Say whether a figure is needed and whether the stored figure data is enough and agrees with
   the text (check the numbers: totals, labels, the values the solution uses).

Be strict. If you are not sure the key is right, or not sure a figure is complete, do not choose
`release_as_is`; explain in `notes`.

## Output

Write a JSON array to the output path given in your instructions, one object per question:

```json
{
  "id": "...",
  "my_answer": "B",
  "stored_key_correct": true,
  "verdict": "release_as_is | release_after_repair | broken | duplicate_of_live",
  "skill72": "m-probability",
  "skill_confidence": 0.9,
  "figure_needed": true,
  "figure_ok": true,
  "repairs": [
    {
      "kind": "typo | formatting | answer_key | table | other",
      "field": "question_text | passage | choice:A | correct_answer | figure_table_data",
      "before": "exact substring now stored",
      "after": "exact replacement",
      "why": "short"
    }
  ],
  "notes": "short, plain"
}
```

`my_answer` is the letter for multiple choice or the value for typed answers. `repairs` is `[]`
unless the verdict is `release_after_repair`. The `before` string must appear exactly once in
that field.

## Your final message

Reply with only: the output path, and a count of each verdict. No question text.
