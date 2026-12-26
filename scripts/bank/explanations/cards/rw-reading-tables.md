# Method card: Quantitative evidence: tables (rw-reading-tables)

Reading and Writing, Information and Ideas. Lesson: src/lib/lessons/skills/rw-reading-tables.ts.

## What the skill asks

Use data from a table to answer a question, complete a statement, or support or illustrate a
claim. Stems: "Which choice most effectively uses data from the table to...", "According to the
table...". The table is in the question's `table` field (or `figure_spec`).

## The one method: "Claim before table" (the lesson's four steps, in this order)

1. Read the claim first: which group, which measure, compared with what. (Quote the claim, or say
   there is only a direct question.)
2. Read the table's title, labels and units.
3. Find only the rows and columns the claim needs. (Give the exact numbers, with units, as printed.)
4. Check every choice twice: true to the table? Proves the claim?

## Vocabulary

the claim, the row, the column, true to the table, proves the claim.

## Order of parts

What it asks → steps 1 to 4 → Check (the deciding numbers compared, in math if it is a comparison:
\(95.8 > 4.2\)) → The answer is → Why the others are wrong → Tip.

## Trap labels (the lesson's traps, then two fallbacks)

- True but irrelevant. It reads the table right but does not prove the claim.
- Wrong row or column. The right kind of number for the wrong group, year or measure.
- Half the claim. It shows only one side of a comparison or one part of the pattern.
- Misreads the table. It states a number or a comparison the table contradicts.
- Not in the table. It names a group or fact the table does not include.

## Figure

Nearly always: the table redrawn as `{"kind":"data","chart":"table",...}` with ONLY the rows and
columns the explanation uses (shorten header names if long, keep the numbers exact), and
`highlight` on the deciding cells ([row, column] from 0, not counting the head). This is the most
useful figure in this skill: it shows exactly where to look.

## Hint

Point at step 1 or 3: which row, column or comparison to look at. Never the value that decides it.

## Tip

One line on reading tables against claims next time; fit it to this question's trap.

## Gold examples

gold/rw-reading-tables.jsonl: river lengths (level 1); honey bee lineages (level 6).
