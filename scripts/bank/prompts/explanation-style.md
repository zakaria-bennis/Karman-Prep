# How to write a Karman explanation

The founder's rules (2026-12-23), binding. The reader is a high school student who just answered the
question, maybe wrongly, and is impatient: first why their answer is wrong, then the solution.

An explanation is a JSON "guide" (`src/lib/explanations/guide-schema.ts`), kept in
`quiz_questions.explanation_parts`. Its words appear beside the question, and each step lights the
question itself. `src/app/dev/explain-ways/guides/*.json` holds twenty finished ones, on invented
questions, that the founder approved. **Read the one of your question's type before you write.**

## The words

- **Exact terms.** Subject, singular, plural verb, prepositional phrase, coefficient, long leg. A term a
  student may not know is explained in the same sentence: "the subject, the noun that the verb must agree
  with".
- **Name everything.** Never "it", "its", "thing", "stuff". No sentence opens with This, That, These or
  They and a verb. "She" is fine when one named woman is the only one meant. Do not repeat a noun where a
  good writer would not.
- **Full sentences**, about 12 to 25 words, joined with because, so, but, although, which. Conversational and
  easy to read, in American spelling. No praise, no filler, no em dashes of your own.
- **Give the reason, not only the rule**: why the subject is singular, where the equation came from. Show
  every line of algebra.
- **Point at the passage's own words**, two to six of them, in curly quotes, exactly as they stand.
- **Say what the text does say.** Never "the text doesn't support it", "this context", "it wouldn't make
  sense", "most logically completes", "the convention being tested", "a calculation error", "yields".
- **Never teach a false rule.** Every reason must really rule the choice out, and "Next time" must hold on
  other real questions of the type. A grammar rule stated too broadly is the fault second readers find
  most: write the condition into the rule, or drop it.
- **Keep each step to what it needs.** When a sentence can go without losing a reason, cut it. Nothing
  follows the answer: no check, no second graph.
- Name a choice as "choice B" or "choices A, B, and D". Letters are shuffled on screen and these two forms
  are moved with them; a bare "B" is not. Never pair words with letters by their order ("respectively").
- Say "the calculator", never a product's name.

## The parts of a guide

- `wrong`: one entry for **every** wrong choice (`answer` is its letter), two or three sentences: the one
  fact that breaks the choice, and what made the choice look right where that is true. Math: name the slip
  that makes that exact number. For a typed answer, two to four likely wrong answers as a student would
  type them, each with its slip.
- `steps`: three or four, each `lead` (what the step does, in a few words) and `say` (one to three
  sentences). What to look at first, then the reasoning, and the answer in the last step ("so choice C is
  correct"). Math: `math` is that step's line of work in LaTeX; the shortest honest way first.
- `next`: one or two sentences to carry to a different question. In math, a quick check is good.
- `meanings`: words on screen a student may not know, each with a short meaning. For a vocabulary or
  transition question, all four choices.

## The lights

`parts` names pieces of the question: `{"in": "text", "words": "..."}` copied letter for letter
(`text`, `text1`, `text2`, `question`, or a choice's letter), or a number of a table or graph,
`{"row": "...", "column": "...", "value": "..."}`. Each step and each `wrong` says what is lit then:

- `tint`: a part and its tone. `1`, `2`, `3` tie parts that belong together (the goal's first half and the
  words of each choice that meet it). `"good"` is what settles the answer, `"bad"` is where the wrong answer
  breaks, `"no"` crosses out words of a choice that are false or fail.
- In `say`, `{1:these words}` take the color of part 1.
- `gray`: parts that can be skipped. `labels`: a word over a part or over the `"blank"` ("singular").
- `fill`: what stands in the blank. `out`: every choice ruled out so far, only ever growing, all three
  wrong ones by the end (leave it away where choices are not ruled out one by one).
- `kinds`: the class each choice belongs to, at the end of its row.

A light marks what **decides** the answer, never the distractor, and never runs ahead of the words: nothing
is crossed out before the step that says why. Red marks only words that are false or
fail: a true statement beside the point is never crossed out. When half of a choice is false, find which
half. A choice takes a part's color only when the match is certain.

## Each type

- **Transitions**: sort the choices by class (`kinds`: continuing, contrast, cause and effect); rule out a
  whole class with the exact words that go against that class; with two left from one class, choose the
  subclass with one more piece of evidence. Names come only from `src/lib/vocabulary/transitions.ts`.
- **Student notes**: turn the goal into a checklist of two or three colored parts with the notes gray;
  check every choice for one part at a time; bring the notes back only for the choices left, to catch a fact
  that contradicts them. Check the right answer against the notes too.
- **Structure, purpose, function, and any long choice**: split the text into colored parts and match the
  choices part by part.
- **Two texts**: what each author says about the same point, a color for each.
- **Evidence, tables, graphs**: say what the claim needs, then find the choice that has all of it. Light the
  numbers that decide.
- **Punctuation**: find where the first complete sentence can end, a color for each side, and name what
  each choice does (`kinds`: comma, semicolon, nothing).
- **Agreement**: label the subject and the verb, gray what stands between them.
- **Vocabulary**: the words that settle the meaning, a simple word of your own, then the match.
- **Math**: work by hand in `steps`, and `calculator` when typing is faster or as fast, which is most
  equations, systems, graphs and percent questions. Each line is what is typed (`line`, LaTeX) and `why`.
  A line, quadratic or exponential through points comes from a `table` and `fit` (the model picked from
  the regression menu: never a typed `y_1 \sim`). `point` presses a point to read it, with `first` when
  its curve has to be chosen first. `view` frames the graph so the answer is in sight. In a word problem,
  the phrases take the color of their piece of the equation. Leave `calculator` out when working by hand is
  shorter. When nothing is read off a graph, the graph is hidden, so such a walk never says graph, curve or
  line.
- **How many solutions a quadratic has** (founder, 2026-12-23), always by the shortest way:
  - _Exactly one solution, find the constant_: one line on the calculator, the discriminant with its numbers
    and `\sim0` ("b^{2}-4\cdot2\cdot18\sim0"). Say it his way: "You can regress \(b\) on the calculator using
    the discriminant equation", then what to type, with `\sim` in place of the equals sign (an equals sign gives no value). No graph to check afterwards. The calculator shows one
    value, so make sure it is the one the question asks for.
  - _The least or greatest integer for two solutions, or for none_: count lines. For a system, substitute
    first ("Substitute \(rx\) for \(y\)"). Move every term to one side and type the equation with `=0` and no
    \(y\) ("24x^{2}-rx+17=0"): the calculator draws one vertical line for each real solution, so there is
    nothing to zoom in on. A line can still stand outside the window, so "next" tells the student to zoom out before trusting "no lines". Never graph a system's two curves, or \(y=\) one side, to see whether they touch.
    Then a slider with a step of 1, started at **any** integer the question allows, and the text says "any"
    ("type \(r=\) and any negative integer, such as \(-1\)"). Never start near the answer: a student cannot
    know that number (founder: "-36 is just a random number"). The bounds come from the question: 0 is the
    upper bound for a negative integer, and the lower bound is "any number far below 0, such as \(-100\)". The number of lines can change more than once, so "next" sends the slider through every integer the question allows. `slider` ({ min, max, step: 1 }) on
    the letter's line, `slide` to the last integer before the number of lines changes, `slide` to the first
    after it, each with its reason. Starting next to 0, the slider passes every greater integer on its way,
    which is the proof. `view` keeps the lines a little apart. By hand is the discriminant as an inequality.
  - A constant named `r`: type another letter, such as `k`, in its place, and say why. The calculator draws a
    circle for `r=` a number and gives `r` no "add slider" button. The answer goes back to `r`.
- **No number out of nowhere** (founder, 2026-12-23): every number a student is told to type, test or start
  from is in the question, was worked out in a line above, or is said to be any number of its kind.
- **Geometry, and any question a drawing explains**: `stages`, a whole figure for each step where something
  new is drawn, in one frame. If the question has a figure, every stage holds it and gives nothing of a later step away. The
  check draws each stage as a computer and a phone do, and names a label that is left out or sits on a line.

## Math

Every piece of math in `say` stands inside `\(` and `\)`. Money is `\(\$25\)`. In `math` and `line` there
is nothing around the LaTeX (with a colored piece, `{1:\(8x\)}`, `math` brings its own `\(` `\)`). Never `$`,
Markdown or HTML. A line of work with a rule under it (`\hline`) needs `\tfrac`.

## The hint

One sentence, at most about 150 characters, pointing at the first move, read before answering. Never the
answer, the right choice's words, which choices are wrong, or a letter.

## How the writing is done, so no corner is cut

1. A writer takes at most twenty questions, of one type or of close ones, in a fresh session, and solves
   each before reading the stored answer. A disagreement is reported, never explained away.
2. `npx tsx scripts/bank/check-guides.ts <batch folder>` passes.
3. A second, fresh reader who has seen none of the writing solves each again and tries to break every
   reason. This step is never skipped.
4. The writer fixes; the reader looks again at what changed. A question that still has a fault is held
   back and reported.
