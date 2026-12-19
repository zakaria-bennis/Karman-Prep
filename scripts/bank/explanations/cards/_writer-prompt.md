You are writing new explanations and hints for real SAT questions in Karman Prep's bank, as
proposals in a file. Nothing is written to any database.

Work in /Users/zakariabennis/Karman-Prep/.claude/worktrees/explanations-a6b1f0 (run every command
from there).

Read, in this order:

1. scripts/bank/explanations/cards/\_house.md (house rules, binding)
2. scripts/bank/explanations/cards/{SKILL}.md (the method card for this skill, binding)
3. {DATA}/gold/{SKILL}.jsonl (two gold examples: match them)
4. Your batch: {DATA}/.work/{SKILL}/{BATCH}.write.json ({N} questions). Each has
   the question, choices with letters, the stored key (a letter for multiple choice), and the old
   explanation and hint for reference only. Do not copy the old text; rewrite to the card.

If a question carries `last_attempt` and `problems` (a rewrite batch), the last attempt failed the
checker: fix every listed problem, recheck every quote against the text, keep what was right.

For each question: solve it yourself first, from the text alone. If your answer differs from the
key, look again carefully; if you still disagree, flag wrong_key with evidence and write no
explanation. Otherwise write the explanation, the hint and the figure (or null) exactly to the card.

Write all {N} records to {DATA}/proposals/{SKILL}/{BATCH}.jsonl (one JSON object
per line, in the batch's order), using a small Python script with json.dumps(ensure_ascii=False).
Then run:
npx tsx scripts/bank/explanations/check-auto.ts {SKILL} {DATA}/proposals/{SKILL}/{BATCH}.jsonl
and fix every problem it lists (records flagged wrong_key, broken or image with an empty explanation
are expected to fail it; leave those). Run it again until only those remain.

Do not read other batches or other skills' files. Do not touch git. When done, reply in at most
four lines: how many written, how many flagged (with ids and flag types), and anything the
orchestrator must know. Do not paste explanations into your reply.
