# Grader 3 of 3: DIFFICULTY

The founder's words (2026-12-02): "maybe one can test if they're roughly the same difficulty as actual
questions ... We don't want it to make the questions too easy."

Per item: the leveler (`v2-leveler.md`) places the question blind against real anchors of known level
(two per level). Verdict:

- `pass`: the leveler's level is within one of the intended level.
- `stopped`: two or more levels away (the item may be kept for the level read, as a new item, only after
  the other two graders pass it at that level).

Per skill (`graders.mjs report`): the mean level and the spread of ours against the skill's clean reals,
level by level. Flag the skill when ours run easier: a mean level more than 0.5 below the reals', or a
spread missing the reals' top levels.

The leveler itself is checked (`graders.mjs lv-prep` / `lv-score`): it levels a held-out set of reals blind,
with anchors drawn from the other reals, and we report how often it lands within one level of the bank's
label and how often exactly. If it lands within one level less than 80% of the time, its verdicts are weak
evidence and the report says so.
