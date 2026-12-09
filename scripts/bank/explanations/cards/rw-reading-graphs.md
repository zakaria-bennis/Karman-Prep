# Method card: Quantitative evidence: graphs (rw-reading-graphs)

Reading and Writing, Information and Ideas. Lesson: src/lib/lessons/skills/rw-reading-graphs.ts.

## What the skill asks

Use data from a graph (bar, line, scatter) to complete a statement or support a claim. The graph
is in the question's `figure_spec` (FigureSpec JSON: `frame.categories` are the x labels, each
`series` part has `values`, `labels` name the series as in the key, `frame.yTitle` is the y-axis).

## The one method: "Claim, then axes" (the lesson's four steps, in this order)

1. Read the claim first. (What the statement or claim is about.)
2. Read the title, both axes, the units and the key.
3. Find the exact bars, points or lines the claim (or each choice) names. Compare the start and the
   end. (Give the values as read, with "about" when they fall between grid lines.)
4. Check every choice: true to the graph? About the claim?

## Vocabulary

the claim, the axes, the key, the bar (point, line), true to the graph.

## Order of parts

What it asks → steps 1 to 4 → Check (the deciding values compared in math) → The answer is → Why
the others are wrong → Tip.

## Trap labels (the lesson's traps, then two fallbacks)

- Reversed comparison. It says higher when it was lower, or runs the years backward.
- Wrong line or bar. It mixes up the groups in the key, or compares with data the graph lacks.
- Overreach. It claims a cause, a future, or a measure (an average, a total) the graph does not show.
- Misreads the graph. It states a value the graph contradicts.
- Off the claim. True to the graph but not about what the claim needs.

## Figure

Usually helps: redraw only what is needed in the lesson format. Bar: `{"kind":"data","chart":"bar",
"labels":[x labels],"values":[[series 1 values],[series 2 values]],"legend":[series names],
"yLabel":"...","highlight":[indexes of the x labels that decide it]}`. Line: `{"kind":"data",
"chart":"line","labels":[...],"series":[{"name":"...","values":[...]}],"yLabel":"..."}`. Values
exactly as in the figure_spec. Skip the figure for a scatterplot unless a fit line matters.

## Hint

Point at step 2 or 3: which axis, key entry or bars to compare. Never the comparison's result.

## Tip

One line on reading graphs next time; fit it to this question's trap.

## Gold examples

gold/rw-reading-graphs.jsonl: volcanoes in Eritrea and Guatemala (level 2); Form 4720 penalties
(level 6).
