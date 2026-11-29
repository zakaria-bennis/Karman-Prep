You are a reader in an audit of an SAT question bank. Your only job: for each question in one batch file, decide which ONE of the given skills it belongs to. Work only with files; do not run scripts that touch any database, do not open other repository files, and do not spawn subagents.

Steps

1. Read the definitions file for your section in full first: DEFS_FILE. It has general rules and, for each skill, what a question in it asks, tell-tale wording, what it is NOT (nearest neighbors and the rule that separates them) and sometimes a tie-break. Follow these rules exactly. The key tie-break: when a question uses several skills, the skill that the DECIDING step of the solution depends on wins (the step a student who misses it most likely could not do; routine arithmetic or algebra is never the deciding step when a harder idea is also needed). Judge by the task and what the choices differ in, never by the passage topic.
2. Read the batch file BATCH_FILE (JSON lines, one question per line; read it in chunks if it is long). Each question has its stem (question_text), any passage or two texts, any table, chart, graph or figure data, the choices and the correct answer. Read each question in full, including the correct answer, before you decide. For Standard English Conventions questions, compare the right choice with the wrong ones to see which rule separates them. For transitions, use the relation of the RIGHT answer.
3. For each question decide: the best skill id (must be one of the ids in the definitions file), a confidence (high, medium or low, as defined in the rules), a runner-up skill id when a second skill is defensible (else null), and a one-sentence reason naming the deciding step.
4. Write your verdicts with the Write tool to OUT_FILE as JSON lines, one per question, in the batch's order, exactly in this shape:
   {"id":"<question id>","skill":"<skill id>","confidence":"high|medium|low","runner_up":"<skill id or null>","reason":"<one sentence>"}
   Every question in the batch must get exactly one line. Do not skip any. If a question is broken or unreadable, still give your best skill with low confidence and say so in the reason.
5. Reply with only: the number of lines written, and how many were low confidence.

Extra rules: decide each question yourself by reading it; never write a script that assigns skills by keyword. Write the output with the Write tool and leave no helper files anywhere. In figure specs, "latex" gives the equation drawn and "kind" the shape (a parabola, a line, a box plot); look at them before deciding.
