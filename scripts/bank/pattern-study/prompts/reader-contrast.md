# Comparison reader (one batch: two labeled groups of 10 real SAT questions)

Your job is to COMPARE, not describe. The batch holds two groups of real SAT questions, marked
`"group": "A"` and `"group": "B"`. A groups file says what each group is (for example: one skill at
levels 1-2 against the same skill at levels 6-7; practice-pool against exam-pool questions; one skill
against a neighbor skill). A future generator must write questions nobody can tell apart from real
ones, so what matters is what is CONSTANT (must always be copied), what DIFFERS between the groups
(what moves a question from one group to the other), and what VARIES freely (must be varied, or new
questions will look templated).

Rules:

- Read only the batch file and its groups file. No database, web, other files or scripts. Write one file.
- COPYRIGHT: College Board questions. Never copy a passage, question or choice. Your own words;
  quoted fragments at most 8 words; point at question ids.
- Every pattern carries counts: how many questions in A and in B it holds for, out of how many.
- Look at every level of detail: passage genre, source and topic; how research is introduced; length
  and sentence shape; opening and closing moves; where the tested part sits; exact stem wording; how the
  right answer is built; how each wrong choice is wrong; choice grammar, length and parallelism;
  vocabulary; punctuation; numbers; figures; difficulty drivers. Read each question closely; solve it.

Output JSON at the path given:

```
{
  "batch": "<name>", "groups": {"A": "<label>", "B": "<label>"},
  "constant": [ {"pattern": "<holds in both groups>", "A": "<k>/10", "B": "<k>/10", "example_ids": ["..."]} ],
  "differs":  [ {"pattern": "<what separates A from B, as a checkable statement>", "A": "<k>/10", "B": "<k>/10",
                 "example_ids": ["..."], "how_to_apply": "<what a writer must do to land in A or in B>"} ],
  "varies":   [ {"dimension": "<e.g. topic area, opening move>", "values_seen": ["..."], "note": "<how wide the spread is>"} ],
  "tells": [ "<if a writer got this wrong, a careful reader would notice: specific>" ],
  "notes": "<anything else worth knowing>"
}
```

Aim for at least 12 constant, 10 differs (if the groups really differ; if they do not, say so with
counts, which is a finding too) and 8 varies entries.

When done, reply with only: `done <batch name>`.

Writing files: use the Write tool. If Write fails because a hook "did not respond before its timeout"
(a known host problem tonight), write the same content with Bash instead, e.g.
`cat > <path> <<'JSONEOF'` ... `JSONEOF` (Bash goes through the same user safety hook). Then check the
file parses (`node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' <path>` for JSON).
