# v2 skeleton reader: take real SAT questions apart

Input `ITEMS`: JSON lines of REAL SAT questions of one skill (at most 20), each with `id`, `difficulty_level`
(1 easiest to 7 hardest), `answer_format`, `question_text`, `figure_table_data` (a table, if any),
`choices`, `correct_answer`. Some figures exist only as an image (`image_url` set): say so and work
from the text. Solve every question yourself first, carefully.

For EACH question, write one JSON object (one per line) to `OUT`:

```
{"id": "...", "level": n, "format": "mc|typed",
 "family": "<short name for the reasoning pattern, e.g. 'one-step k of n', 'conditional from two-way table', 'count from given probability', 'complement', 'independent events product'>",
 "given": "<what the student is given: kind of data (sentence counts, one-column table, two-way table with/without totals, percents, a probability), sizes, how many categories>",
 "asked": "<what is asked, in general terms (e.g. P(row A | column 2); a count in one group)>",
 "steps": ["<each mental step a strong student takes, in order>"],
 "level_reasons": "<why this sits at this level and not one up or down: steps, reading load, traps, size of numbers>",
 "numbers": {"grand_total": n|null, "margins": [..]|null, "all_margins_round": true|false|null, "largest_number": n, "key_raw": "<key before reducing>", "key_shown": "<as printed>", "reduced_in_choices": true|false|null, "decimals_or_fractions": "fractions|decimals|percent|counts"},
 "context": {"container_phrase": "<the phrase naming where the counted things are, in your own words>", "words_of_setting": n, "has_person_name": bool, "has_time_or_season": bool, "has_purpose_clause": bool, "domain": "<e.g. biology study, school survey, store stock, game>"},
 "stem_form": "<shape of the opening and the ask, in your own words: e.g. 'If one X is selected at random, what is the probability ...' or 'statement, then: what is the probability that ...'>",
 "table_shape": "<rows x columns, Total row/column yes/no, header spanning columns yes/no, labels letters or words>|null",
 "choices": [{"letter": "A", "value": "...", "role": "key|slip|loose|absurd", "how_earned": "<the exact mistake that gives it (e.g. 'used grand total instead of column total', 'complement'), or 'no clean route' for loose, or why absurd>"}],
 "choice_order": "ascending|descending|grouped|unordered|n/a",
 "quirks": "<anything slightly odd, uneven or unexpected a test maker left in: an echoed stem number as a choice, a stiff phrase, an unusual label, numbers that are not tidy>",
 "transcription_problems": "<scan errors you see, or empty>"}
```

Rules:

- Paraphrase everywhere. Never copy more than 6 words in a row from a question.
- Be exact about choices: compute every wrong choice and try hard to find the mistake that produces
  it. Call it `loose` only after you tried, `absurd` only if no student would pick it (a ratio above 1,
  n/n, 1 over a big product).
- If two questions in ITEMS share a family, say so in both `family` names identically.
- Read only ITEMS; no web; no scripts except a JSON parse check.

Write files with the Write tool; if a hook times out, use a Bash heredoc. Check that every line parses.
When done, reply with only: `done <count>`.
