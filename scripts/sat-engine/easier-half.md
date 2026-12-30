# Why scores after the easier second module are brought down

Founder, 2026-12-30: "Lower them now", on evidence he knows is thin.

**The rule.** After the easier second module, the part of a section score above the cut (510 in Reading and
Writing, 500 in Math) counts for three quarters. A 600 becomes about 580. Nothing else moves: not a score at
or under the cut, not one after the harder module, not the curve, not the cut. The code is `easierHalfScale`
in `src/lib/sat-engine/scoring.ts`.

**The evidence.** 14 published Bluebook results ended on the easier module (`bluebook/datapoints.json`). Each
was scored on the ten exams whose ratings match a Bluebook test, over many ways to get that many right.

| 14 results after the easier module   | too high by | average miss |
| ------------------------------------ | ----------- | ------------ |
| before                               | 22          | 30           |
| after, each result left out in turn  | -2          | 19           |
| after, each website left out in turn | 5           | 25           |

The best share was between 0.64 and 0.75 with any one result left out, and up to 0.89 with a website left out.
0.75 is a round number at the careful end of that.

**The ten harder exams** (stored even forms) look higher still at equal counts. That is mostly because their
questions are harder than a Bluebook test's, so the same count is worth more. It is no reason to lower further.

**The placement exam is left out.** Its easier module is as hard as a usual harder one, so these results say
nothing about it, and it sets a starting score.

**Finished exams keep the score they were given.** Only exams finished after the change use the rule.

Measure it again when real students' SAT scores come in.
