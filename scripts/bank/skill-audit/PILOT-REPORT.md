# Skill audit, phase 1: definitions and pilot (2026-11-29)

The founder's ask: make sure every real question sits in the skill whose teaching fits it, now that 44
skills have new names. When a question uses several skills, the one that matters most wins.

This is phase 1 only. Nothing was written to the database. Every move below is a proposal.

## What was done

1. **Definitions.** `definitions.json` holds a tight definition for all 72 skills, built from
   `src/lib/skills/ids72.ts` and each lesson. Each one says what the question asks, how to spot it,
   what it is not (its nearest neighbors and the rule between them) and, where needed, a tie-break.
   The general tie-break: the skill the deciding step of the solution depends on wins. After the
   pilot, 14 rulings from the move review were added, so the full run applies them from the start.
2. **Sample.** `draw-sample.mjs` (read only) drew 15 questions per skill with a fixed seed
   (`karman-audit-1`): 1,080 questions (767 practice, 293 test, 20 tryout) out of the 10,565 real
   live questions. Every skill has at least 18, so every skill gave a full 15.
3. **Blind reading.** `prep-batches.mjs` removed the current skill and shuffled the questions into
   13 batches by section. Sonnet readers decided each question from the definitions without seeing
   its tag. At most two ran at once.
4. **Checking.** I read 70 seeded questions myself, blind. Then I reviewed every proposed move
   (75) against the full question, kept 56, reversed 19 and corrected 3 targets. My rulings are in
   `pilot/overrides.jsonl`; `merge-verdicts.mjs` applies them.

Files: `pilot/verdicts.jsonl` (all 1,080: id, pool, current skill, proposed skill, move, confidence,
runner-up, reason, the reader's own pick), `pilot/summary.json` (all counts), `pilot/spot-check.json`.

## Results

**57 of 1,080 sampled questions would move: 5.3%.**

- Reading and Writing: 11 of 510 (2.2%). The bank is tagged well here.
- Math: 46 of 570 (8.1%).
- By pool: practice 46 of 767 (6.0%), test 10 of 293 (3.4%), tryout 1 of 20.
- Confidence of the 57 moves: 13 high, 42 medium, 2 low. Low confidence in the whole sample: 7.
- Scaled to the bank (not a measurement): about 560 moves across 10,565.

### Most mis-tagged skills (moves out of 15 sampled)

| Skill                                | Moved    | What is in it that does not belong                                                                                   |
| ------------------------------------ | -------- | -------------------------------------------------------------------------------------------------------------------- |
| Operations with rational expressions | 10 (67%) | Literal equations with fractions (solve for q), rational functions with zeros and asymptotes, one plain substitution |
| Linear equations in one variable     | 6 (40%)  | Word problems (fee plus monthly rate; a given 40x + 36y = 720 story)                                                 |
| Slope and rate of change             | 4 (27%)  | Linear models written as f(x), where the question reads the function                                                 |
| Linear equation word problems        | 3 (20%)  | A two-step percent story; rental cost written as a function C(x)                                                     |
| Center and spread of data            | 3 (20%)  | Means and medians that must be read from a frequency table                                                           |
| Polynomial functions and graphs      | 3 (20%)  | A rational function, a transformed cubic, a coefficient-matching identity                                            |

Every other skill moved 0 to 2 of 15. 43 of the 72 skills moved none.

### Commonest moves

| From                                 | To                               | Count |
| ------------------------------------ | -------------------------------- | ----- |
| Linear equations in one variable     | Linear equation word problems    | 6     |
| Operations with rational expressions | Radical and rational equations   | 4     |
| Slope and rate of change             | Linear functions                 | 4     |
| Center and spread of data            | Data representations             | 3     |
| Operations with rational expressions | Functions and transformations    | 3     |
| Linear equation word problems        | Linear functions                 | 2     |
| Linear and quadratic systems         | Quadratic graphs                 | 2     |
| Polynomial functions and graphs      | Functions and transformations    | 2     |
| Operations with rational expressions | Linear equations in one variable | 2     |
| Scatterplots                         | Linear equation word problems    | 2     |
| Colons and dashes                    | Nonessential elements            | 2     |

### Ten example moves (twelve shown)

| Question begins                                                                | Now                                  | Proposed                           | Why                                                                |
| ------------------------------------------------------------------------------ | ------------------------------------ | ---------------------------------- | ------------------------------------------------------------------ |
| h(t) = −16t² + b. The function h estimates an object's height…                 | Solving quadratic equations          | Quadratic graphs                   | A quadratic model in context: find b, then when the height is zero |
| For angle A, tan A = √3/3. Which could be the measure of A, in radians?        | Right triangle trigonometry          | Radians                            | Unit circle and coterminal radian angles                           |
| A circle in the xy-plane has its center at (−4, −7). Line k is tangent…        | Parallel and perpendicular lines     | Circle theorems                    | The deciding fact is that a tangent is perpendicular to the radius |
| A gym charges a onetime $31 enrollment fee and $17 per month…                  | Linear equations in one variable     | Linear equation word problems      | Fixed fee plus monthly rate, then solve                            |
| The frequency table summarizes the mass of 45 objects. What is the mean…       | Center and spread of data            | Data representations               | A weighted mean read from a frequency table                        |
| Occurring in the constellation Perseus, SN 2006gy was…                         | Colons and dashes                    | Nonessential elements              | The right dash closes a pair around an added definition            |
| The legacy of the Spanish Empire…                                              | Boundaries: sentences                | Colons and dashes                  | The right answer is a colon introducing an explanation             |
| Researchers… European attitudes might not be shared around the world, **\_\_** | Transitions: addition                | Transitions: contrast              | "Of course" concedes a limit                                       |
| f(t) = 14t + 9 gives the estimated length of a pothos plant…                   | Slope and rate of change             | Linear functions                   | Reading a number in a linear function written as f(t)              |
| y = 4z/(x + 7). Which equation expresses z in terms of x and y?                | Operations with rational expressions | Linear equations in one variable   | Solving for z is a linear step; no fraction is simplified          |
| Liverpool Football Club won more than half its home matches…                   | Inferences: research findings        | Inferences: completing an argument | The blank finishes an argument, not one study's result             |
| The Austronesian language family comprises… including the **\_\_** Madurese    | Unnecessary punctuation              | Nonessential elements              | An essential appositive takes no comma                             |

### How far to trust the readers

- **My blind spot-check: I agreed with the reader on 68 of 70 (97%).** The two differences were a
  transition with "Often" (no transition skill fits it well) and g(x) = 7x⁻¹ (exponent rule or
  function). The current tag matched my pick on 66 of 70 (94%).
- **On moves the readers are weaker.** Of 75 moves they proposed, I kept 56 (75%). Most of the 19 I
  reversed went against a rule already in the definitions (an aim-of-the-study goal; a perimeter
  equation). A few were edge cases the rules did not cover, which I settled and added to the
  definitions. So the full run needs a second, stronger read of every proposed move, as planned
  below.
- Math batches 1 and 2 were read twice. The first time, the figure data carried thousands of
  plotted points that buried the equation. Readers misread a parabola as a line. The batches were
  slimmed (plotted points removed, the equation kept) and re-read, and only the second reading is
  used.

## Skills whose name, lesson and questions disagree (founder decisions)

Counts are over all 10,565 real questions, read only. Written into `definitions.json` under `flags`.

1. **Circle theorems (`m-circles`).** About 21 of its 34 questions are plain whole-circle area,
   circumference or radius questions. Only about 12 involve arcs, sectors, central or inscribed
   angles or tangents, which is all the name and lesson cover. No other skill is a better home, so
   the audit keeps them here. _Decide:_ rename to "Circles" (College Board's own name), or keep the
   name and add whole-circle area and circumference to the lesson.
2. **Linear and quadratic systems (`m-nonlinear-systems`).** About 81 of 96 are a line and a
   parabola. 5 are a line and a circle (the lesson teaches circles), and a few pair a line with a
   cubic, an absolute value or an exponential. The name fits about 9 in 10. _Decide:_ keep it, or
   use the lesson's own word, "Nonlinear systems". No moves needed either way.
3. **Textual evidence: quotations (`rw-evidence-from-a-text`).** All 121 ask for a quotation. That
   matches the new name. But about half quote a historian, a textbook, a study, a critic or a
   survey respondent, and the lesson teaches only quotations from a story, poem or speech.
   Also, 10 questions in "Textual evidence: research" ask for a quotation, for example "Which
   quotation from a scientist not involved in the study would most directly undermine the
   conclusion?". _Decide:_ confirm the rule "quotation choices mean this skill" (the audit's default,
   which moves those 10 here), and add a non-literary example to the lesson.
4. **Systems of linear equations word problems (`m-systems-in-context`).** 48 of 121 ask when a
   system has no or infinitely many solutions, and about 34 of those have no story at all. The
   skill's "tests" line covers them, the name does not. _Decide:_ rename (for example "Systems: word
   problems and number of solutions"), or move bare no-or-many-solution systems into "Number of
   solutions to a linear equation" and widen that skill to systems.

Smaller gaps, no action proposed yet: a few Reading and Writing questions test word order in an
embedded question ("where sound is made"); they sit in Linking clauses and no skill fits them well.
One question asks which study design would answer a research question; it sits in Textual
evidence: research, the nearest fit.

Also noticed: the older column `quiz_questions.skill_id` disagrees with `question_skills72` on 9,829
of the 10,565 rows. The audit used `question_skills72`, as instructed. If anything still reads the
old column, it shows different skills.

## Judgment calls I made

- **The deciding step wins**, and routine arithmetic or reading a value off a figure never decides.
- **Quotation choices** go to "Textual evidence: quotations" whatever the source (founder flag 3).
- **Interpreting a number in a linear model:** written as f(x), Linear functions; written as y = …
  or in words, Slope and rate of change; a line of best fit, Scatterplots.
- **A word problem with one linear equation** (write it, or use a given one) goes to Linear equation
  word problems, even when the work is solving it. A bare equation stays in Linear equations in
  one variable.
- **A quadratic model in context** (a falling object, a giraffe's mass) goes to Quadratic graphs; a
  bare equation to solve stays in Solving quadratic equations.
- **A horizontal line touching a parabola once** goes to Quadratic graphs (the vertex decides). A
  slanted line touching it once stays in Linear and quadratic systems (the discriminant decides).
- **Means and medians from a frequency table or dot plot**, where the student must count the
  display, go to Data representations.
- **Solving for a variable in a denominator** is Radical and rational equations. Solving for a
  variable that only multiplies a fraction (z in y = 4z/(x + 7)) is linear.
- **Rational functions** with zeros and excluded values go to Functions and transformations (the
  catch-all for nonlinear functions), not Polynomials or Operations with rational expressions.
- **A formula from geometry written as a function** (what (19)(6) means in a prism's surface area)
  stays with the geometry skill.
- **Tangent lines** whose deciding fact is "tangent is perpendicular to radius" go to Circle theorems,
  even in the xy-plane.
- **Two-text questions** about what one author would say about a specific claim in the other text
  are "responding", even when worded "would most likely agree with".
- **Pronoun choices that mix number and apostrophes** follow what most wrong choices break.
- **Everyday versus advanced words:** judged by the right answer's word. Tentative, fortify and
  deviate count as everyday.

## The full run: estimate

- **To read:** the 9,485 questions not yet read (5,439 Reading and Writing, 4,046 Math).
- **Batches:** 90 questions each gives about 61 Reading and Writing and 45 Math batches, 106 in all.
  Readers handled two batches per run without trouble, so about 53 runs.
- **Time:** a batch took 1.5 to 3 minutes. Two at a time, the reading takes about 2 to 2.5 hours.
- **Second read of moves:** expect about 5 to 8% moves, so 500 to 750. Each gets a blind second
  read by a stronger model (Opus), about 8 batches. I then check a sample of at least 10% and every
  low-confidence verdict. About 45 to 60 minutes more.
- **Total:** about 3 to 3.5 hours of wall time, roughly 16 million subagent tokens, mostly Sonnet.
- **How:** reuse the same scripts. `draw-sample.mjs <env> <dir> --all` writes every real question.
  Then filter out the 1,080 already read, run `prep-batches.mjs`, and keep two readers running at a
  time, each taking two batches. Merge with `merge-verdicts.mjs`, then the move review, then one
  proposal file for the orchestrator. Nothing writes to the database. The founder's decisions on the
  four flags are best made before the run, since flags 3 and 4 change where about 45 questions go.

## Scripts (all take the env file as an argument; none contains a key; none writes to the database)

- `extract-lessons.ts`: prints each skill's lesson summary (used to write the definitions).
- `draw-sample.mjs <env-file> <out-dir> [--per-skill 15] [--seed s] [--all]`
- `prep-batches.mjs <questions.jsonl> <out-dir> [--size 90]`
- `merge-verdicts.mjs <questions.jsonl> <verdicts-dir> <out-dir> [--overrides file]`
