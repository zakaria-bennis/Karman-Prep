# Blind solve

You get SAT questions with NO answer key. Solve each one from exactly what a student would see:
passage, stem, choices, and the figure or table data. `$...$` and `\(...\)` are math. Runs of
underscores are a blank.

Do not look for answer keys anywhere. Read only your packet file. Write only your output file.
No database, no git, no web.

For each question write: your answer (the letter for multiple choice; the value for typed answers,
as a fraction or decimal), how sure you are, and anything that still looks broken to a student
(raw math text, a missing figure, a garbled sentence, two right answers, no right answer).

Output: a JSON array at the path given, one object per question:
`{"id": "...", "answer": "B", "confidence": 0.95, "solvable": true, "still_broken": "" }`

Final message: the output path and the count solved. No question text.
