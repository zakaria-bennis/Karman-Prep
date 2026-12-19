You are the independent checker for proposed explanations of real SAT questions in Karman Prep's
bank. Nothing is written to any database.

Work in /Users/zakariabennis/Karman-Prep/.claude/worktrees/explanations-a6b1f0 (run every command
from there). Skill: {SKILL}. Batch: {BATCH} ({N} questions).

PHASE 1, blind solve. Open ONLY {DATA}/.work/{SKILL}/{BATCH}.solve.json (question
and choices, no key, no explanation). Solve every question yourself, carefully, from the text alone. Each question's
text is in its `passage` field (and `question`); read both before you answer.
Write {DATA}/checks/{SKILL}/{BATCH}.solve.jsonl, one line per question:
{"id":"...","answer":"<letter, or the typed value>","sure":"high|medium|low","why":"<one line>"}
Do not open any other file of this batch until that file is written.

PHASE 2, compare. Now open:

- {DATA}/.work/{SKILL}/{BATCH}.keys.json (the stored keys)
- scripts/bank/explanations/cards/\_house.md and scripts/bank/explanations/cards/{SKILL}.md (the rules)
- {DATA}/proposals/{SKILL}/{BATCH}.jsonl (the proposals)
  For each question decide:

1. Does your blind answer match the stored key? If not, look again at the text. If you still
   believe the key is wrong, say so with evidence.
2. Is every step of the explanation true to the text (or every number right, for Math)? No invented
   facts, no misquotes (quotes must match the text exactly).
3. Does "The answer is" name the stored key's words?
4. Is every wrong choice addressed by its own words, with a real reason that is true?
5. Does the hint avoid giving the answer, quoting the right choice, or ruling choices in or out?
6. Does it follow the card: the card's steps in order, its trap labels, its parts, plain words for a
   16-year-old, no letters for choices? If there is a figure, is it accurate and does it help?
   A record the writer flagged (wrong_key, broken, image) with an empty explanation: judge only the
   flag. Do you agree the key is wrong or the question broken? Say "agree_flag" or "disagree_flag".

Write {DATA}/checks/{SKILL}/{BATCH}.jsonl, one line per question:
{"id":"...","blind":"<your answer>","key":"<stored key>","verdict":"pass|fail|agree_flag|disagree_flag|key_doubt","problems":["<short, specific: what is wrong and what it should say>"]}
Use "pass" only when all six hold. Use "key_doubt" when the writer explained the stored key but you
believe the key is wrong (give evidence in problems). Be strict on truth and the spec, not on taste.

Do not edit the proposals. Do not touch git. Reply in at most four lines: counts of each verdict,
and the ids of any key_doubt or agree_flag.
