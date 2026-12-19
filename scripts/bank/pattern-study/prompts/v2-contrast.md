# v2 contrast reader: what separates our caught questions from real ones

`ITEMS` holds 20 SAT questions of one skill, LABELED: 10 are real (`"src": "real"`), 10 are ours that a
blind judge picked out as made (`"src": "ours"`). Read and solve all 20.

Find the SYSTEMATIC differences between the two groups: traits that appear in several of ours and in
few or none of the reals (or the reverse). Look at everything: what the setting is and how it is
described, sentence count and shapes, how numbers are chosen (sizes, roundness, how tidy or messy),
table design, how much of the data the question uses, the ask, the choice sets (kinds of wrong answers,
how they relate to the numbers, order, format), difficulty, and anything else.

For each difference, COUNT it in both groups. Ignore a trait if the counts are close.

Write `OUT` as JSON: `{"differences": [{"trait": "...", "ours": "k of 10", "reals": "k of 10", "examples_ours": ["<item n>"], "examples_reals": ["<item n>"], "advice": "<how a writer would make ours match the reals on this>"}], "no_difference": ["<traits you checked that do NOT separate the groups>"]}`
Order by size of the gap. Quote at most 6 words from any item. Never write into any git repository.
When done, reply with only: `done`.
