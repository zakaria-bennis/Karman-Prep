# Reviewer checklist: could this question pass as a real SAT question?

Pattern study, 2026-11-29. Score a new question item by item: **pass** or **fail**. Run the automatic
checker first (`node scripts/bank/pattern-study/check-question.mjs <file>`); it covers the measurable
items marked **[auto]**. The rest need a reader. Then open the skill's sheet (`sheets/<skill>.md`)
and score its own items (section "Skill items" at the end of each sheet: its stem templates, distractor
recipe, level ladder and never-do list).

A question ships only if every **gate** passes and no more than two **hints** fail. Gates are items
real questions pass at least 97% of the time (see `CHECKER-CALIBRATION.md`).

## 1. Every question (both sections)

| #   | Item                                                                                                | Kind               |
| --- | --------------------------------------------------------------------------------------------------- | ------------------ |
| 1   | Four choices (multiple choice) or a single typed answer (student-produced response, Math only)      | gate [auto]        |
| 2   | The stem is one of the skill's real stem templates, word for word (Reading and Writing)             | gate [auto]        |
| 3   | Exactly one choice is defensibly right; a careful expert would not argue for a second one           | gate               |
| 4   | Every wrong choice is wrong for a reason that has a name in the skill's distractor recipe           | gate               |
| 5   | The correct letter's position over a batch is about even (each letter 15% to 35%)                   | gate [auto, batch] |
| 6   | The correct choice is not the single longest more often than real questions (RW 15%, Math 12%)      | gate [auto, batch] |
| 7   | Choices are parallel: same grammatical form, longest/shortest length ratio inside the skill's range | strong hint [auto] |
| 8   | No dashes typed as two hyphens; never more than one blank                                           | gate [auto]        |
| 9   | Level matches the skill's level ladder (length, vocabulary, steps, distractor closeness)            | gate               |
| 10  | Nothing in the question needs outside knowledge beyond what the skill tests                         | gate               |

## 2. Reading and Writing

| #   | Item                                                                                                                                                  | Kind                             |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| 11  | Passage length inside the skill-and-level range (middle 90% of real)                                                                                  | strong hint [auto]               |
| 12  | Sentence length and the share of long words inside range (real passages are dense: median sentence 23 words, about one word in five has 3+ syllables) | strong hint [auto]               |
| 13  | Reading grade (Flesch-Kincaid) inside range                                                                                                           | hint [auto]                      |
| 14  | Specific, real-sounding detail: names of people, places, works, species, institutions (real: about 9 capitalized names per 100 words)                 | strong hint [auto: proper names] |
| 15  | Research is introduced the real way for the skill (name + role + what they did + finding; hedges such as "suggests", "may")                           | gate                             |
| 16  | Literary passages carry an intro line naming the work, author and year, and use the period's language                                                 | gate                             |
| 17  | The passage is not about test-taking, schools of the reader's age, or a generic "a recent study showed" with no detail                                | gate                             |
| 18  | The blank or underline sits where the skill puts it (see sheet)                                                                                       | gate [auto where fixed]          |
| 19  | The correct choice paraphrases; it does not copy the passage's wording more than the wrong choices do                                                 | hint [auto: word reuse]          |
| 20  | Wrong choices are tempting: each is either true elsewhere in the text, half right, or uses passage words in a wrong claim                             | gate                             |
| 21  | Topic comes from the skill's real spread (science, social science, history, arts, literature) and is not repeated across a batch                      | strong hint                      |
| 22  | Titles and terms in italics where real questions would italicize them                                                                                 | hint                             |
| 23  | Punctuation rates (semicolons, colons, dashes, parentheses) not above the skill's real rate                                                           | hint [auto]                      |

## 3. Math

| #   | Item                                                                                                                                               | Kind                              |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| 24  | The ask is a real SAT ask (e.g. "What is the value of x?", "Which equation defines f?", "best interpretation of # in this context")                | strong hint [auto: recurring ask] |
| 25  | Numbers are SAT-sized (most numbers one to three digits; answer usually an integer or a simple fraction)                                           | strong hint [auto]                |
| 26  | The answer kind is one real questions of the skill use (integer, fraction, expression, equation)                                                   | gate [auto]                       |
| 27  | Each wrong choice comes from a named slip (sign error, forgot to distribute, answered x when asked 2x, stopped a step early, slope/intercept swap) | gate                              |
| 28  | All-number choices are in ascending order (real: about three sets in four)                                                                         | strong hint [auto: choices_order] |
| 29  | Real-world contexts are plain and practical (prices, rates, populations, measurements) with units stated once                                      | strong hint                       |
| 30  | Fixed phrasing: "In the xy-plane", "where k is a constant", "the given equation", "According to the model"                                         | hint                              |
| 31  | Figures follow real conventions: axis titles with units, "Note: Figure not drawn to scale." when angles are not to scale                           | gate where a figure exists        |
| 32  | Student-produced response answers are typeable in five characters (or six with a minus sign)                                                       | gate                              |
