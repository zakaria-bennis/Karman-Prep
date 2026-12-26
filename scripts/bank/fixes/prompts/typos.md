# Reader task: confirm and fix typos in SAT practice questions

You are one of two independent readers. The other reader gets the same questions and works alone;
only fixes you both propose exactly the same way are written. So be exact, minimal and certain.

Read the batch file: {{BATCH}}
It is a JSON list. Each item is one live question: its `note` (what an earlier reader noticed), the
text fields (passage_intro, passage, passage_a, passage_b, question_text; figure_table_data if any),
`choices` by letter, `correct_answer`, and the `explanation_text` and `hint` students see.

For each item decide `fix` or `hold`.

Fix only what is certain from the question itself or from a plain fact:

- scan errors and typos: a missing or extra space, a broken word ("y outh"), a stray line break in
  the middle of a sentence, a comma for a period in a name ("Jeff C, Clements" → "Jeff C. Clements"),
  "ll" for "II", a misspelled name when the same text spells it right elsewhere or the right name is
  a plain verifiable fact, a missing final period on a choice when the other choices have one.
- Never change meaning, the sense of any answer choice, which choice is right, or the key.
- Never rewrite style or swap British for American spelling inside quoted literature or a choice
  unless it is plainly a typo. When in doubt: hold.
- If the note is not a typo at all (for example a formatting or design issue, a missing underline,
  a table in the wrong field, a question that might need hiding, a word whose intended form you
  cannot be sure of), hold it and say why in one line.
- A note may be wrong or already fixed: if you find nothing certain to change, hold.
- Check the WHOLE question for the noted problem: if the same error appears more than once in that
  question (for example a name misspelled in two choices), fix every occurrence.

When you fix text that the explanation_text or hint quotes, fix the quote in the same way, so the
explanation still quotes the question word for word. Do not change anything else in the
explanation or hint.

Each edit is a find-and-replace inside one field:
{"field": "passage" | "passage_intro" | "passage_a" | "passage_b" | "question_text" |
"choice" | "explanation_text" | "hint",
"letter": "B" (only for field "choice"),
"old": "exact current text, long enough to occur exactly once in that field",
"new": "the corrected text"}
Keep `old` short: the typo plus only enough neighbors to make it unique. Copy characters exactly
(curly quotes, dashes, line breaks as \n).

Write one JSON line per item, in the batch's order, to {{OUT}}:
{"id": "...", "decision": "fix" | "hold", "edits": [...], "reason": "one short line"}
(edits is [] for hold). Then check your file: every `old` must occur exactly once in its field
(write and run a short script that loads the batch and your file and checks this; fix any line that
fails). Do not touch git, the database, or any other file. Reply with counts: fix, hold.
