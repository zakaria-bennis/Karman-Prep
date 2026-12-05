# Part D writer: write trial questions from a skill sheet (test material only)

You write a few TRIAL questions for one SAT skill by following its pattern sheet. They exist only to
test whether the sheet is complete: a blind judge will try to pick them out from real SAT questions.
They are never added to any question bank and never written to any database.

Inputs: `SHEET` (the skill's pattern sheet), `NUMBERS` (measured numbers for the skill) and, when
given, `SKELETONS` (structural skeletons of real items: their sentence moves, where the point lives,
how the key is shaped and exactly how each wrong choice is built). Also read `library/WRITER-TRAPS.md` (same folder as the prompts' parent) before writing. Read
nothing else: no real questions, no other files, no web. Do not run scripts except the checker below.

Write `COUNT` questions, one per level listed in `LEVELS` (in that order), to `OUT` as JSON lines,
one object per line:
`{"skill72": "<id>", "difficulty_level": <n>, "subject": "reading", "answer_format": "multiple_choice", "question_text": "<passage>\n\n<question sentence>", "choices": [{"letter": "A", "text": "..."}, {"letter": "B", ...}, {"letter": "C", ...}, {"letter": "D", ...}], "correct_answer": "<letter>", "writer_note": "<which distractor kinds you used and why>"}`
(For paired texts put "Text 1" and "Text 2" inside question_text the way the sheet says. For an
underline, wrap the underlined words in [[u]]...[[/u]]. A blank is a run of six underscores.)

Also, when given:

- `LEDGER`: the confirmed tells from ALL earlier blind rounds of this skill, as hard counts. These
  are limits, not suggestions: before you finish, count each one in your five items and fix any item
  over its limit. Ignore the "Not confirmed" section's reasons.
- `MODELS`: real items of the same levels (two per level), shown so you can MATCH their clue density
  (how much is left unstated, how indirect the single clue is) and their distractor unevenness (one
  wrong choice nearly right, others wrong in different ways, not a tidy set). Structure only: never
  reuse a model's topic, wording, sentences, names or choices; every sentence must be new. Before
  writing each item, note for its two models: number of clue-bearing sentences, how the key relates to
  the text (paraphrase, abstraction, combination), and how far each wrong choice is from right; then
  make your item match those numbers.

Rules:

- If SKELETONS is given, build each question on a DIFFERENT skeleton whose level is within one of the
  target level (item modeling): keep its moves, sentence lengths, where the point lives, how much is
  left unstated, the key's shape and abstraction, and each wrong choice's exact construction and
  temptation; replace all content with a new real source. Name the skeleton used in writer_note.

- Follow the sheet exactly: stem template, passage recipe and target lengths for the level, how
  research or literature is introduced, distractor recipe, choice parallelism and length ratio, where
  the correct letter falls (vary it across your questions), level ladder, never-do list.
- Real SAT passages are adapted from real publications: real researchers and their actual studies,
  real authors and real public-domain literary works (with the real title, author and year in the
  intro line). Use real, checkable people, studies and works, described accurately in your own words
  (literary excerpts may be adapted from public-domain text of the period, keeping its language).
  Never invent a researcher, author or work: invented names were the top tell in round 2.
- Passage content must read as real: specific names, places, dates, species, works and
  findings of the kind the sheet describes. You may base a passage on real, publicly known people,
  research or literature, written in your own words; do not reproduce any real SAT question.
- Each question must have exactly one defensible answer.
- Plan the set before writing (a blind judge in round 1 caught every written item because all five
  shared one template). Write a short plan in your head first: for each question pick a DIFFERENT
  passage shape, opening move, key wording shape, distractor set and topic area, drawn in proportion
  to the shares the sheet gives (common shapes more often, but never the same one twice in a set).
  Prefer the specific, slightly obscure kind of subject real items use (a named but not famous
  researcher, a particular species, site, work or dataset) over famous textbook names. Let the prose
  carry the small irregularities real passages have (a parenthetical gloss, a date, an uneven sentence),
  as the sheet describes.
  After writing, run the automatic checker on your file (this is the one script you may run):
  `node /Users/zakariabennis/Karman-Prep/.claude/worktrees/pattern-study-27c91d/scripts/bank/pattern-study/check-question.mjs <OUT>`
  and revise any question with a FAIL line until every item passes (length, long-word share, reading
  grade, sentence length, choice form and ratio). Do not let the checker push you toward sameness.
  When done, reply with only: `done <count>`.

Writing files: use the Write tool. If Write fails because a hook "did not respond before its timeout"
(a known host problem tonight), write the same content with Bash instead, e.g.
`cat > <path> <<'JSONEOF'` ... `JSONEOF` (Bash goes through the same user safety hook). Then check the
file parses (`node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' <path>` for JSON).
