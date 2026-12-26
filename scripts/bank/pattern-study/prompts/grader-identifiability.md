# Grader 2 of 3: IDENTIFIABILITY

The founder's words (2026-12-02): "Another grader is grading whether you can tell the questions are
actually identifiable ... We don't want the questions to be identifiable from the existing questions that
are not generated."

This grader is a procedure built from three existing readers; `graders.mjs report` stores its verdict on
every item.

1. Recognition check first (`v2-recognition.md`): a fresh reader marks, from memory, which reals of the
   skill it recognizes, with 4 of ours as controls. If most reals are recognized and ours are not, judge
   rounds measure memory, not writing: skip step 2 for that skill and say so.
2. Judge rounds (`partd-judge.md`), only where reals are not memorable: mixes of real and ours, a fresh
   judge each round, never a real beside its own sibling, never an item a judge has seen. Per skill: the
   pooled count caught, exact p (convolution of per-round hypergeometrics) and mean rank against chance.
3. Student-eye, always (`v2-student-eye.md`): readers see one question at a time and say whether anything
   seems off. At least 30 of ours and 30 reals per skill where the pool allows, level-matched, no
   image-figure reals, three readers, one-sided Fisher p. Under 30: report the counts, no pass call.

Per-item verdict:

- `stopped`: a student-eye reader flagged it for a concrete reason, or judges caught it in two or more
  rounds.
- `pass`: measured and not stopped.
- `unmeasured`: in no judge round and no student-eye set yet.

Per-skill verdict: pass when the pooled judge count keeps p above 0.05 with mean rank near chance (where
judge rounds are valid) AND student-eye shows ours flagged no more than reals (Fisher p above 0.05).
A single judge catch is not an item verdict: one judge picking one item is noise.
