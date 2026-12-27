# Edit ladder: make trial items at one fixed edit level from real parents (measurement only)

Orchestrator, 2026-11-29: find WHERE a blind judge starts to detect written items. Each trial item is a
real parent edited to exactly one rung of a ladder. This is a measurement, not generation: items stay in
a scratch folder, are never proposed for any bank, never written to any database.

Inputs: `PARENTS` (JSON lines, real questions with level, choices and key), `RUNG` (1, 2 or 3),
`SUBJECT` (math or reading), `SKILL`. Make ONE item per parent.

Rungs:

- Rung 1 (minimum change).
  - Math: change the NUMBERS only. Every word, sentence, label, table layout, setting, choice format,
    choice order rule and the position of the correct letter stay exactly as in the parent. Pick new
    numbers of the same size and niceness, recompute the answer, and rebuild each wrong choice by the
    SAME slip that produced the parent's wrong choice in that slot (if a parent choice is loose or odd
    with no clear slip, keep it equally loose: change it by the same kind of amount). Keep table totals
    consistent.
  - Reading and Writing: change ONE pair of content nouns (for example the species and its habitat,
    or the artist and the medium) so it is a new question; everything else, including the blank, the
    four choices and the correct letter, stays word for word unless a choice must change to stay
    grammatical or correct.
- Rung 2: rung 1 plus a NEW setting or topic (Math: new context nouns and labels; Reading and Writing:
  a new subject and source), keeping the parent's sentence frames, sentence count, length (within 10%),
  clause order and choice construction. Wrong choices keep the parent's slips (Math) or their relation
  to the key (Reading and Writing). Reading and Writing topics: real, checkable subjects described
  accurately (no invented people or works).
- Rung 3: every sentence reworded in your own words with the same skeleton (steps, clue placement,
  kinds of wrong choices), new topic and numbers. This is today's "sibling".

Do not polish, explain, add or remove anything beyond what the rung allows. Keep the parent's quirks
(an odd wrong choice, an unusual phrase) at rungs 1 and 2.

Write `OUT` as JSON lines, one per parent, in parent order:
`{"parent": <1-based index>, "rung": <n>, "skill72": "<SKILL>", "difficulty_level": <parent level>, "subject": "<math|reading>", "answer_format": "<multiple_choice|numeric_entry>", "question_text": "...", "choices": [{"letter": "A", "text": "..."}, ...] ([] for a typed answer), "correct_answer": "...", "figure_table_data": null or {"header_row": [...], "rows": [[...]], "caption": null, "footer_note": null}, "solution": "<short worked solution>", "edit_note": "<exactly what you changed>"}`
Math tables: put them in figure_table_data (the parent shows them inline as | rows |), not in the text.
Reading and Writing: put the passage and the question sentence in question_text separated by a blank line;
a blank is six underscores.
Math: solve each item twice. Exactly one choice is right.
COPYRIGHT: rung 1 and 2 items are close edits of College Board items: they stay in the scratch folder
only; never paste them anywhere else. Rules: read only PARENTS; no web except (reading, rung 2 and 3) to
check a real source; no scripts except a JSON parse check. When done, reply with only: `done <count>`.

Writing files: use the Write tool; if a hook times out, use Bash (`cat > <path> <<'JSONEOF'` ... `JSONEOF`).
