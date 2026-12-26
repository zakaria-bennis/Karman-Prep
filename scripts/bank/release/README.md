# Bank release: held real questions back into practice

Tools from the 2026-12-01 review of real questions that are not live. Nothing here holds question
text. The packets, reader outputs, plan, dry run and backups hold real text and stay outside this
public repo (`BANK_RELEASE_DIR`, by default `/Users/zakariabennis/Karman-Prep-bank-release-2026-12-01`).

A held question reaches a student only when all of these are true: it is live (`import_status` ok,
not archived), `publish_status` is `publish_ready`, its pool is `practice`, it has a 72-skill tag, and
its answer key entry carries a review record whose seal matches the row. These tools never create a
review record. They only release questions that already carry a valid one.

Steps:

1. `build-packets.py`: picks held questions that are not copies of a live one and writes packets of
   at most 20 for two independent readers (`reader-prompt.md`).
2. `build-plan.py`: keeps a question only when both readers give the same verdict and the same
   skill, and both back the key. A repair goes in only when both readers' repairs give the same
   text, or a recorded third look picks the smaller one.
3. `build-blind.py` and `blind-prompt.md`: every repaired question is solved again by a reader who
   never sees the key. It stays in the plan only if that answer matches the key.
4. `apply.ts`: dry run by default. Backs up first, refuses any row that changed since the plan,
   repairs and reseals while the row is still hidden, writes the tag, lifts the hold last.
   `--apply` needs `--approved "<the founder's words>"`. `--restore` puts a backup back.

Writing to the live bank needs the founder's go-ahead for each batch.
