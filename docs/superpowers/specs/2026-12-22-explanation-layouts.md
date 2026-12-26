# How each kind of SAT question is explained, and how ours now are

The founder asked for research on how each question type is taught and explained online, then a layout
for each type, short to read, that opens into the full step by step (2026-12-22).

**How this was researched.** Prep sites and research papers were read through search results, which give a
summary of each page and not the whole of it, so open a page before quoting it. Only ideas were used: no
wording and no question here or in the product comes from any of them.

## What we found

**What the good explanations share**

- They do the same three things in the same order: point at the words or numbers that decide it, say the
  answer in plain words, then say why each other choice fails.
- A wrong choice gets a name for its mistake ("true, but not what was asked"), not a paragraph.
- Each type has one habit that settles it. That habit is what the layouts below draw.

**What the research on learning says**

- Splitting an explanation into pieces the reader moves through helps. A review found it did in ten of ten
  comparisons; a later study with a worked example found a smaller gain
  ([Cambridge Handbook of Multimedia Learning](https://www.cambridge.org/core/books/cambridge-handbook-of-multimedia-learning/principles-for-managing-essential-processing-in-multimedia-learning/A9E77D0172F905AC957689D1771E2888)).
- Words beside the thing they explain beat words in a list elsewhere, across 58 comparisons
  ([Schroeder and Cenkci, 2018](https://doi.org/10.1007/s10648-018-9435-9)). Later work doubts the size of
  the effect, not its direction.
- Saying why an option is right or wrong is thought to teach more than only marking it
  ([Butler and Roediger, 2008](https://pubmed.ncbi.nlm.nih.gov/18491500/)).
- We found no source for how long an explanation should be. "Ten seconds" is our own rule.

**How each type is taught**

| Type                           | The habit that is taught                                                                  | The usual wrong choice                                | Read more                                                                                                                                                                                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Words in context               | Cover the choices, find the clue, say your own word, then match                           | Close but not exact; the word's common meaning        | [PrepMaven](https://prepmaven.com/blog/test-prep/sat-vocabulary-strategy/), [UWorld](https://collegeprep.uworld.com/blog/words-in-context-sat-reading-and-writing-strategies/)                                                               |
| Main idea, purpose, inference  | Say it in one sentence first, then point to the line that proves it                       | Too narrow, too strong, half right, never said        | [Albert](https://www.albert.io/blog/central-idea-sat-reading-and-writing-review/), [Magoosh](https://magoosh.com/sat/common-sat-critical-reading-traps/)                                                                                     |
| Two texts                      | One short line for each author, then agree or disagree ("yes, but")                       | Right about one text, wrong about the other           | [PrepMaven](https://prepmaven.com/blog/test-prep/sat-cross-text-connections-strategy/), [Albert](https://www.albert.io/blog/compare-and-contrast-a-sat-reading-and-writing-test-guide/)                                                      |
| Tables and graphs              | Read the claim first, then the numbers it needs                                           | True in the table, but no help to the claim           | [PrepScholar](https://blog.prepscholar.com/command-of-evidence-sat-reading), [Albert](https://www.albert.io/blog/quantitative-evidence-sat-reading-and-writing-review/)                                                                      |
| Grammar                        | Name the rule. Is each side a full sentence? Cross out what sits between subject and verb | A comma alone; the verb that matches the nearest noun | [Albert](https://www.albert.io/blog/sat-punctuation-rules-sat-reading-and-writing-review/), [PrepScholar](https://blog.prepscholar.com/subject-verb-agreement-on-sat-writing-strategies-and-practice)                                        |
| Transitions                    | Name how the two ideas are joined before looking at the choices                           | Fine as grammar, wrong as logic                       | [UWorld](https://collegeprep.uworld.com/blog/sat-transition-questions-words-and-phrases/), [PrepMaven](https://prepmaven.com/blog/test-prep/sat-transitions-questions/)                                                                      |
| Notes                          | Read the goal first and check each choice against it alone                                | True to the notes, but not the goal                   | [PrepMaven](https://prepmaven.com/blog/test-prep/sat-rhetorical-synthesis-strategy/)                                                                                                                                                         |
| Equations, functions, percents | Write each line under the last and say what was done; type it when that is quicker        | Stopping a step early; the wrong base for a percent   | [Albert, systems](https://www.albert.io/blog/system-of-linear-equations-made-simple-a-sat-math-study-guide/), [Albert, percents](https://www.albert.io/blog/mastering-percentages-for-sat-math-from-percentage-discounts-to-growth-factors/) |
| Geometry and trig              | Label the figure before any algebra                                                       | Opposite and adjacent swapped                         | [PrepScholar](https://blog.prepscholar.com/sat-trigonometry)                                                                                                                                                                                 |
| Probability from a table       | "Given that" picks the row or column to divide by                                         | Dividing by everyone                                  | [Albert](https://www.albert.io/blog/probability-and-conditional-probability-a-friendly-sat-math-guide/)                                                                                                                                      |

## What we built

Every explanation has the same three layers.

1. **The short view.** One line, then a drawing of this very question. Nothing to open.
2. **The question itself, marked.** The words that decide it are lit in the passage, the table's cells or
   the graph's bars. Each wrong choice says on itself, in a few words, where it goes wrong.
3. **Step by step.** One press opens the full explanation in place, every word of it. Next and Back move
   from step to step, and the step in hand lights its own words in the passage.

What is drawn in the short view depends on the type (`src/lib/explanations/layouts.ts`):

| Layout                 | Drawn                                                                                                                        | Why this one                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Word                   | The sentence with the answer in the blank, the clue lit. For "as used in the text", the meaning is written over the word     | The clue and the answer are read together, which is how the choice is checked |
| Reading                | The answer in one sentence, then the one or two quotes that prove it. Press a quote and the passage goes to it               | The habit is "point to the line"                                              |
| Two texts              | A line for each author with the word that joins them between ("Yes, but")                                                    | Most misses get one author right, so both are always in view                  |
| Data                   | Only the numbers the claim needs, side by side, with bars when they can be compared                                          | It shows what to ignore as much as what to read                               |
| Grammar                | The rule by name, then the sentence set right                                                                                | A rule can be used again; a correction cannot                                 |
| Transition             | The first idea, the link and what it means, the second idea                                                                  | The link is named before the word that says it                                |
| Notes                  | The goal, then what the right answer does for it; the notes it uses are lit                                                  | Every wrong choice is true, so the goal has to come first                     |
| Math                   | The work, a line at a time, with what was done beside each line                                                              | As it is written on a board                                                   |
| Math on the calculator | Karman's own calculator. Each press of Next types a line and says why; Back takes it away. "By hand" stays closed underneath | Asked for by the founder                                                      |

**Where the words come from.** An explanation can be stored in parts
(`src/lib/explanations/schema.ts`, column `quiz_questions.explanation_parts`). None in the live bank is yet,
so the bank's plain text is read into the same parts (`from-text.ts`). When a text does not fall into
parts it is shown whole, as it was before. The full steps never leave a word out; tests hold that over
every question the generator can make.

**Letters.** Choices are shuffled for each student. The parts name the bank's letters, and the quiz turns
them into the letters on screen with everything else (`src/lib/quiz/shuffle.ts`).

**See them all** at `/dev/explanation-layouts` on a development server, with made-up questions.

## Left for later

- Parts for the questions already in the bank. That writes to the live bank, so it waits for the founder.
  It would sharpen the short lines most: read from plain text, the first line is the explanation's own
  sentence, not one written to be short.
- Calculator walkthroughs need parts as well. Until a question has them, its written calculator tips
  show as steps under "On the calculator".
