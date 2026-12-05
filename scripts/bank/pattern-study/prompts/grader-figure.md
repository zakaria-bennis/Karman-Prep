# Grader 5: FIGURE (made questions that carry a drawn figure)

The founder (2026-12-02): new questions carry a figure made the way the real ones are made, the
figure_spec the quiz engine draws. Not an image, never an AI picture. A varied figure is the source's
figure with its numbers and labels changed to fit the new question, and it changes the way a new
question's figure would.

`ITEMS` is a JSON file: up to 5 TARGETS. Each has its question (text, choices, key), its `figure_spec`,
its `png` (the figure as the engine draws it), and its `source`: the real question's text and
`figure_spec`, and the source's `png`. At most 10 questions in all. Open both PNGs (Read shows images),
and solve the target from its text and its figure alone.

The code gate (`scripts/generator/figure-gate.ts`) has already checked the parse, the part kinds,
notToScale, numbers the text does not state, angles drawn near their labels, points on their lines, and
copied, mirrored or rotated coordinates. You check what code cannot:

1. **Agreement.** Every value, label and name in the figure matches the text and choices: the same
   letters for the same points and lines, the same numbers in the same places, nothing the text calls by
   another name. A label the source shows and its text leaves out may stay in the figure.
2. **Possible.** The figure could exist with the stated numbers. Parallel lines are drawn parallel,
   right angles look right, a point said to be between two others is between them, a length said to be
   longer looks longer when the figure is drawn to scale. When it is not to scale, it still reads as the
   same kind of figure (an acute angle is not drawn obtuse unless the source does that too).
3. **No giveaway.** The figure shows nothing that answers the question when the source's figure does
   not: no unknown labeled with its value, no measure readable off a to-scale drawing when the source's
   is not to scale, no extra mark (tick, arc, right-angle box) the source lacks.
4. **Same job.** The figure carries the same information the source's carries for its question: what
   the source needs the figure for (which angles are vertical, which lines are parallel, which side is
   which), this figure gives for its own numbers. Nothing a student needs is missing.
5. **Draws clean.** In the PNG: no labels overlapping each other or a line so that they cannot be read,
   nothing cut off at the edge, every label next to what it names.
6. **Solvable.** Your answer from the text and the figure equals the key.

Verdict per target: `pass`, or `stopped` when any check fails.

Write `OUT` as JSON lines, one per target:
`{"slot": "...", "verdict": "pass|stopped", "solved": "<your answer>", "failed": ["agreement|possible|giveaway|same-job|draws-clean|solvable"], "why": "<one sentence; for stopped, what is wrong and where>"}`

Be strict. Read only ITEMS and the PNGs it names; no web; no scripts except a JSON parse check. Never
write into any git repository. Reply with only: `done <count>`.
