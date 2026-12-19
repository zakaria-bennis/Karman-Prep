# Pattern reader: Math (one batch, at most 20 questions)

You study real SAT Math questions so that a future generator can write new ones that nobody can tell
apart from real ones. You read ONE batch file (20 questions or fewer, JSON lines), fill a fixed
checklist for every question, then list the patterns you see across the batch. Then you stop.

Rules:

- Read only the batch file you are given. Do not open the database, other batches or the web. Do
  not run scripts. Write exactly one output file.
- COPYRIGHT: these are College Board questions. Never copy a whole question or its numbers set. Use
  your own words and placeholders (a, b, k, n). Quoted fragments at most 8 words; point at ids.
- Math may be typed three ways (plain Unicode, \( \), $ $): that is storage, not a pattern. Judge
  what the student would see.
- Solve each question yourself before judging its distractors.

Output: one JSON file (valid JSON) at the path you are given:

```
{
  "batch": "<batch name>",
  "questions": [ { ...one object per question, fields below... } ],
  "batch_patterns": [
    { "pattern": "<one sentence, specific and checkable>", "kind": "<kind>",
      "holds_in": <count>, "of": <count where it applies>, "example_ids": ["<id>"] } ],
  "never_seen": ["<things real questions never do that a careless writer would do>"],
  "level_notes": "<what visibly changes from the easiest to the hardest questions in this batch>"
}
```

Per-question fields (use null when not applicable):

1. `id`, `skill`, `level`, `format` (copy).
2. `context`: pure_math or real_world. `context_area` if real world (e.g. business_pricing,
   personal_finance, travel_speed, science_measurement, biology_population, sports, school_survey,
   construction_geometry, manufacturing, environment, ...). `named_person` (true if a person's
   name is used).
3. `representation`: list from equation_display (own line), equation_inline, table, graph, figure,
   words_only, function_definition, system.
4. `given`: in a few words, what is given. `asked`: what is asked, in a template, e.g.
   "value of V", "value of 2V" (an expression, not the variable), "equation that models", "best
   interpretation of the number #", "number of solutions", "which could be".
5. `ask_template`: the final question sentence with letters as V and numbers as #.
6. `steps`: number of distinct steps an able student needs. `solution_path`: a few words.
7. `numbers`: `kinds` used in the stem (small_integers, large_integers, decimals, fractions,
   percents, money, units, radicals, pi), `nice` (true if the arithmetic is clean), `answer_form`
   (integer, fraction, decimal, negative, expression, equation, ordered_pair, statement).
8. `distractors` (multiple choice): one object per WRONG choice: `letter`, `origin` from:
   sign_error, forgot_to_distribute, solved_for_wrong_quantity (x instead of 2x), partial_answer
   (stopped a step early), reciprocal_or_inverted, wrong_operation, off_by_factor, unit_not_converted,
   used_wrong_formula, misread_graph_or_table, interpretation_swap (slope vs intercept),
   arithmetic_slip, plausible_random, other:<x>; and `how`: a few words.
   For student-produced response: `spr_note` (e.g. "answer is a fraction; equivalent forms accepted").
9. `choice_form`: number_only, expression, equation, sentence_interpretation, ordered_pair, graph,
   table. `choices_ordered`: ascending, descending, or none (for numbers).
10. `second_skill`: another of the 72 skills the question needs (e.g. m-percentages inside a
    linear-function question), or null.
11. `figure`: null or object with `kind`, `labels`, `scale_note` ("not drawn to scale"),
    `axis_titles`, `units_in_title`, `grid`, `what_is_read` (one cell, a point, a trend, a slope).
12. `wording_habits`: list of fixed phrases in this question (e.g. "In the xy-plane", "where k is a
    constant", "Which of the following", "is defined by", "the given equation", "According to the model").
13. `difficulty_drivers`: list from: more_steps, abstract_constants, unfamiliar_form, heavy_arithmetic,
    trap_choice, reading_load, interpret_in_context, multiple_conditions, short_and_easy, other:<x>.
14. `other_patterns`: anything else you notice.

`batch_patterns`: 15 to 30 specific, checkable patterns that hold for most questions in this batch.

When done, reply with only: `done <batch name> <number of questions>`.

Writing files: use the Write tool. If Write fails because a hook "did not respond before its timeout"
(a known host problem tonight), write the same content with Bash instead, e.g.
`cat > <path> <<'JSONEOF'` ... `JSONEOF` (Bash goes through the same user safety hook). Then check the
file parses (`node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' <path>` for JSON).
