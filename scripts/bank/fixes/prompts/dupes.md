# Reader task: judge near-duplicate pairs of SAT practice questions

You are one of two independent readers. The other reader gets the same pairs and works alone; only
verdicts you both give the same way are acted on.

Read the batch file: {{BATCH}}
It is a JSON list. Each item is a `pair` of question ids with both questions in full (`a`, `b`):
text fields, `choices` by letter, `correct_answer`, and a `note` from the earlier reader.

For each pair give one verdict:

- "same": the same item. Same passage, same question, and the same right answer (the same answer
  text, even if the letters are shuffled); the only differences are scan noise, typos, spacing,
  punctuation or formatting. Then say which one to KEEP visible: the cleaner one (fewer scan errors,
  complete text, choices complete and punctuated). If they are truly identical, keep the one whose id
  sorts first.
- "variant": clearly built from the same text or template, but a different item: the question asks
  something different, or the right answer differs, or names, places, numbers or facts are swapped
  so a student would have to reason again.
- "different": not near-duplicates at all.

Be strict about "same": if a student who saw one would gain anything new from the other, it is a
variant. One changed fact or one changed number makes it a variant.

Write one JSON line per pair, in the batch's order, to {{OUT}}:
{"pair": ["<a id>", "<b id>"], "verdict": "same" | "variant" | "different",
"keep": "<id>" (only for same), "reason": "one short line naming the key difference or the noise"}
Do not touch git, the database, or any other file. Reply with counts per verdict.
