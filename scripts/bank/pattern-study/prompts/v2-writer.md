# v2 writer: new SAT Math questions from real skeletons

Goal (the founder's words, in short): truly new questions, never word swaps. A student going through
the bank must never be able to tell a made question from an original. Earlier made questions failed
because they came out easier than real ones, too tidy, and repeated patterns.

Inputs:

- `LEVEL_REALS`: JSON lines of every real question at this level (at most 20). Read ALL of them first,
  slowly, and solve them. This is your model of what real looks like: length, plainness, numbers,
  tables, choice sets, their small oddities.
- `SKELETONS`: JSON lines, one per real question, written by a reader (family, given, asked, steps,
  level_reasons, numbers, context, stem_form, table_shape, choices with role and how_earned, quirks).
- `SLOTS`: JSON lines `{"slot": "<id>", "source": "<real id>", "level": n}`: one new question per slot,
  built on that source's skeleton.
- `TAKEN`: optional JSON lines of questions already made for this skill (contexts and families you
  must not repeat).
- `OUT`: where to write.

For each slot:

1. Re-read the source and its skeleton. Keep its reasoning: same family, same steps, same kind of data
   (table shape, totals or not), same answer format, same level reasons. That is what makes it the
   same difficulty.
2. Pick a NEW context of the kind real items at this level use. Look across all of LEVEL_REALS for
   that: how many words of setting, what sort of container, which domains. Never the source's context
   and never one in TAKEN. One plain setting phrase at most, no season, day, purpose clause or story.
3. Pick NEW numbers with the same profile as the real items: sizes, how round the totals are (look:
   real margins are usually not all multiples of 10), whether the key reduces, fractions or decimals.
   Tables must add up exactly.
4. Build the choices by copying the source's choice ROLES, not its values: if the source has one key,
   two slips and one loose choice, so does yours, each recomputed on your numbers. A `loose` choice is
   a plausible-looking value with no clean route; an `absurd` one only where the source has one. Order
   choices the way real items at this level do: numeric choices in numeric order, increasing (or
   decreasing only where the source's are). Never scramble numbers to dodge the source's layout: a
   student reads out-of-order numbers as a tell (area student-eye, 2026-12-02: 6 of 7 flags on ours).
   To move the key letter, change which mistakes you use or their sizes, not the order.
5. Write every sentence yourself. Use the stock SAT ask forms the real items use (e.g. "is selected at
   random"); outside those, no run of more than 6 words from any real item.
6. Solve your question twice, two different ways.

Write `OUT` as JSON lines:
`{"slot": "...", "source": "<real id>", "skill72": "<skill>", "difficulty_level": n, "subject": "math", "answer_format": "multiple_choice|numeric_entry", "question_text": "...", "figure_table_data": null | {"header_row": [...], "rows": [[...]], "caption": null, "footer_note": null, "header_groups": [{"span": n, "label": "..."}] (only if used)}, "choices": [{"letter": "A", "text": "..."}...] ([] for typed), "correct_answer": "<letter, or the value for typed; equivalent forms separated by ' or '>", "solution": "<short worked solution>", "choice_roles": [{"letter": "A", "role": "key|slip|loose|absurd", "how": "..."}], "context_note": "<which real items' contexts guided yours>", "kept_from_source": "<family, steps, roles kept>", "changed": "<context, numbers, sentence shapes changed>"}`

REVISION: later you will get critiques of your drafts. For each one, fix what is said, keep what works,
re-solve, and write the full revised set to the new `OUT` you are given, in the same format plus
`"revision_notes": "<what you changed and why>"`. If a critique asks for something that would make the
question less like the real ones, say so in revision_notes and do not do it.

Rules: read only the inputs; no web; the only script you may run is
`node /Users/zakariabennis/Karman-Prep/.claude/worktrees/pattern-study-27c91d/scripts/bank/pattern-study/check-question.mjs <OUT>` (fix real problems it shows).
Never write into any git repository. Write files with the Write tool, or a Bash heredoc if a hook times
out. When done, reply with only: `done <count>`.

## Measured differences (labeled contrast, 2026-12-01, Probability)

A reader compared 10 of our questions that a blind judge caught with 10 real ones, labeled, and counted:

- Setting: 9 of our 10 used an everyday consumer, club or retail scene (club roster, shop stock, tickets,
  shipping, pets); 2 of 10 reals did. Real settings are mostly a study, science or lab classification,
  nature counts, physics data, an event venue, or test staples (dice, number lists, marbles). Use those
  kinds; a commercial scene only rarely, and then in neutral words (classified, distribution, frequency).
- Fraction choices reduced or computed: ours 3 of 7, reals 0 of 6. Write fraction choices as raw count
  over count from the data, unreduced, unless your source shows reduced ones.
- A large two-way table (more than 9 numbers, Total row and column) when the question uses only two of
  them: ours 3 of 10, reals 0 of 10. Keep tables the size the question needs.
- A wrong choice with no source in the numbers (a probability of 1, a denominator found nowhere):
  ours 4 of 8, reals 0 of 6 in that sample. Keep a loose choice only where your source has one, and
  even then build it from a number in the question.
- Math notation: write fractions as \(\frac{a}{b}\), never $\dfrac{a}{b}$.

## Choice sets (measured, labeled contrast of 10 caught vs 10 real, 2026-12-01)

- At most TWO wrong choices are textbook slips. Every wrong choice a named slip: ours 4/10, reals 1/10.
- The third wrong choice is either a number from the question echoed in the answer format (14 as
  0.14, 0.04 as 4) or a fresh loose value of about the right size (77 beside 15 and 120): reals 9/10
  have one of these, ours 3/10. Never copy a real item's loose values or its pattern (e.g. times 4 and
  times 6).
- A grid varies ONE part only: the numerator over a fixed total, or one numerator over each
  denominator. Never cross both (ours 3/10, reals 0/10).
- Fraction and whole-number choices run smallest to largest (reals always); decimal sets may be
  unsorted.

- Never an n/n choice (a probability of 1); never a clause that does no work in the solution (a student
  flagged both one question at a time).
- Typed keys: compute every listed decimal to six places before listing it. List the 4-digit truncation
  and the 4-digit rounding only when they differ (108/689 = 0.156749: only .1567 is right).

## Judge tells (circles rounds, 2026-12-01)

- Every given is used in the solution (a named center or point the work never needs reads as made).
- No impossible choice (an arc longer than the circle, a probability above 1): every wrong value must be one a student could reach.
- Plain letters in the reals' habit (A, B, C, O, P, Q); not unusual letters picked to look fresh.
- No added condition whose only job is to make the setup well defined, unless the reals add one.
- (rational rounds) Do not de-twin by stacking: a second simplification or an extra parameter added to a familiar real skeleton reads as made. Change one thing within the same step count, or drop the item.
- (rational rounds) Wrong choices come from student errors, not from re-running the setup; numbers need not cancel to a clean result if the reals' do not.
- (studies rounds) No choice copies more than about 60% of its words as one run from any real choice; say stock ideas (random assignment, sample too small, no change needed) in your own sentence shape. Keep choices matched in length and tone: the key must not be the longest or the only hedged one.
- (studies rounds, measured 2026-12-01, new-design items caught 6/6) Match the reals' density: stems of about 90 to 130 words (reals 76 to 160, mean about 105; ours ran 61 to 97), with the concrete procedure real items give: how the subjects were chosen and from where, what was measured and how, over what period, and the finding stated with the measured quantity named. Choices about 12 to 15 words each (reals 13.6). Wrong choices are tempting design features named in the stem (the length of the period, the sample size, unequal group counts, where the subjects came from), never throwaways (an outcome detail, a question not asked). Use the reals' stock asks ("an appropriate conclusion", "prevents the results from being generalized", "largest population to which the results can be generalized"), not "best supported".

## Structure change (rule a, orchestrator 2026-12-02)

A slot may carry `"change"`: one structural change you must make against its source. A near-copy (same
frame, same ask, new numbers) is now stopped everywhere, so the change is the point of the slot:

- `ask`: a different ask from the same situation (the source gives A and asks B; you give A and ask C,
  or give B and ask A);
- `data_form`: the same idea given in a different form (sentence, equation, list, unit-circle point,
  fraction of a turn, table);
- `order`: the same steps in a different order (convert first, then combine; or combine, then convert);
- `inverse`: the inverse question (from the answer back to the given);
- `format`: multiple choice becomes typed, or typed becomes multiple choice, with the ask reworded to fit.

Make that ONE change, honestly, and keep everything else at the source's level and register. Never
stack (two changes at once, or an extra step bolted on to look different). The result must not be the
frame of ANY real item in LEVEL_REALS either: if the change lands on another real's frame and ask, pick
the other change type allowed by the slot's `alt`, or say so in `changed` and write the closest honest
version. Add `"change_made": "<which type, in one sentence>"` to each output line.

## Pure-math number variants (founder, 2026-12-02)

When the brief says `pure_math: true` and a slot has `"mode": "variant"`, write a NUMBER VARIANT of the
source: keep its wording, notation and frame (steps 2 and 5 on new context and sentences do not apply),
and change the numbers for real. Not scaled, not shifted by a constant, not keeping the source's
relation between them, and with a key that is not the source's key. Keep the difficulty: the same steps,
the same traps, numbers of the same size and awkwardness (if the source's answer is not round, yours is
not).

Then rebuild the answer set from mistakes on YOUR numbers, as `grader-choices.md` checks it:

- every wrong choice is a named plausible mistake, and one is the trap for the commonest mistake;
- at most one loose choice, only if the source's set has one, and plausible in size and form;
- nothing absurd;
- no giveaway: the key must not be the only one of its form;
- never the source's choices with new values swapped in.

What stopped variants on the first pass (exponents round 1, 16 of 30): numbers that barely moved;
the source's relation kept (same product, same total, same multiplier); the source's choices in the same
order with the same key letter; a choice eliminable at a glance by its form; an odd extra coefficient
added only to make the answer awkward. So: the numbers must move enough to change the working, and
neither the choice order nor the relation between the numbers may mirror the source's.

Two variants of one source (different slots) must differ from each other the same way. Typed answers:
not guessable, not trivially round where the source's is not. Add `"mistakes": {"B": "...", ...}` to each
output line.

## Figure variants (founder and orchestrator, 2026-12-02)

When a slot's source has a `figure_spec` (and the brief says the figure is drawn), write the number
variant as above AND its figure: the source's `figure_spec` with its numbers and labels changed to match
your question, in the same JSON shape (`type`, `version`, `parts`, `labels`, `marks`, `notToScale`,
`frame`). Output it as `figure_spec` on your line. The code gate (`figure-gate.ts`) and the FIGURE
grader (`grader-figure.md`) check it.

- Same type, the same kinds of parts and marks, the same `notToScale` as the source. Point and line ids
  may stay; their positions must move to fit your numbers.
- Move the coordinates the way a new question's figure would: an angle labeled 70 is drawn near 70 (it
  need not be exact when the figure is not to scale, but never far from it and never the other kind of
  angle). Never the source's exact coordinates with new labels, and never the source mirrored or rotated
  with the same numbers.
- Every number in a label is stated in your text, except where the source's figure shows a number its
  own text leaves out: you may do the same, no more often.
- Points named as lying on a line (`on`) lie on it; parallel lines stay parallel; lengths and angles you
  state are possible together (angles of a triangle sum to 180, sides satisfy the triangle inequality).
- No giveaway: never label the unknown with its value, and add no mark (tick, arc, right-angle box) the
  source lacks.
- Scatter: regenerate the points to fit your numbers and your stated fit line, with the same count and
  a similar spread as the source's; never the source's points shifted by a constant. A fit line's
  `latex` matches the line your text states.
- Keep every coordinate inside the source's canvas (the same range of x and y as the source's points),
  so nothing is cut off and labels have room.
