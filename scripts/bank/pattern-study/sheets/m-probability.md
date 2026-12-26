# Probability (m-probability)

Tests whether a student can find a simple or conditional probability from counts (often in a two-way
table), or a count implied by given probabilities, or a proportion of a subgroup. The bank has **50**
real live questions (by level: 1: 9, 2: 15, 3: 15, 4: 7, 5: 4, 6: 0, 7: 0) [bank, whole-bank measure].
Math, Problem-Solving and Data Analysis. No level 6 or 7 questions exist; do not invent them.

Sources: first readers read 31 questions (two batches); the second-reader check read 15 fresh ones. The
check file had no table data for its 5 table questions; the 7 untested claims (c20, c21, c22, c36,
c39, c41, c42) were re-tested on 17 real questions with tables shown (15 real items of Part D round s1,
one check table item, one level-5 parent) [bank: table recheck]. No comparison readings exist yet.

## Stem templates

| Template (numbers as #)                                                                                                                                                                 | Count | Share |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----- |
| Convention-center room template: a total of # visitors, each in room A, B or C; if one is selected at random, P(room A) is #, P(room B) is #. How many visitors are located in room C?  | 10    | 20%   |
| Fair #-sided die, each face labeled # through # with a different number on each face; rolled one time; probability of rolling a #?                                                      | 4     | 8%    |
| The table summarizes the distribution by direction and by speed of # objects; one will be selected at random; probability of direction B, given a speed of at most # meters per second? | 3     | 6%    |

[bank, whole-bank measure]. The asks: 'How many visitors are located in room V?' 12 (24%), die ask 4
(8%), the direction-given-speed ask 3 (6%) [bank, whole-bank measure]. NUMBERS counts the room ask 12
times but the full stem 10 times: readers also saw a theater/customers variant ('How many customers are
located in theater V?') [bank: first readers]. The rest of the bank (about 66%) is untemplated
'what is the probability of selecting a [ITEM] that is [CATEGORY]' asks, often ending 'given that the
[ITEM] is [CONDITION]' [bank: first readers, 24 distinct asks].

In the check the room template was 6 of 15 questions, all levels 2-3 [bank: checked on 15 questions].

## Passage or context recipe

- **No passage.** One short stem: a setup sentence about a collection or population, then one question
  sentence asking for exactly one value [bank: checked on 15 questions, held 15].
- **Random selection is stated** in the stem ('is selected at random', 'will be selected at random',
  'If one of these [ITEMS] is selected at random') or the stem rolls a fair die once [bank: checked on
  15 questions, held 14]. The one exception asked 'What fraction of the [GROUP] ... are in [SUBGROUP]?'
  with no selection.
- **Real-world context, no named person** [bank: checked on 15 questions, held 14 (context) and 15 (no
  name)]; readers: real-world 29/31, named person 1/31 [bank: first readers]. Whole bank: word problem
  96% [bank, whole-bank measure].
- **Settings** are collections of objects or populations: venues (rooms, theaters, a conference),
  science measurements (sleep study, moving objects, weather days, neurons, rocks), ecology (trees,
  plants), school surveys, games (dice, prizes, blocks), shops (ice cream, deli, nursery), everyday
  objects (book pages, T-shirts, marbles) [bank: checked on 15 questions, held 14; readers' areas].
- **Table intro wording:** 'The table summarizes/shows/gives (the distribution of) [X] ...' [bank:
  checked on 5 table questions, held 5].
- **Data in prose:** when there is no table, data comes as one or two count sentences ('Of the [N]
  [ITEMS], [K] are [CATEGORY].'). Two-way data can be given in prose: nested 'Of the [N] ..., [K] ...'
  sentences, or '[R] rows of [ITEM], each row has [a] ... and [b] ...' [bank: check, new pattern, 2 of
  15].
- **Length:** stem words 48.5 (middle half 36-60; middle 90% 26-64; range 19-80); prose words (2+
  letters) 47.5 (middle half 33-57; middle 90% 25-61) [bank, whole-bank measure]. Prose words 36-68 in
  the check, 14 of 15 within 26-65 [bank: checked on 15 questions, held 14]. Raw word counts run
  higher: the room template is 70 raw words.
- **Numbers in stem and choices:** 7 (middle half 3-10; middle 90% 0-12) [bank, whole-bank measure].
- **Voice and tense:** present tense, third person, plain declaratives; past tense only for study
  records ('had an average of ...') [bank: check, my reading].
- **SPR instruction:** every student-produced response with a non-whole answer ends with '(Express
  your answer as a decimal or fraction, not as a percent.)' [bank: checked on 3 SPR, held 3; readers
  4/4 and 2/3].
- **Emphasis:** a 'not' in the event may be underlined (1 of 15 in the check) [bank: check, new
  pattern].
- **Typeset:** fractions in choices are typeset (frac/dfrac) in every fraction set in the check (6/6);
  whole bank: plain 52%, LaTeX markup 48% [bank, whole-bank measure].

## Right-answer logic

1. Identify the event and, if 'given that' appears, the condition. Conditional stems put the condition
   last, after 'given that' [bank: checked on 4 conditional questions, held 3; soft]. One conditional
   was phrased as 'fraction of [GROUP] are in [SUBGROUP]'.
2. Denominator: the grand total for a simple or joint probability; the condition's subgroup total for a
   conditional one, never the grand total [bank: checked on 4 conditional questions, held 4].
3. Numerator: the cell (or sum of cells) that is both the event and inside the condition.
4. Room template: answer = (1 - p_A - p_B) x total, a whole number [bank: checked on 6, held 6].
5. Die template: answer = 1/N [bank: first readers 3/3 die questions].
6. Keep the answer a single event: no compound, sequential or independent events, no replacement, no
   tree diagrams or counting [bank: checked on 15 questions, held 15].
7. Steps: at most 4 [bank: checked on 15, held 15]; readers: 1 step 10, 2 steps 10, 3 steps 8, 4 steps
   3 [bank: first readers].
8. Answer is never negative; probabilities lie in 0 to 1; counts are whole [bank: checked on 15, held
   15]. Answer kinds whole bank: fraction 60%, integer 26%, decimal 12%, expression 2% [bank, whole-bank
   measure]; check: fraction 9, integer 6, decimal 0 [bank: checked on 15; soft].
9. Fractions in MC choices are usually left unreduced when the counts are printed or simple (40/280,
   12/52, 11/49); they are reduced when the counts had to be computed (15/31) [bank: check, new pattern,
   6/6].

## Distractor recipe

Readers' 66 wrong choices: other 55% (mostly wrong denominator, complement, part-to-part, percent as
count, reversed condition), plausible_random 17%, misread table 11%, wrong operation 9%, solved for wrong
quantity 6%, reciprocal 2%, arithmetic slip 2% [bank: first readers].

- **Right numerator over a wrong denominator** (grand total, another group, a subgroup, or 100): at
  least one in a fraction set [bank: checked on 6 fraction MC, held 5].
- **Conditional sets** draw every wrong choice from the same table: the joint probability over the
  grand total, the reversed condition (cell over the other margin), or a wrong row or column [bank:
  checked on 4, held 4].
- **Table sets**: every wrong choice is a real misread of the table, not random [bank: checked on 3
  MC table questions, held 3].
- **Intermediate value as a choice** in multi-step items (leftover share, per-row count, right numerator
  over a wrong total) [outside: https://blog.prepscholar.com/most-common-sat-math-mistakes, held 10/10 on
  the bank]. Wrong choices come from common errors (wrong operation, wrong quantity, misreading)
  [outside: https://collegeprep.uworld.com/?p=24054, held 12/12 on the bank].
- **Room template set** = answer + the leftover share read as a bare count (0.24 -> 24) + total times
  the difference of the two decimals, or the room B count + one filler with no clear route [bank:
  checked on 6, held 6 for each part].
- **Die template set**: (N-1)/N, (N-2)/N, and the face value over N [bank: table recheck 1/1, one of
  the first readers' 3/3].
- **Level 1 reciprocal**: a level-1 fraction set may include the reciprocal, above 1 (59/53; 51/10 in
  the readers' batch) [bank: check 1/1 L1 MC, readers 1 more]. Otherwise every probability choice lies
  between 0 and 1 [bank: checked on 6 probability MC, held 5].
- **Parallel form:** choices are numbers only (fractions, decimals, integers); an expression only when
  the table holds letters [bank: checked on 12 MC, held 12]. No percent choices [bank: checked on 12,
  held 12]. Words per choice 2 (middle half 1-2); longest/shortest characters 1.125 (middle half
  1-1.26; middle 90% 1-3) [bank, whole-bank measure].
- **Shared parts:** the right numerator appears on at least two choices [bank: check, new pattern, 5
  of 6]; usually two numerators each used twice.
- **Order:** sortable choices are ascending in 8 of 12 [bank: checked on 12, held 8; soft]. The
  unsorted fraction sets are grouped by shared numerator (3 of 4) [bank: check, new pattern]. Whole
  bank: not_all_numbers 58%, ascending 33%, unordered 8% [bank, whole-bank measure].
- **Correct length rank:** tied longest 50%, tied shortest 31%, middle 11%, longest 6%, shortest 3%
  [bank, whole-bank measure]; tied longest or tied shortest in 11 of 12 checked [bank: checked on 12,
  held 11].
- **Correct letter:** D 36%, B 25%, C 19%, A 19% [bank, whole-bank measure]; check A 2, B 3, C 3, D 4
  [bank: checked on 12].

## Figures and tables

- Every figure is a plain table: two-way table 10, frequency table 4, table with letter constants 1
  (readers, of 31) [bank: first readers]; no graphs or pictures [bank: checked on 5 table questions, held
  5]. Whole bank: none 56%, table 36%, graph:table 8% (stored as data tables) [bank, whole-bank measure];
  check 5 of 15 (33%).
- Size: rows 3.5 (middle half 3-4; range 3-5), columns 4 (middle half 2-4; range 2-6) [bank, whole-bank
  measure]. Counting body rows (Total row in, header line out): 3-5 rows and 2-5 columns [bank: table
  recheck, held 10/10].
- No table title: figure_has_title false 96% [bank, whole-bank measure]; no title and labeled rows and
  columns [bank: table recheck, held 10/10]. The stem sentence does the titling. Rows and columns are always labeled; a spanning header names the variable when needed ('Type
  of topping', 'Grade level', a measure with its unit) [bank: first readers 4/12].
- Two-way tables print a Total row and a Total column [bank: table recheck, held 5/6]. The miss is a
  level-4 table with no totals, and the level-5 parent also has none: levels 4-5 may omit them.
- Printed totals always add up; counts are whole [bank: first readers 12/12; check 10/10 words-only
  items].
- Frequency-table questions also state the grand total in the stem [bank: first readers 4/4; check 1/1
  (conference item)].

## What separates it from m-reading-data-displays and m-percentages

No comparison readings yet. From the skill definition: this skill always asks for a probability, a
subgroup fraction, or a count derived from a probability. Reading data displays asks for counts read
from a display with no probability or subgroup fraction. Percentages asks for a percent of a total with
no selection. The tells: 'selected at random', 'probability', 'given that', 'of those' [bank:
definition]. The room template overlaps m-percentages (readers tagged 7 of 31 with it as second skill);
it stays here because the shares are stated as probabilities of random selection [bank: first readers].

## Level ladder 1 to 7

| Level | n (bank) | Stem words (median) | Steps | Numbers         | Answer kind                                     | Typical shape and traps                                                                                              |
| ----- | -------- | ------------------- | ----- | --------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 1     | 9        | 36                  | 1     | small, 2 digits | fraction 100%, all MC                           | stated count over stated total, or 1/N die; decoys: count over 100, reciprocal, complement                           |
| 2     | 15       | 43                  | 1-2   | 2 digits        | fraction 73%, integer 13%, decimal 13%; SPR 47% | one cell or row over its total; first conditionals with printed totals; joint 'not' from nested prose; room template |
| 3     | 15       | 60                  | 2-3   | up to 3 digits  | integer 53%, fraction 33%, decimal 13%          | room template; 'at most' union of two columns; decimal conversion; prose rows x items                                |
| 4     | 7        | 54                  | 2-3   | 3 digits        | integer 43%, fraction 29%, decimal 14%; SPR 43% | conditional on a row or column, room template with traps, letters in cells asking an expression with 'not'           |
| 5     | 4        | 46                  | 4     | 3-digit cells   | fraction 75%, decimal 25%; SPR 50%              | negated or union conditions, no totals printed, fractions that do not reduce (e.g. 61/65)                            |
| 6-7   | 0        | -                   | -     | -               | -                                               | none in the bank                                                                                                     |

Stem words, digits, answer kinds and SPR shares [bank, whole-bank measure]; steps and shapes [bank:
first readers' by-level steps 1, 1.75, 2.43, 2.67, 4 and level notes; check 7/7 for levels 1-2]. Level 5
answers build the numerator or denominator from several cells or do not reduce nicely [bank: table
recheck, held 2/2]. MC decimal choices come from whole counts or percents as often as from decimal data
(1 of 3 with decimal-like data), so do not tie decimal choices to decimal data [bank: table recheck]. The
claim that level 3+ conditionals always hide a union in the condition did not hold (1 of 3 in the
check), so do not force it.

## Topics and sources

Readers (of 31): venue visitors 5, science measurement 3, school survey 2, venue attendance 2, games 2,
and single items in ecology, dice, neurons, classification, geology, food shop, everyday objects,
manufacturing, prizes [bank: first readers]. Check (of 15): venue 7, science 3, shop 1, book 1, blocks
1, grove 1, pure math lists 1 [bank: checked on 15]. No real studies, sources or names: the data are
invented counts for a generic setting. Mostly varied, except the room template, which repeats the same
words with new numbers.

## Never do

- Name a person [bank: checked on 15, held 15; readers 30/31].
- Ask compound, sequential, with-replacement or independent events, tree diagrams, or counting
  arguments [bank: checked on 15, held 15; readers' never-seen lists].
- Write a choice as a percent [bank: checked on 12, held 12].
- Use radicals, pi, exponents or unit conversions, or numbers over 3 digits [bank: checked on 15, held
  15; whole bank max 4 digits].
- Print a table whose totals do not add up [bank: first readers 12/12].
- Add story facts that change the answer; extra numbers are only unused totals, the other category, or
  a year [bank: checked on 15, held 15].
- Write choices as sentences or interpretations [bank: checked on 12, held 12].
- Put a probability above 1 among the choices, except the level-1 reciprocal decoy [bank: checked on 6,
  held 5].
- Copy the source typo 'decimal of fraction' in the SPR instruction (seen once in the check).
- Seen in rejected generated questions: graph-plus-table figures (generated 65% vs real 8%), no plain
  tables (generated 0% vs real 36%), and more slash fractions (generated median 3 vs real 0) [bank,
  whole-bank measure]; correct choice the longest or the only distinctive one; mirrored choice pairs
  that point at the answer; too-tidy numbers; a table title that restates the setup sentence [GEN_TELLS,
  RW tells that apply to Math].
- Myth to avoid: 'every wrong choice traces to a specific wrong path' did not hold here; real room
  template sets keep one filler with no clear route [outside:
  https://blog.prepscholar.com/most-common-sat-math-mistakes, held 5/12 on the bank, dropped].

## Must vary

No comparison readings exist; these varied freely in the 46 questions read:

- Setting (venue, science, ecology, school, games, shops, everyday objects).
- Representation: words only vs a table (about 1 in 3 with a table).
- Ask: simple, joint, conditional, complement, count from probabilities, subgroup fraction.
- Answer kind: fraction, integer, decimal; SPR on about 1 in 4.
- Correct letter (A to D) and choice order (ascending, grouped by numerator).
- Totals (225-375 in the room template; 7 to 280 elsewhere) and decimals.
- Do not overuse the room template: it is 20% of the bank, not more.

## Numeric targets

| Measure                                       | Real median                | Middle half | Allowed (middle 90%) | Old generated        |
| --------------------------------------------- | -------------------------- | ----------- | -------------------- | -------------------- |
| Stem words                                    | 48.5                       | 36-60       | 26-64 (range 19-80)  | 43.5                 |
| Prose words (2+ letters)                      | 47.5                       | 33-57       | 25-61                | 42.5                 |
| Numbers in stem and choices                   | 7                          | 3-10        | 0-12                 | 8.5                  |
| Most digits in one number                     | 3                          | 2-3         | 0-3 (max 4)          | 3                    |
| Distinct variables                            | 1                          | 0-2         | 0-2                  | 0.5                  |
| Words per choice                              | 2                          | 1-2         | 1-2                  | 2                    |
| Longest / shortest choice                     | 1.125                      | 1-1.26      | 1-3                  | 1.125                |
| Numeric answer size                           | 0.46                       | 0.2-9       | 0.061-114            | 0.626                |
| Slash fractions                               | 0                          | 0-4         | 0-4                  | 3                    |
| Table rows / columns                          | 3.5 / 4                    | 3-4 / 2-4   | 3-5 / 2-5            | (no tables)          |
| SPR share                                     | 28%                        | -           | -                    | -                    |
| Table share                                   | 36% (+8% graph:table)      | -           | -                    | 0% (65% graph:table) |
| Correct letter                                | D 36%, B 25%, C 19%, A 19% | -           | -                    | B 35%, C 27%, D 19%  |
| Equations, exponents, roots, percent mentions | 0                          | 0           | 0 (percent max 1)    | 0                    |

All [bank, whole-bank measure].

## Verified patterns

Check on 15 fresh questions. "Applies" counts the questions a claim could be judged on. Rows c20, c21,
c22, c36, c39, c41 and c42 are from the table recheck (17 real questions with tables shown).

| Id  | Claim (short)                                                   | Holds / applies                  | Verdict                          |
| --- | --------------------------------------------------------------- | -------------------------------- | -------------------------------- |
| c1  | Random-selection phrase or a die roll                           | 14/15                            | keep                             |
| c2  | Conditional uses 'given that', condition last                   | 3/4                              | soft                             |
| c3  | SPR non-whole answers carry the decimal-or-fraction instruction | 3/3                              | keep                             |
| c4  | Setup sentence + one question for one value                     | 15/15                            | keep                             |
| c5  | Ask is probability-of-selecting / how many / which expression   | 14/15                            | keep                             |
| c6  | 'The table summarizes/shows/gives' intro                        | 5/5                              | keep                             |
| c7  | No named person                                                 | 15/15                            | keep                             |
| c8  | Real-world context                                              | 14/15                            | keep                             |
| c9  | Collections in science, school, venue, game, shop settings      | 14/15                            | keep                             |
| c10 | Single event only                                               | 15/15                            | keep                             |
| c11 | At most 4 steps                                                 | 15/15                            | keep                             |
| c12 | Level 1 one step, level 2 at most two                           | 7/7                              | keep                             |
| c13 | Level 3+ conditionals have a union condition                    | 1/3                              | drop                             |
| c14 | Conditional denominator is a subgroup total                     | 4/4                              | keep                             |
| c15 | Whole counts, totals add up                                     | 10/10 (+ readers 12/12)          | keep                             |
| c16 | No radicals, pi, exponents; at most 3 digits                    | 15/15                            | keep                             |
| c17 | Never negative; probabilities 0-1; whole counts                 | 15/15                            | keep                             |
| c18 | Fraction most common, then integer, then decimal                | 9 fraction, 6 integer, 0 decimal | soft                             |
| c19 | Figures are plain tables                                        | 5/5                              | keep                             |
| c20 | Two-way tables print totals                                     | 5/6 (miss: level 4)              | keep (levels 4-5 may omit)       |
| c21 | Labeled rows and columns, no title                              | 10/10                            | keep                             |
| c22 | 3-5 rows, 2-6 columns                                           | 10/10 (body rows)                | keep                             |
| c23 | A quarter to 60% have a table                                   | 5/15 (33%)                       | keep                             |
| c24 | MC choices are numbers only                                     | 12/12                            | keep                             |
| c25 | No percent choices                                              | 12/12                            | keep                             |
| c26 | Probability choices between 0 and 1                             | 5/6                              | keep (except level-1 reciprocal) |
| c27 | Sortable choices ascending                                      | 8/12                             | soft                             |
| c28 | Three or more choices share a numerator or denominator          | 1/6                              | drop                             |
| c29 | Correct letter spread, none above half                          | A2 B3 C3 D4                      | keep                             |
| c30 | Correct tied longest or tied shortest                           | 11/12                            | keep                             |
| c31 | Level 1-2 fraction sets include the complement                  | 1/3                              | drop                             |
| c32 | Right numerator over a wrong denominator                        | 5/6                              | keep                             |
| c33 | Conditional decoys all from the same table                      | 4/4                              | keep                             |
| c34 | Room template: leftover share as a count                        | 6/6                              | keep                             |
| c35 | Room template: difference x total or room B count               | 6/6                              | keep                             |
| c36 | Die decoys (N-1)/N, (N-2)/N, face/N                             | 1/1 (readers 3/3)                | keep                             |
| c37 | Table decoys are real misreads                                  | 3/3                              | keep                             |
| c38 | Room template recurs, whole-number answer                       | 6/6                              | keep                             |
| c39 | Die template wording                                            | 1/1 (whole bank 4 uses)          | keep                             |
| c40 | SPR on 2-7 of 15                                                | 3/15                             | keep                             |
| c41 | Level 5 fractions do not reduce nicely                          | 2/2 (readers 2/3)                | keep                             |
| c42 | Decimal answers only with decimal data                          | 1/3                              | drop                             |
| c43 | Stem 26-65 prose words                                          | 14/15                            | keep                             |
| c44 | No answer-changing story facts                                  | 15/15                            | keep                             |
| c45 | outside o61: tests probability or conditional probability       | 15/15                            | keep                             |
| c46 | outside o67: real-world context                                 | 14/15                            | keep                             |
| c47 | outside o73: decoys from common errors                          | 12/12                            | keep                             |
| c48 | outside o74: intermediate value as a choice                     | 10/10                            | keep                             |
| c49 | outside o75: every decoy on a traceable path                    | 5/12                             | drop                             |
| c50 | outside o66: SPR answers fit 5 characters                       | 3/3                              | keep                             |

New patterns from the check: room-template decimals are multiples of 0.04 and totals multiples of 25
(6/6); room-template choice set shape (6/6); right numerator on two or more choices (5/6); unreduced
printed-count fractions (6/6); unsorted sets grouped by numerator (3/4); two-way data in prose (2/15);
level-1 reciprocal decoy (1/1); underlined 'not' (1/1); SPR all level-2 fractions (3/3);
subgroup-fraction ask with no selection (1/15).

## Template

**A. Table conditional (levels 2-4, MC or SPR)**

> The table summarizes the distribution of [N] [ITEMS] by [VARIABLE 1] and [VARIABLE 2]. [table: 2-3
>
> > categories by 2-3 categories, labeled, with Total row and column, no title]
> > One of these [ITEMS] will be selected at random. What is the probability of selecting [a/an ITEM]
> > [EVENT], given that the [ITEM] [CONDITION]?
> > (SPR only: (Express your answer as a decimal or fraction, not as a percent.))

Choices (MC): [cell]/[condition total] (right); [cell]/[grand total]; [cell]/[event margin total]
(reversed condition); [other cell]/[condition total] or [other cell]/[grand total]. Leave the fractions
unreduced, keep the right numerator on at least two choices, and list them ascending or grouped by
numerator.

**B. Count from probabilities (levels 2-4, MC or SPR)**

> At a [VENUE], there are a total of [T] [PEOPLE]. Each [PERSON] is located in either [PLACE] A, [PLACE]
> B, or [PLACE] C. If one of these [PEOPLE] is selected at random, the probability of selecting a
> [PERSON] who is located in [PLACE] A is [p_A], and the probability of selecting a [PERSON] who is
> located in [PLACE] B is [p_B]. How many [PEOPLE] are located in [PLACE] C?

T is a multiple of 25 (about 225-375); p_A and p_B are two-place multiples of 0.04 with a sum below 1.
Choices: (1 - p_A - p_B) x T (right); 100 x (1 - p_A - p_B); (p_A - p_B) x T or p_B x T; one filler
near the others. Integers, ascending.

**Recipe for a new question**

1. Pick the level and an ask from the ladder: simple (level 1-2), conditional or joint with a 'not'
   (level 2-4), union or negated condition and unreduced fraction (level 4-5).
2. Pick a setting from Topics and vary it across a set. No names, no study citations.
3. Choose small whole counts that add exactly; build the table (3-5 rows, 2-6 columns, Totals, labeled,
   no title) or give the counts in one or two prose sentences.
4. Write the stem: setup sentence, random-selection sentence, one ask; 'given that' last for
   conditionals; keep it 26-65 prose words.
5. Compute the answer; make sure it is in 0 to 1 (or a whole count) and fits 5 characters as a
   fraction or decimal for SPR.
6. Build three decoys from real errors: wrong denominator (grand total or the other margin), reversed
   condition, an intermediate value, or the leftover share as a count; at level 1 a reciprocal or a
   count over 100 is allowed. No percents.
7. Check parallel form: numbers only, length ratio near 1 (at most 3), the correct choice tied longest
   or tied shortest, the letter rotated across a set.

## Revision log

- Part D round s1 (siblings): 3/5 caught. Judge reasons on written items: 3 confirmed, 5 not
  confirmed (letter labels, conditional choice roles, stiff 'given that' clause, tidy totals, filler
  choices). Ledger updated (sheets/tells/m-probability.md, new, with a Sibling-specific section).
- Table recheck: c20, c21, c22, c36, c39, c41, c42 re-tested on 17 real questions with tables shown
  (wrong table field name in the first check). keep 6 (c20 5/6, c21 10/10, c22 10/10, c36 1/1, c39
  1/1, c41 2/2), soft 0, drop 1 (c42 1/3: decimal choices also come from whole counts).
- Part D round s2 (siblings): 4/5 caught. Judge reasons on written items: 7 confirmed (selection
  verb and "Suppose", day stamp and "sorted" filler, oversized answer and total, four-column table,
  merged condition, uniqueness clause, shared context), 5 not confirmed (structure copy, formulaic or
  sourceless decoys, thin one-step item, given-that template). Added hard limits on answer size and
  simplifying, setup filler and real selection phrases. Ledger updated.
- Part D round s3 (siblings): 3/5 caught. Judge reasons on written items: 3 confirmed (a table whose
  rows did not add up to its total, now gated by the checker; merged "or" condition; one template
  twice from two near-twin parents), 6 not confirmed (structure overlap in general: 12/15 reals share
  a skeleton; easy-item meaningless decoys; tiny context; place labels; mechanical decoys; total in
  stem). Ledger updated.
- Part D round s4 (siblings): 4/5 caught. Judge reasons on written items: 5 confirmed (every wrong
  choice a traceable slip, vivid scene detail, fully round row totals, two-way table with no totals,
  merged "at least" condition), 3 not confirmed (key placed last, thin one-step structure, near-copy
  of basic reals). Ledger updated, with a "Why siblings still get caught" section.
