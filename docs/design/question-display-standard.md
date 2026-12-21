# How a question looks on the quiz screen

The founder's standard for every question on the student quiz screen (QuizShell), set on 2026-12-20
from his review of 57 layouts: one real live question of each layout, in dark mode, on a computer
and a phone. Bluebook is the reference when a case is not covered here. Every rule below is meant to
become an automatic check that runs across the whole live bank.

## Every question

1. **Space before the answers.** A clear gap, about one line, between the question and the first
   answer choice. Today they sit too close.
2. **Answer text matches Bluebook.** Same font and weight as the official test; not bold. One
   answer has one weight throughout (a number and its unit, such as "cubic units", match).
3. **No stray line breaks.** No break in the middle of a sentence. Where a break is right, the two
   parts get proper paragraph space, never cramped.
4. **No lone punctuation.** A question mark or other mark never sits alone on a line.

## Phone

5. **Use the width.** Answer choices and math spread across the screen. Never one or two words per
   line, never "V =" alone on its line, never a phrase like "infinitely many" split for no reason.
6. **Scrolling stops at the end of the answers.** No empty scroll past the question.
7. **The question number sits at the top**, above the passage, on every layout.
8. **Normal line spacing.** Only a line holding a tall piece of math (a fraction) gets extra space.

## Math

9. **Equations and lists are centered above the question; the question comes last.** This covers
   a system of equations and statements I, II and III. With a figure on a phone: the figure, then
   the equations, then the question.
10. **The lines of a system sit close together.**
11. **A word problem's context and question are merged** when the context is short (layout 8).
    A long setup may keep its question as its own paragraph ("Based on the design ...", layout 12).
    _To confirm with the founder: the exact rule for when a break stays._
12. **Two figures sit side by side** (a table and a graph).
13. **Tables are real tables.** A table typed into the question's words is a broken question.
14. **Answer choices that are tables** stand upright, and the shaded answer card holds the whole
    table.

## Figures

15. **Bars are less opaque**, in bar graphs and histograms.
16. **Bars sit closer together**: about half today's gap.
17. **A shaded region is clearly visible** when a graph has one.
18. **Table headings are centered** in their column (for example "y" and "Frequency").

## Reading and Writing

19. **The question sits with the answers, never in the passage.** That includes the student's
    goal in a notes question ("The student wants to compare ..."): it belongs with the question, on
    the right on a computer and below the passage on a phone.

## Layouts he approved as they are

2, 3, 7, 9, 13, 14, 19, 26, 30, 35, and 36 to 57 except where a rule above applies (the answer
weight applies to all). The approved pictures are kept on the founder's Mac only, since the repo is
public.

## Round 2 (2026-12-20)

20. **Statements I, II and III are listed under the question,** left-aligned and apart from any
    equation, on every screen size, with or without an equation.
21. **An italic f or j after a word gets a little room**, so "the function f is" reads cleanly.
22. **A table beside a graph is as tall as the graph.** Two tables side by side fill the pane.
23. **Two triangles (or other drawn shapes) sit side by side.**
24. **Answers have the same margin on the left and right** on a computer.
25. **Crossing out on a phone is a switch beside the bookmark:** turn it on, tap answers to cross
    them out, turn it off to answer again.
26. **Table answers are centered in their card.**
27. **A figure that cannot be drawn properly is redrawn by hand or the question is removed.**

## Round 3 (2026-12-20)

28. **Parentheses grow to fit a fraction** inside them, everywhere math is shown.
29. **Every shaded region is checked by a script**, `scripts/figures/check-regions.ts`, run on the
    live bank: shading on the right side, each edge exactly on its inequality's line, a strict
    inequality's edge dashed and any other solid, and no question that says a region is shown
    without one. Graphs and charts can be answer choices; no live question has them yet.

## Wide tables, grouped bars, circles, underlined words (founder, 2026-12-20)

- **Wide table on a phone:** same text size. A line above says "Swipe for more columns", a bar below
  shows how much is left, and the first column stays in place, solid once swiped.
- **Wide table on a tablet or laptop:** the text shrinks, from 18px down to 13px at the least, until
  every column fits (`src/components/learn/figures/table-fit.ts`). Only a table too wide even then
  scrolls, with the same line above it.
- **Grouped bars:** each group differs by pattern, not only by shade: gray, stripes, blue.
- **Circle on a grid:** the grid boxes are always square, so the circle is round.
- **Underlined words:** underlined in the passage, never named on a line of their own.

## What the first check led to (2026-12-20)

- **A long equation is set smaller until all of it shows** (`EquationLine.tsx`). Its end is never
  hidden past a phone's edge.
- **A drawn shape on a narrow phone keeps every label**, text at 12px or more, and an angle's measure
  is written inside its angle wherever there is room.
- **No word in a table is broken in two.**
- **A sentence the source broke with an empty line is joined.** Words a line names as underlined
  ("Underlined claim: ...", "The word placed is underlined in the excerpt.") are underlined instead.

- **No line or curve runs through a number on a graph's axis** (founder, 2026-12-21), nor through
  "O", x or y. The number moves to the nearest clear spot beside its own tick: along the axis, to its
  other side, or a little further off (`src/lib/figures/engine/clear-numbers.ts`). One with no clear
  spot at all, seen only on the narrowest phones, is left out; its tick stays.

## How the standard is kept (2026-12-20)

The rules run by themselves, so a question cannot drift from the standard unseen.

- **The rules:** `src/lib/question-bank/display-check.ts` (words and answers) and
  `src/lib/figures/engine/display-checks.ts` (drawings, at a laptop's, a phone's and the narrowest
  phone's width). They lay a question out with the quiz screen's own code. A new display rule gets
  its check here, and a test with an invented fault.
- **Before a generated question goes live:** `src/lib/generator/persist.ts` hides one with a fault.
- **Every night, every live question:** `.github/workflows/question-display-nightly.yml` runs
  `scripts/question-display/check-bank.ts`, and fails when a live question has a fault. This is what
  catches an imported or hand-edited question. Run it by hand after any bank change. The repository
  is public, so its log names ids and faults, never a question's words.
- **On the real screen:** `scripts/question-display/screen-check.mjs` opens questions in the quiz at
  three sizes and measures cut-off words, sideways scroll and broken math. Run it by hand after a
  change to the quiz screen, tables or math.
- **Noted, not a fault:** what only a phone 320 wide shows.
