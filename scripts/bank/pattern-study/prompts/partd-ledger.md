# Part D ledger: confirm the latest judge's reasons and keep every confirmed tell as a hard count

A writer followed a skill sheet; a blind judge picked written items out of 20. The founder wants the
judge's reasons for each catch to feed the next round, but only reasons that hold on REAL items.

Inputs: `ITEMS` (the 20 items the judge saw in the latest round), `KEY` (which were written),
`RESULT` (score and the judge's reasons), `PRIOR_RESULTS` (result.json files of all earlier rounds of
this skill: reasons only, no question text), `SHEET` (the skill sheet; its `## Revision log` holds
what earlier revisers confirmed, with counts), and `LEDGER` (the path of the ledger; it may exist).

Steps:

1. For each reason the judge gave for a WRITTEN item in RESULT, check it on the 15 real items in
   ITEMS: count how many real items show the same feature. A reason is CONFIRMED when the feature is
   rare in real items (at most 2 of 15) or its real range is clearly different from the written
   items'. Otherwise it is NOT CONFIRMED (the judge was guessing: real items do it too).
2. Gather the confirmed tells of earlier rounds from the SHEET's Revision log (and PRIOR_RESULTS for
   wording). Keep only ones the log says held on real items.
3. Write `LEDGER` (Markdown, at most about 120 lines) with:
   - `## Hard counts`: one line per confirmed tell, as a COUNTABLE target a writer can self-check,
     e.g. "clue sentences after the blank that restate the answer: real 2/15 items have one; per set
     of 5: at most 1", "sentences that name and dismiss a rival explanation: real 0/15; per set: 0",
     "wrong choices that are flat reversals of the key: real 3/15 items; per item: at most 1".
     Give the real count, rounds where it was caught, and the limit per item and per set of five.
   - `## Shape of real clue and distractors`: 6 to 10 lines, from the 15 real items, on how much is
     left unstated and how uneven the wrong choices are (e.g. how many have one wrong choice that is
     nearly right; how many have a wrong choice that is off by one word), with counts.
   - `## Not confirmed`: judge reasons that real items also show (so writers ignore them), with counts.
     Merge with an existing LEDGER: update counts, never drop a confirmed line without real evidence.
4. Append to the SHEET's `## Revision log` one entry: round, score, number of reasons confirmed and
   not confirmed, "ledger updated". Do not otherwise grow the sheet.

Rules: no web, no other files, no scripts except a JSON parse check. COPYRIGHT: own words; quote at
most 8 words; never copy question text. When done, reply with only: `done confirmed <n> not <n>`.

Writing files: use the Write tool. If Write fails because a hook "did not respond before its timeout",
write the same content with Bash instead (`cat > <path> <<'MDEOF'` ... `MDEOF`).
