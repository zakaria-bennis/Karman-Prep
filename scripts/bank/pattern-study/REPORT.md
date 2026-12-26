# Pattern study: report (2026-11-29, morning)

Branch `claude/pattern-study-27c91d`. Read-only on the database throughout; nothing was written to the bank.
Trial questions from the blind tests stay in a scratch folder and were never proposed for the bank.

## Bottom line

No skill sheet is ready. After 18 blind rounds over three Reading and Writing skills, an Opus judge
told that 5 of 20 items are written picks out 5 of 5 in 16 rounds and 4 of 5 in two (chance is 1.25).
A control round with all 20 items real put the judge at chance, so the test itself is sound and the
detection is genuine. Per the founder's rule, no question should be generated from these sheets yet.

## What exists

| Part                 | State                                                                                                                                                                                                                                                                                                                                                                     | Where                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| A. Measured patterns | Done for all 10,565 real live questions (re-run after the 602 skill moves) and a 2,552-question sample of the old generated ones                                                                                                                                                                                                                                          | `results/` (overview.md, real-vs-generated.md, skills/<id>.md for all 72) |
| B. Readings          | 2 RW domains x 40 questions (Information and Ideas, Craft and Structure; the other six domain batches were stopped by the memory pause); 6 RW skills x 40; 12 comparison batches (level 1-2 vs 6-7, neighbor skill, practice vs exam pool) for 4 skills; 20 old generated questions read with the same checklist (a second batch of 20 was lost to the write-hook outage) | `readings/`, `tallies/`, `readings-generated/TELLS.md`                    |
| Outside sources      | 82 claims from 26 URLs; 34 tested by script: 24 held, 9 partly, 1 did not hold; reader-type claims tested by second readers                                                                                                                                                                                                                                               | `outside/TESTED.md`                                                       |
| C. Library           | 114 pattern kinds; 3 skill sheets with second-reader checks (Central ideas, Completing an argument, Precise word); 60 structural skeletons; reviewer checklist; automatic checker with calibration; writer's traps                                                                                                                                                        | `library/`, `sheets/`, `check-question.mjs`                               |
| D. Blind test        | 18 rounds + 1 control; method and results                                                                                                                                                                                                                                                                                                                                 | `library/PARTD-METHOD.md`, `partd-log/`                                   |

## The ten biggest differences between real and old generated questions (whole bank vs sample)

1. RW passages are short: median 35 words generated vs 61 real; 54% under 40 words vs 19%.
2. RW vocabulary is easy: 3+ syllable words 9% vs 19% (42% of generated outside the real 90% band).
3. RW reading grade: Flesch-Kincaid 9.5 vs 14.0.
4. The correct answer is the single longest choice in 41% of generated RW items vs 15% real (real keys
   are most often in the middle: 42%).
5. Few names: 2.8 capitalized names per 100 words vs 9.0.
6. Research is not attributed: a named researcher or team in 2% vs 16%; a year in 13% vs 33%.
7. No italics (titles, terms): 1% vs 15%.
8. Simpler wording variety: distinct-word ratio 0.83 vs 0.77 (shorter texts repeat less, but read flat).
9. Math asks: only 38% of generated Math asks match a recurring real ask, vs 55% of real questions.
10. Math looks real on every measured number (stem length, numbers, digits, answer kinds, choice
    order); its differences are in content, which the measured checks cannot see. The calibrated
    checker scores generated Math 0.941 vs real 0.944, but generated RW 0.917 vs real 0.958.

## What the blind tests taught (bank-checked; details in `library/WRITER-TRAPS.md`)

- The persistent gap is craft, not facts or sources: written items make the answer too easy. The clue
  is over-supplied (examples, definitions, explanatory clauses), the reasoning chain is fully spelled
  out, the rival explanation is named and eliminated, and wrong choices form a tidy mirror set
  (reversal, true-but-not-the-conclusion, overgeneralization) instead of uneven near-misses.
- Fixes overshoot. "Add texture" produced decorative names and dates; removing them produced passages
  with no named source. Targets must be counts, not adjectives.
- Grounding each passage in a real publication found on the web did not help (round 7: 5/5).
- A separate editor pass that removed scaffolding did not help (round 8: 5/5).
- Item modeling from real skeletons gave the only misses (4/5 twice).
- Judge reasons are partly confabulated (the control round shows the same kinds of reasons for real
  items), so only reasons a reviser confirms on real items enter the sheets.
- New measured pattern from a judge tell: the serial comma (real RW lists: 383 with, 37 without).

## Other findings worth keeping

- Absolute words (always, never, only) do NOT mark wrong answers: 6% of right and 6% of wrong RW
  choices contain one, against a common prep-book claim.
- In Information and Ideas the correct choice does not reuse passage words more than wrong ones
  (median 0.39 vs 0.40): real keys paraphrase.
- 74% of all-number Math choice sets run in ascending order; 99% of typed answers fit five characters.
- The bank holds near-duplicate variants of single real items; blind-test mixes now keep them apart.

## What is left

- 69 skills have no sheet. Three more RW skills have first readings (Supporting details, Advanced vocabulary, Text structure; Text structure also has its three comparison batches); the other 63 have none.
- Math per-skill reading has not started (the skill moves are now written, so it can).
- The "Systems of linear equations" ids the orchestrator asked about: not read yet.

## For the founder to decide

1. The bar. "Judge at chance over two rounds" against an Opus judge that knows exactly five items are
   written may not be reachable soon with these methods. Options: keep iterating per skill (slow, no
   guarantee); add a human reviewer (the founder or a tutor) as the judge for a sample; or set a
   bar such as "judge no better than 3 of 5 over three rounds".
2. Whether writers may lean harder on item modeling (closer structural copies of real items), which
   gave the only misses but raises copyright care: structure only, never wording.

## Afternoon update (2026-11-29): siblings

The founder approved switching to siblings: each trial question starts from one real parent and keeps
its structure (steps, clue placement, kinds of wrong choices) with new topic, numbers and sentences.
Three siblings per parent, a blind selector keeps the least spottable one, then the usual blind judge.
Each round's confirmed tells feed a per-skill ledger (`sheets/tells/<skill>.md`) as hard limits.

| Round | Probability (Math) caught / mean rank | Precise word (RW) caught / mean rank |
| ----- | ------------------------------------- | ------------------------------------ |
| s1    | 3 / 4.2                               | 3 / 5.4                              |
| s2    | 4 / 4.8                               | 5 / 3.0                              |
| s3    | 3 / 4.0                               | 4 / 3.2                              |
| s4    | 4 / 5.2                               | 5 / 3.0                              |
| s5    | 5 / 3.0                               | (paused)                             |

Chance is 1.25 caught and mean rank 10.5. Old method for comparison: 5/5 in 16 of 18 rounds, mean rank
about 3. Siblings help a little (two 3/5 rounds per skill) but do not converge: no skill reached chance
two rounds running, and the 3/5 rounds look like noise around 3.5-4. The last old-method round with the
ledger and real models (Precise r5) also scored 4/5.

What the ledgers say still gives siblings away (bank-checked):

- Math: wrong choices that are all clean slips (real sets keep one loose choice, 7/10); scene detail
  beyond a plain setting; copying a parent's rare oddity; adding a twist the parent lacks; a sibling
  sitting next to a real cousin of its parent (the bank's templates come in families) looks like the
  reskin of the two.
- RW: siblings compress the parent and drop its named source and evidence sentence; forcing them to
  match length made writers pad with facts that do no work (s4 5/5). Wrong-choice style is not the gap.

Tooling added: `prompts/sibling-writer.md`, `prompts/sibling-selector.md`, `prompts/partd-ledger.md`,
`sibling-parity.mjs`, `founder-page.mjs`, `partd.mjs models|mix --reuse --sim`, and a checker gate for
table totals (real 130/132 pass). Founder judging pages for Probability s1 and Precise s1 were sent;
his picks are the open question.

## Evening: edit ladder (where detection starts)

Each trial item is a real parent edited to one fixed rung; a fresh Opus judge picks 5 written out of 20
(15 real). Rung 1: numbers only (Math) or one content noun pair (RW), everything else untouched. Rung 2:
rung 1 plus a new setting or topic, same sentence frames. Rung 3: every sentence reworded with the same
skeleton (the sibling rounds above). Math rung 1 and 2 items were checked by an independent solver
(20/20 one answer, same slips as the parent). Chance is 1.25 caught per round.

| Skill        | Rung                 | Rounds | Caught per round | Total caught | P(this many or more by chance), per round |
| ------------ | -------------------- | ------ | ---------------- | ------------ | ----------------------------------------- |
| Probability  | 1 numbers only       | 2      | 2, 1             | 3/10         | 0.366, 0.806                              |
| Probability  | 2 + new setting      | 2      | 4, 1             | 5/10         | 0.005, 0.806                              |
| Probability  | 3 sibling (reworded) | 5      | 3, 4, 3, 4, 5    | 19/25        | 0.073, 0.005, 0.073, 0.005, 0.000         |
| Precise word | 1 one noun pair      | 2      | 1, 0             | 1/10         | 0.806, 1.000                              |
| Precise word | 2 + new topic        | 2      | 1, 0             | 1/10         | 0.806, 1.000                              |
| Precise word | 3 sibling (reworded) | 4      | 3, 5, 4, 5       | 17/20        | 0.073, 0.000, 0.005, 0.000                |

All-real controls (20 real, judge told 5 are written): the judge still named 5, at confidence up to 5
(Probability) and 4 (Precise word). Its confidence and stated reasons carry little information; counts do.
Leak audit of the mixes: no difference written vs real in math notation, correct-letter shares or
choice order.

Reading:

- Rung 1 is at chance for both skills, so the judge is not keying on a mix artifact.
- Precise word: rung 2 is also at chance (1/10 caught), so the topic change is safe; detection starts
  at rung 3, when the sentences are written in the writer's own words (17/20 caught). It is not length
  or shape: rung 2 items were off their parent's word or sentence count in 5 of 10 and still passed,
  while the round-4 siblings matched shape in 5/5 and were all caught. What gives rung 3 away is the
  writer's prose itself (register, how the clue is phrased, the kind of facts added).
- Probability: rung 2 is mixed (4/5 then 1/5). The 4/5 round had a confound: two of its parents came
  from one template family (the near-copy cut was loosened to 0.9 to find enough parents), so two
  written items sat beside a real cousin of the same template. Rung 3 is caught (19/25).
- Rung 1 and 2 items are close edits of College Board items (Precise rung 2 keeps their sentence frames
  word for word around a new topic). Whether such items may be used is a copyright decision for the
  founder; nothing here has been proposed for the bank.
