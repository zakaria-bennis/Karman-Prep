# Question bank scripts

Scripts for the explanations pass (`explanations/`) and the fixes pass (`fixes/`) on the live question bank.

This repository is public, so **no question, passage, choice or explanation text is kept here**. Everything those
scripts read or write that holds real question text (snapshots, batches, proposals, checks, final files, backups,
reader results) lives outside the repository, in the folder named by `KARMAN_BANK_DATA`. When it is unset, the
scripts use `~/Karman-Prep-bank-fixes-2026-12-01/explanations-data`, which has two folders, `explanations/` and
`fixes/`.

What stays here: the scripts, the method cards and reader prompts (`explanations/cards/`, `fixes/prompts/`), and the
skill definitions (`fixes/definitions.json`). None of them quote a question.

Writing to the live bank needs the founder's go-ahead for each batch.
