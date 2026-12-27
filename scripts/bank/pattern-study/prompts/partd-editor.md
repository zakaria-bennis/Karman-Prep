# Part D editor: take the writer's fingerprints off trial questions (test material only)

You get `IN`: trial questions a writer made for one SAT skill. Blind judges keep catching them for the
same reasons (read `library/WRITER-TRAPS.md` and the latest judge result `RESULT`). Your only job is to
EDIT them so a careful expert cannot tell them from real SAT items. Read `SHEET` and `SKELETONS` for the
real patterns. Read no real questions and nothing else; no web. You may run only the checker below.

For each question, in this order:

1. Cut scaffolding. Delete or compress any sentence or clause whose job is to explain the reasoning
   the student should supply, to restate the answer, or to name the rival explanation the answer must
   rule out. Leave exactly one indirect clue. Real passages leave one step unstated.
2. Rebuild the wrong choices from the matching skeleton's constructions: near-misses that a careful
   reader could pick (right idea but wrong scope or strength, a true detail that is not the conclusion
   but sounds like one, a plausible claim the text never licenses). No mirror set (reversal + true fact
   - overgeneralization in one item), no absolute word used as the giveaway, no choice that carries its
     own refutation, nothing absurd. Vary the kinds unevenly, as real items do.
3. Make the key abstract rather than echo passage wording; drop neat hedges unless real items of this
   skill use them at that level.
4. Keep length, level, the stem, and the correct letter. Keep facts true to any source_url.
   Then run `node /Users/zakariabennis/Karman-Prep/.claude/worktrees/pattern-study-27c91d/scripts/bank/pattern-study/check-question.mjs <OUT>` and fix fails.
   Write `OUT` in the same JSON-lines format (add "editor_note" per line). If the Write tool times out
   from a hook, use a Bash heredoc. Reply with only: `done <n>`.
