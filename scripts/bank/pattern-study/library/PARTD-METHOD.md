# Part D: the blind test, how it works and what it showed

Pattern study, 2026-11-29. Scripts: `partd.mjs` (mix, score), prompts `partd-writer.md`, `partd-judge.md`,
`partd-reviser.md`, `skeleton-builder.md`; logs in `partd-log/`. Trial questions are test material
only: they stay in the scratch folder, are never proposed for the bank and never written to the database.

## One round

1. A writer (Opus) follows only the skill sheet (+ numbers, skeletons, writer's traps) and writes 5
   questions at set levels; it must pass the automatic checker (`check-question.mjs`) first.
2. `partd.mjs mix` adds 15 real questions of the same skill matched on level (never reused across
   rounds), normalizes formatting (quotes, dashes, blanks, scan line breaks), shuffles, labels Q1-Q20.
3. A fresh judge (Opus), told that exactly 5 are written, picks 5 and ranks all 20.
4. `partd.mjs score`: hits, the chance probability (hypergeometric; chance mean 1.25 of 5) and the
   mean rank of written items (chance 10.5).
5. A reviser checks each judge reason against the 15 real items and edits the sheet only where the
   reason holds on real items, logging counts.
   Ready = judge at chance (hits <= 2 and P > 0.05) in two rounds running, with all automatic checks passing.

## Control round (all 20 real, judge told 5 are written)

Completing an argument, control1: the judge "found" 1/5 (chance), confidence 2-4, and gave the same
kinds of reasons it gives for written items. Its detection in real rounds is genuine (written items
ranked 1-5 in 10 of 11 rounds), but its stated reasons are partly confabulated. So no judge reason
enters a sheet unless the reviser confirms it on real items with counts.

## Results so far (see partd-log/)

| Skill                     | Rounds | Hits per round |
| ------------------------- | ------ | -------------- |
| rw-main-idea              | 4      | 5, 5, 5, 5     |
| rw-completing-an-argument | 5      | 5, 5, 4, 5, 5  |
| rw-precise-word-choice    | 1+     | 5              |

No sheet is ready.

## What we learned about the test

- Each fix can overshoot: "add texture" produced decorative names and dates (round 4); removing them
  produced passages with no named source (round 5). Targets must be counts by level, not adjectives.
- The persistent gap is craft, not facts: written items make the answer too easy (over-scaffolded
  clue, blunt distractors, key mirroring the text). See `WRITER-TRAPS.md`.
- Scan artifacts in real items (typos, line breaks) are a leak; judges are told to ignore them.
- The bank holds near-duplicate variants of real items (two pairs in one control mix), which a judge
  can use to spot a mismatch; mixes should avoid putting both variants in.

## Sourcing test (round 7, Completing an argument)

Hypothesis: written items are caught because their content is invented from memory, while College
Board adapts real publications. Test: the writer found and read a real source on the web for every
item (NBER working paper, PubMed Central article, Phys.org report, an FDA rule page, a magazine report
on a study) and adapted it. Result: 5/5 caught, ranks 1-5. Hypothesis rejected. The giveaway is the
writer's construction: reasoning explained so fully that the blank is a restatement; the rival
explanation named and then eliminated; a mirror-image distractor set (one reversal, one true-but-not-
the-conclusion fact, one overgeneralization); hedged keys echoing passage wording.
