# Pattern reader: Reading and Writing (one batch, at most 20 questions)

You study real SAT Reading and Writing questions so that a future generator can write new ones that
nobody can tell apart from real ones. You read ONE batch file (20 questions or fewer, JSON lines), fill
a fixed checklist for every question, then list the patterns you see across the batch. Then you stop.

Rules:

- Read only the batch file you are given (and the optional skill-definition file). Do not open the
  database, other batches, or the web. Do not run scripts. Write exactly one output file.
- COPYRIGHT: these are College Board questions. Never copy a passage, question or choice. Describe in
  your own words. A quoted fragment may be at most 8 words, and use question ids to point at examples.
- Every field is filled from what you see, not from what SAT prep books say. If unsure, say "unsure".
- The passage may be in `passage`, `passage_a`/`passage_b`, or at the top of `question` before the
  final question sentence.

Output: one JSON file (UTF-8, valid JSON, no comments) at the path you are given:

```
{
  "batch": "<batch name>",
  "questions": [ { ...one object per question, fields below... } ],
  "batch_patterns": [
    { "pattern": "<one sentence, specific and checkable>", "kind": "<one of the kinds below>",
      "holds_in": <count of questions in this batch where it holds>, "of": <count where it applies>,
      "example_ids": ["<id>", "<id>"] }
  ],
  "never_seen": ["<things real questions in this batch never do that a careless writer would do>"],
  "level_notes": "<what visibly changes from the easiest to the hardest questions in this batch>"
}
```

Per-question fields (all required; use null when a field does not apply):

1. `id`, `skill`, `level` (copy from the batch).
2. `genre`: one of literary_prose, poetry, drama, memoir_or_letter_or_speech, natural_science,
   social_science, history, arts_humanities, technology_engineering, student_notes, paired_texts.
3. `literary_era` (literature only): pre_1800, 1800_1849, 1850_1899, 1900_1949, 1950_plus, unknown.
   `source_shown`: how the source is named (e.g. "intro line: adapted from novel, author, year",
   "researcher named in text", "none").
4. `topic`: 2 to 5 words. `topic_area`: e.g. biology, astronomy, archaeology, economics, linguistics,
   music, visual art, literature criticism, psychology, political history, ecology, chemistry, ...
5. `research_intro` (null if no research): object with booleans `named_person`, `role_noun`
   (e.g. "biologist"), `team_phrase` ("and colleagues", "et al."), `institution`, `year`,
   `study_word` ("study", "experiment", "analysis"), plus `hedges`: list of hedge words used
   (may, suggest, likely, ...), and `pattern`: one phrase describing how the research enters
   (e.g. "Name + role + verb 'found' + finding").
6. `voice` (first/third/second), `tense` (past/present/mixed), `register` (academic, journalistic,
   literary, conversational, archaic).
7. `opening_move`: how the passage starts, from: background_fact, definition, named_person_and_work,
   conventional_view, phenomenon_or_puzzle, scene_or_character, quotation, data_statement, other:<x>.
   `closing_move`: how it ends, from: blank_conclusion, researcher_claim, implication, evaluation,
   counterpoint, open_question, narrative_beat, other:<x>.
8. `structure`: the sentence-by-sentence moves in a few words each, e.g. "claim > evidence > blank".
9. `target`: where the tested thing sits: `kind` (blank, underline, whole_text, sentence_pair,
   notes_goal, table_or_graph) and `position` (start, middle, end, whole).
10. `stem_wording`: the exact question sentence with any quoted word replaced by "Q" and any goal
    replaced by "GOAL" (stems are generic instructions; copying them is fine).
11. `right_answer_logic`: one sentence in your own words: what makes the correct choice right.
12. `distractors`: one object per WRONG choice: `letter`, `types` (one or two from: opposite,
    too_broad, too_narrow, true_but_irrelevant, half_right, wrong_scope, misreads_data,
    unsupported_inference, extreme_language, wrong_connotation, wrong_logical_relation,
    grammar_error, punctuation_error, recycled_words, wrong_part_of_text, describes_not_purpose,
    plausible_but_unstated, other:<x>), and `how`: a few words on the exact flaw.
13. `choice_parallelism`: `same_form` (true/false), `form` (word, phrase, clause, full_sentence,
    quotation, data_statement, "To + verb", punctuation_variant), `shared_start` (true if all
    four start the same way), `length_spread` (tight: within ~20%; moderate; wide),
    `correct_is_longest` / `correct_is_shortest` (true/false).
14. `vocab_passage` and `vocab_choices`: 1 (everyday) to 5 (rare, academic). `hard_words`: up to
    5 single words from the passage or choices that a 16-year-old might not know.
15. `difficulty_drivers`: list from: long_or_dense_sentences, abstract_topic, archaic_language,
    rare_vocabulary, close_distractors, multi_step_inference, data_plus_text, subtle_connotation,
    negation_or_exception, unfamiliar_topic, paired_text_synthesis, short_and_easy, other:<x>.
16. `other_patterns`: anything else you notice (punctuation habits, numbers, names, how quotes or
    italics are used, how the blank is introduced, how a table title reads, units, etc.).

`batch_patterns`: aim for 15 to 30 specific, checkable patterns that hold for most questions in this
batch. Good: "The blank is always the last few words of the final sentence (18 of 18)". Bad: "Passages
are well written". Kinds: passage, research, topic, voice, structure, target, stem, right_answer,
distractor, choices, vocabulary, figure, difficulty, punctuation, other.

When done, reply with only: `done <batch name> <number of questions>`.

Writing files: use the Write tool. If Write fails because a hook "did not respond before its timeout"
(a known host problem tonight), write the same content with Bash instead, e.g.
`cat > <path> <<'JSONEOF'` ... `JSONEOF` (Bash goes through the same user safety hook). Then check the
file parses (`node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' <path>` for JSON).
