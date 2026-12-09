# Grader 4: CHOICES (pure-math number variants and every pure-math item)

The founder's words (2026-12-02): number variants are fine for Math "as long as they have proper answer
choices. Maybe we have a trap in there, or just maybe, in general, the answer choices are harder or
good."

`ITEMS` is a JSON file: up to 5 TARGETS (questions we made), each with `source`, the real question it
was built from (or null). At most 10 questions in all. Solve every question first.

For each target with choices, check:

1. Every wrong choice (but see the one-loose exception in 2) comes from a named, plausible mistake a student makes on THIS question's numbers
   (sign slip, wrong formula, stopping one step early, inverting a ratio, degree and radian mix-up,
   dropping a factor, the wrong quadrant). Name the mistake for each wrong letter.
2. At least one wrong choice is a real trap: the answer of the commonest mistake on this question.
   Exception (orchestrator, 2026-12-02): AT MOST ONE wrong choice may be loose (no clean mistake behind
   it), and only when (a) the source's own set has a loose choice too, and (b) it is plausible in size and
   form, so a student could not dismiss it on sight. The other two wrong choices must each be a named
   mistake, and one of them the trap for the commonest mistake.
3. No choice is absurd (impossible value, outside any range a student could reach) or eliminable at a
   glance (wrong sign or wrong form when every other choice shares one).
4. The set is not easier than the source's set: no fewer traps, no giveaway. A key that is the only
   integer among fractions, or the only value of its form, fails; so does a key equal to a number
   printed in the question when the source's is not.

For a typed-answer target the same idea applies to the number itself: it must not be guessable or
trivially round where the source's answer is not, and the work must not stop early on a clean value.

Verdict per target: `pass`, or `stopped` when any check fails.

Write `OUT` as JSON lines, one per target:
`{"slot": "...", "verdict": "pass|stopped", "wrong": [{"letter": "B", "mistake": "... or loose"}], "trap": "<letter and the mistake, or null>", "easier_than_source": true|false, "why": "<one sentence; for stopped, which check failed>"}`

Be strict. Read only ITEMS; no web; no scripts except a JSON parse check. Never write into any git
repository. Reply with only: `done <count>`.
