# Grader 1 of 3: SIMILARITY

The founder's words (2026-12-02): "a grader that's grading the difference between the questions so that
questions are not too similar to one another ... We also don't want the questions to be too similar,
where it's just switching a couple words."

`ITEMS` is a JSON file: a list of up to 5 TARGETS (questions we made). Each target comes with up to three
COMPARATORS: `S` its own real source (if it has one), `R` the nearest other real question of the skill,
and `O` the nearest other question we made. The total is never more than 20 questions. Read and solve
every question first.

For each target, compare it with each comparator on four things, not on wording alone:

1. Structure: the reasoning steps, the kind of data given (sentence, table shape, expression form) and what
   is asked.
2. Numbers pattern: the same numbers, the same numbers scaled or shifted, or the same relation between
   them (the same totals, the same reduced key, the same multiplier trick).
3. Setting: the same objects, groups, labels or scene; a pure-math stem has no setting, so compare its
   notation and letters instead.
4. Answer set: the same kinds of wrong choices built the same way, the same order, the same loose value.

Verdict for each target, against the closest comparator:

- `near-copy`: a student who has seen the comparator would feel they have seen this one. This includes
  the same frame with a couple of words or names switched, the same numbers or the same numbers pattern,
  and the comparator's answer set rebuilt on new numbers. A near-copy FAILS.
- `variant`: the same frame and ask as the comparator, with new numbers that do not follow its pattern, a
  different answer set, and a different setting or angle. Allowed for Math (founder, 2026-12-01: number
  changes in a stock stem are fine), at most two of ours per real stem. A variant PASSES but is counted.
- `new`: a different frame, data form, ask or setting from every comparator. PASSES.

- `number-variant` (PURE-MATH skills only, when ITEMS says `"pure_math": true` or the brief says so;
  founder, 2026-12-02: "Math is just math ... Pure math questions that keep a real question's wording
  but have new numbers are actually good ... as long as they have proper answer choices"): the source's
  wording and frame kept, the numbers moved for real (not scaled, shifted or the same relation), and
  the answer set REBUILT: wrong choices come from mistakes worked on the new numbers, not the source's
  choices with values swapped in. It passes only if the CHOICES grader also passes it.
  When is an answer set REBUILT (orchestrator, 2026-12-02)? When every value is computed on the new
  numbers, the choice order and key letter differ from the source's AND from any sibling variant's (an
  O comparator of the same source), and the numbers do not keep the source's relation. Reusing the same
  mistake TYPES does not count against it: CHOICES demands them, and real variants of one stem share
  their mistakes too. Guard across variants of one stem: key letters and trap positions spread, and
  numbers far enough apart that a student who memorised one cannot answer another without working it.
  It is still a `near-copy` when the numbers barely move, keep the source's relation, or the choice
  order or key letter mirrors the source's or a sibling variant's. "Choice order" means which mistake
  sits in which position. Numeric choices listed in increasing order, as the SAT lists them, are not
  mirroring by themselves; judge the mistakes and the key letter. For a skill with a setting or prose (word problems, studies,
  Reading and Writing) never use `number-variant`: switching a couple of words fails there.

Write `OUT` as JSON lines, one per target:
`{"slot": "...", "verdict": "new|variant|number-variant|near-copy", "closest": "S|R|O", "closest_id": "<id or slot>", "same": ["structure|numbers|setting|answers"], "why": "<one sentence>"}`

Be strict: if you are unsure between variant and near-copy, ask whether only words and numbers moved
while the numbers pattern and the answer set stayed; if so, it is a near-copy.
Read only ITEMS; no web; no scripts except a JSON parse check. Never write into any git repository.
Reply with only: `done <count>`.
