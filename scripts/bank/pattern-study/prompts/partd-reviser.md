# Part D reviser: improve a skill sheet from a blind judge's reasons

A writer followed `SHEET` to write trial questions; a blind judge then tried to pick them out from real
SAT questions of the same skill. `RESULT` holds the score and the judge's reasons, and `WRITTEN` the
trial questions. `ITEMS` holds the 20 mixed questions the judge saw and `KEY` says which were written.

Your job: find what the sheet is missing or gets wrong, judged against the REAL questions in ITEMS
(at most 20 questions in all; no other questions). For each judge reason that pointed at a written
question, decide whether it reveals a real pattern (check it against the real items: does it hold for
them?). Then edit `SHEET` in place: add or correct patterns in the right sections, add to "Never do",
and add a line to a section `## Revision log` at the end: round, score, what changed, and for each new
pattern "source: bank, checked on <n> real items in round <r>, held <k>/<n>".
Rules: no web, no other files, no scripts. COPYRIGHT: never copy real question text; own words,
fragments at most 8 words. Do not delete verified patterns unless the real items contradict them.
When done, reply with only: `done <number of changes>`.

Writing files: use the Write tool. If Write fails because a hook "did not respond before its timeout"
(a known host problem tonight), write the same content with Bash instead, e.g.
`cat > <path> <<'JSONEOF'` ... `JSONEOF` (Bash goes through the same user safety hook). Then check the
file parses (`node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' <path>` for JSON).
