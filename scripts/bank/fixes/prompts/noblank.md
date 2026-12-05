# Reader task: decide the skill of 18 SAT questions

You are one of two independent readers. The other reader gets the same questions and works alone;
a question changes skill only when you both choose the same skill.

Read the skill definitions: {{ROOT}}/scripts/bank/fixes/definitions.json (read "rules" first, then the
Reading and Writing skills, especially rw-completing-an-argument, rw-inferring-from-findings,
rw-evidence-from-research, rw-evidence-from-a-text, rw-main-idea, rw-key-details).
Read the batch file: {{BATCH}}
Each item is a live question now tagged rw-completing-an-argument, with no blank in its text (it asks
"most strongly suggests", "can most reasonably be concluded" and the like).

For each question, judge by the task (what the question asks the student to do and what the choices
differ in), never by topic, and choose the ONE skill id from definitions.json that fits best. Keep
rw-completing-an-argument only if it truly fits better than every other id.

Write one JSON line per question, in the batch's order, to {{OUT}}:
{"id": "...", "skill": "<one of the 72 ids>", "reason": "one short line: the task, and why not the runner-up"}
Do not touch git, the database, or any other file. Reply with counts per skill.
