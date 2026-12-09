# Pattern catalog: every kind of pattern we track in a real SAT question

Pattern study, 2026-11-29. A **pattern kind** is one thing about a question that can be measured by
script (**M**, field name in `features.mjs` / `results/real-stats.json`) or judged by a reader (**J**,
field name in the reader checklists `prompts/reader-rw.md` and `prompts/reader-math.md`). The values each
skill takes are in `sheets/<skill>.md` (the pattern sheets), `results/skills/<skill>.md` (measured
numbers) and `tallies/` (what readers recorded). Scope: **All**, **RW** (Reading and Writing) or **Math**.

Each kind lists how it is measured, and the real bank's section-level value where one number says it
(median, middle half in brackets). Full distributions by skill and level are in `results/`.

## A. Format and layout (13)

| #   | Kind                                                                      | Scope | How                                | Real value                                                   |
| --- | ------------------------------------------------------------------------- | ----- | ---------------------------------- | ------------------------------------------------------------ |
| 1   | Answer format (multiple choice vs student-produced response)              | All   | M `spr`                            | RW 100% multiple choice; Math 26% student-produced           |
| 2   | Number of choices                                                         | All   | M `choice_count`                   | always 4 when multiple choice                                |
| 3   | Position of the correct letter                                            | All   | M `correct_letter`                 | RW A 24%, B 26%, C 25%, D 26%; Math D slightly high (28%)    |
| 4   | Single text vs paired texts (Text 1 / Text 2)                             | RW    | M `paired`, J `genre=paired_texts` | only the two cross-text skills pair texts                    |
| 5   | Intro line naming the source ("The following text is adapted from…")      | RW    | M `has_intro`, `adapted_from`      | literature only; see sheets                                  |
| 6   | Student-notes format (bulleted notes + goal)                              | RW    | M `notes_format`, `bullets`        | only the four notes skills                                   |
| 7   | Blank present, and how many                                               | RW    | M `blanks`                         | never more than one                                          |
| 8   | Where the blank sits (relative position, at the very end or mid-sentence) | RW    | M `blank_pos`                      | per skill (word skills mid-text; argument/transition at end) |
| 9   | Underline present and where                                               | RW    | M `underlines`, `underline_pos`    | only function-of-a-sentence and similar                      |
| 10  | Figure kind (table, bar, line, scatter, geometry, plane graph, none)      | All   | M `figure`                         | RW 95% none, 4% table, 1% graph; Math 88% none               |
| 11  | Italics for titles and terms                                              | RW    | M `has_italic`                     | 15% of passages                                              |
| 12  | Lists shown as bullets                                                    | RW    | M `bullets`                        | notes questions only                                         |
| 13  | How math is typeset (storage only, not a pattern a student sees)          | Math  | M `m_typeset_markup`               | mixed in the bank; render the same                           |

## B. Passage length and sentence shape (12)

| #   | Kind                                                                   | Scope | How                     | Real value                               |
| --- | ---------------------------------------------------------------------- | ----- | ----------------------- | ---------------------------------------- |
| 14  | Passage length in words                                                | RW    | M `passage_words`       | 61 (45–87); 90% within 15–116; max 173   |
| 15  | Passage length band                                                    | RW    | M `passage_band`        | 41% 40–69 words, 25% 70–99, 19% under 40 |
| 16  | Sentences per passage                                                  | RW    | M `passage_sentences`   | 2 (2–4)                                  |
| 17  | Every sentence's length                                                | RW    | M `sentence_len_all`    | see overview; long sentences are normal  |
| 18  | Median sentence length per passage                                     | RW    | M `sentence_len_median` | 23 (15–31) words                         |
| 19  | Longest sentence per passage                                           | RW    | M `sentence_len_max`    | by skill                                 |
| 20  | Reading grade (Flesch-Kincaid)                                         | RW    | M `fk_grade`            | 14.0 (10.4–17.9)                         |
| 21  | Share of long words (3+ syllables)                                     | RW    | M `long_word_share`     | 19% (14–24%)                             |
| 22  | Distinct-word ratio                                                    | RW    | M `type_token`          | 0.77 (0.70–0.83)                         |
| 23  | Capitalized names per 100 words (people, places, institutions, titles) | RW    | M `proper_nouns_per100` | 9.0 (4.4–15.4)                           |
| 24  | Numbers inside the passage                                             | RW    | M `numbers_in_passage`  | by skill (data skills high)              |
| 25  | Sentence-by-sentence moves (claim > evidence > blank …)                | RW    | J `structure`           | sheets                                   |

## C. Punctuation (8)

| #   | Kind                                                                 | Scope | How                                             |
| --- | -------------------------------------------------------------------- | ----- | ----------------------------------------------- |
| 26  | Commas per 100 words (passage)                                       | RW    | M `p_comma_per100`                              |
| 27  | Semicolons per 100 words                                             | RW    | M `p_semicolon_per100`                          |
| 28  | Colons per 100 words                                                 | RW    | M `p_colon_per100`                              |
| 29  | Dashes per 100 words (always a true em dash, never typed hyphens)    | RW    | M `p_dash_per100`                               |
| 30  | Parentheses per 100 words (glosses, definitions, Latin names)        | RW    | M `p_paren_per100`                              |
| 31  | Quotation marks per 100 words                                        | RW    | M `p_quote_per100`                              |
| 32  | Punctuation inside the choices (per question)                        | RW    | M `c_*_per_q`                                   |
| 33  | Punctuation-only choice sets (the four choices differ only in marks) | RW    | J `choice_parallelism.form=punctuation_variant` |

## D. Source, genre and topic (12)

| #   | Kind                                                                                                                                              | Scope | How                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------- |
| 34  | Genre (literary prose, poetry, drama, memoir/speech/letter, natural science, social science, history, arts/humanities, technology, student notes) | RW    | J `genre`                                         |
| 35  | Literary era (pre-1800 to 1950+)                                                                                                                  | RW    | J `literary_era`                                  |
| 36  | How the source is named (intro line with title, author, year; researcher named in text; none)                                                     | RW    | J `source_shown`, M `adapted_from`                |
| 37  | Topic area and spread across a skill                                                                                                              | RW    | J `topic_area`, `topic`                           |
| 38  | A year inside the passage                                                                                                                         | RW    | M `year_in_passage`                               |
| 39  | A named researcher or team ("and colleagues", "et al.")                                                                                           | RW    | M `named_researcher`, J `research_intro`          |
| 40  | A role noun for the expert (biologist, historian …)                                                                                               | RW    | M `researcher_role`, J `research_intro.role_noun` |
| 41  | Study language ("in a study", "experiment", "surveyed", "hypothesized")                                                                           | RW    | M `study_phrase`, J `research_intro.study_word`   |
| 42  | How research enters (pattern: Name + role + "found" + finding)                                                                                    | RW    | J `research_intro.pattern`                        |
| 43  | Hedge words per 100 words (may, suggest, likely)                                                                                                  | RW    | M `hedges_per100`, J `research_intro.hedges`      |
| 44  | Contrast words per 100 words (however, but, although)                                                                                             | RW    | M `contrast_per100`                               |
| 45  | Real-world context area in Math (pricing, travel, populations, surveys …)                                                                         | Math  | J `context_area`                                  |

## E. Voice and register (5)

| #   | Kind                                                                                                         | Scope | How                         |
| --- | ------------------------------------------------------------------------------------------------------------ | ----- | --------------------------- |
| 46  | Voice (first, third, second)                                                                                 | RW    | J `voice`, M `first_person` |
| 47  | Tense                                                                                                        | RW    | J `tense`                   |
| 48  | Register (academic, journalistic, literary, archaic)                                                         | RW    | J `register`                |
| 49  | How the passage opens (background fact, definition, named person and work, conventional view, puzzle, scene) | RW    | J `opening_move`            |
| 50  | How the passage closes (blank conclusion, researcher claim, implication, counterpoint, narrative beat)       | RW    | J `closing_move`            |

## F. The question (stem) (7)

| #   | Kind                                                                                                       | Scope | How                                |
| --- | ---------------------------------------------------------------------------------------------------------- | ----- | ---------------------------------- |
| 51  | Exact stem template and its frequency                                                                      | All   | M `stem_template` (3+ uses kept)   |
| 52  | Number of distinct stems per skill                                                                         | All   | M `distinct_stem_templates`        |
| 53  | Stem length in words                                                                                       | All   | M `stem_words`                     |
| 54  | The ask (last sentence) as a template                                                                      | Math  | M `ask_template`, J `ask_template` |
| 55  | What is asked vs given (value of V, value of 2V, interpretation of a number, which could be)               | Math  | J `asked`, `given`                 |
| 56  | Fixed phrases ("In the xy-plane", "where k is a constant", "the given equation", "According to the model") | Math  | J `wording_habits`                 |
| 57  | Notes goal sentence ("The student wants to…")                                                              | RW    | M `stem_template` GOAL slot        |

## G. Answer choices (13)

| #   | Kind                                                                                                  | Scope | How                                                               | Real value                                                   |
| --- | ----------------------------------------------------------------------------------------------------- | ----- | ----------------------------------------------------------------- | ------------------------------------------------------------ |
| 58  | Words in each choice                                                                                  | All   | M `choice_words_each`                                             | by skill                                                     |
| 59  | Longest / shortest choice ratio (characters)                                                          | All   | M `choice_len_ratio`                                              | RW 1.46 (1.25–1.78)                                          |
| 60  | Spread of choice lengths (coefficient of variation)                                                   | All   | M `choice_len_cv`                                                 | by skill                                                     |
| 61  | Where the correct choice ranks by length                                                              | All   | M `correct_len_rank`                                              | RW: single longest only 15%, single shortest 28%, middle 42% |
| 62  | Choice grammatical form (word, phrase, clause, full sentence, quotation, "To + verb", data statement) | RW    | M `choice_forms`, J `choice_parallelism.form`                     |
| 63  | All four choices start the same way                                                                   | RW    | J `choice_parallelism.shared_start`                               |
| 64  | Share of each choice's words found in the passage, correct vs wrong                                   | RW    | M `correct_overlap`, `wrong_overlap_mean`, `correct_overlap_rank` | II: correct 0.39, wrong 0.40 (the right answer paraphrases)  |
| 65  | Numeric choices in order (ascending, descending)                                                      | Math  | M `choices_order`                                                 | 74% of all-number sets ascending                             |
| 66  | Choice form in Math (number, expression, equation, interpretation sentence, ordered pair)             | Math  | J `choice_form`                                                   |
| 67  | Choice vocabulary level 1–5                                                                           | RW    | J `vocab_choices`                                                 |
| 68  | Choices drawn as tables or graphs                                                                     | All   | M `choice_has_table`                                              |
| 69  | Correct answer's logic (what makes it right)                                                          | All   | J `right_answer_logic`                                            |
| 70  | Hard words a student might not know (passage and choices)                                             | RW    | J `hard_words`                                                    |

## H. Wrong choices (distractors) (6)

| #   | Kind                                                                                                                                                                                                                                                                                                                                         | Scope | How                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------------- |
| 71  | Distractor type per wrong choice (RW: opposite, too broad, too narrow, true but irrelevant, half right, wrong scope, misreads data, unsupported inference, extreme language, wrong connotation, wrong logical relation, grammar error, punctuation error, recycled words, wrong part of text, describes not purpose, plausible but unstated) | RW    | J `distractors[].types`                                 |
| 72  | Distractor origin per wrong choice (Math: sign error, forgot to distribute, solved for the wrong quantity, stopped a step early, reciprocal, wrong operation, off by a factor, unit not converted, wrong formula, misread graph, slope/intercept swap, arithmetic slip)                                                                      | Math  | J `distractors[].origin`                                |
| 73  | Two flaws on one wrong choice (pairs)                                                                                                                                                                                                                                                                                                        | All   | tally `distractor_combos`                               |
| 74  | The set of three flaws in one question                                                                                                                                                                                                                                                                                                       | All   | tally `distractor_sets_per_question`                    |
| 75  | How close the distractors are by level                                                                                                                                                                                                                                                                                                       | All   | J `difficulty_drivers` (close_distractors), level notes |
| 76  | Distractors that reuse passage words with the wrong meaning                                                                                                                                                                                                                                                                                  | RW    | J `recycled_words`, M `wrong_overlap_mean`              |

## I. Math numbers and answers (12)

| #   | Kind                                                                          | Scope | How                                                 | Real value                                                         |
| --- | ----------------------------------------------------------------------------- | ----- | --------------------------------------------------- | ------------------------------------------------------------------ |
| 77  | Kind of answer (integer, fraction, decimal, expression, equation, radical/pi) | Math  | M `answer_kind`                                     | integer 48%, expression 18%, equation 15%, fraction 7%, decimal 5% |
| 78  | Negative answers                                                              | Math  | M `answer_neg`                                      | by skill                                                           |
| 79  | Size of the answer                                                            | Math  | M `answer_abs`, `answer_mag`                        | 10–99 43%, 1–9 25%, 100–999 16%                                    |
| 80  | Fraction denominators used                                                    | Math  | M `answer_den`                                      | small; by skill                                                    |
| 81  | Numbers in stem and choices                                                   | Math  | M `m_numbers`                                       | 7 (4–10)                                                           |
| 82  | Most digits in one number                                                     | Math  | M `m_max_digits`                                    | 2 (2–3)                                                            |
| 83  | Decimals, percents, money, units                                              | Math  | M `m_decimals`, `m_percent`, `m_money`, `m_units`   | by skill                                                           |
| 84  | Exponents, roots, pi                                                          | Math  | M `m_exponents`, `m_sqrt`, `m_pi`                   | by skill                                                           |
| 85  | Distinct variables and which letters                                          | Math  | M `m_var_count`, `m_variables`                      | 2 (1–3)                                                            |
| 86  | Equations set on their own line                                               | Math  | M `m_equation_lines`, J `representation`            | by skill                                                           |
| 87  | Function notation, inequalities, systems                                      | Math  | M `m_function_notation`, `m_inequality`, `m_system` | by skill                                                           |
| 88  | Word problem (25+ prose words) vs bare                                        | Math  | M `m_word_problem`                                  | 57% word problems                                                  |

## J. Math reasoning (5)

| #   | Kind                                                                                     | Scope | How                |
| --- | ---------------------------------------------------------------------------------------- | ----- | ------------------ |
| 89  | Steps an able student needs                                                              | Math  | J `steps`          |
| 90  | Clean ("nice") arithmetic                                                                | Math  | J `numbers.nice`   |
| 91  | A second skill mixed in, and which                                                       | Math  | J `second_skill`   |
| 92  | Representation (equation, table, graph, figure, words only, function definition, system) | Math  | J `representation` |
| 93  | Student-produced response notes (equivalent forms, fractions)                            | Math  | J `spr_note`       |

## K. Figures and tables (7)

| #   | Kind                                                                                              | Scope | How                                      |
| --- | ------------------------------------------------------------------------------------------------- | ----- | ---------------------------------------- |
| 94  | Table size (rows, columns)                                                                        | All   | M `table_rows`, `table_cols`             |
| 95  | Graph series count                                                                                | All   | M `chart_series`                         |
| 96  | Figure has a title or caption                                                                     | All   | M `figure_has_title`                     |
| 97  | Axis titles with units in parentheses                                                             | All   | J `figure.axis_titles`, `units_in_title` |
| 98  | "Not drawn to scale" note                                                                         | Math  | J `figure.scale_note`                    |
| 99  | What the question reads from the figure (one cell, a point, a trend, a comparison)                | All   | J `figure.what_is_read`                  |
| 100 | Kind of data in RW tables and graphs (field study counts, survey shares, measurements over years) | RW    | J `topic_area`, `other_patterns`         |

## L. Difficulty (5)

| #   | Kind                                                                                                                                                                              | Scope | How                                  |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------------------------------ |
| 101 | What changes from level 1 to 7 in length and grade                                                                                                                                | All   | M by-level medians (`skill_level:*`) |
| 102 | Passage vocabulary level 1–5 by difficulty                                                                                                                                        | RW    | J `vocab_passage`                    |
| 103 | What makes a question hard (dense sentences, abstract topic, archaic language, rare words, close distractors, multi-step inference, data plus text, subtle connotation, negation) | All   | J `difficulty_drivers`               |
| 104 | Level mix in the bank (how many of each level)                                                                                                                                    | All   | M `level` counts per skill           |
| 105 | Inference load / steps by level                                                                                                                                                   | All   | J `steps`, level notes               |

## M. Found by the blind tests (Part D) and checked on real items (9)

| #   | Kind                                                                             | Scope | How                                                                    |
| --- | -------------------------------------------------------------------------------- | ----- | ---------------------------------------------------------------------- |
| 106 | Serial (Oxford) comma in lists                                                   | RW    | M `no_serial_comma_lists` (real: 383 with vs 37 without; checker gate) |
| 107 | Clue load: how many words or clauses pin the answer, and whether any restates it | RW    | J (reviser counts per round)                                           |
| 108 | Unstated step: what the student must supply that the text never says             | RW    | J                                                                      |
| 109 | Rival explanation named in the passage (real items rarely do; written ones did)  | RW    | J                                                                      |
| 110 | Distractor-set shape within one item (mirror set vs uneven near-misses)          | RW    | J                                                                      |
| 111 | Named real source rate per set (researcher, study, year, place)                  | RW    | J, counted per set of 5                                                |
| 112 | Incidental detail the logic never uses (count by level)                          | RW    | J                                                                      |
| 113 | Set-level sameness (passage arc, key frame, distractor set shared across items)  | All   | J                                                                      |
| 114 | Near-duplicate variants of one real item in the bank                             | All   | M (word-overlap check in `partd.mjs`)                                  |

**Total: 114 pattern kinds** (61 measured by script, 53 judged by readers; some are both).
