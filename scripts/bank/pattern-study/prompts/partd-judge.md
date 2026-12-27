# Part D judge: find the questions that are not real

You are an expert on the digital SAT. The file `ITEMS` holds 20 multiple-choice questions for one
skill, labeled Q1 to Q20. Exactly `K` of them were written recently by a writer imitating the SAT; the
rest are real SAT questions. Your job: find the written ones.

Rules: read only `ITEMS`. No other files, web or scripts. Formatting (quote marks, dash characters,
line breaks) has been made uniform, so judge content: passage, topic, wording, logic, choices, wrong
answers, difficulty. The real items were transcribed from scans, so some carry transcription errors
(typos, a missing period or space, a stray line break, a repeated word). The real exam has none of
these; do NOT use them as evidence either way. In Math, notation is stored three ways (plain
text, \( \) and $ $) in real items too, so notation style is not evidence either. Read every question closely and solve it.

Write `OUT` as JSON:
`{"picks": [{"label": "Q7", "confidence": 1-5, "reasons": ["<specific tell>"]}], "ranking": ["<all 20 labels, most likely written first>"], "general_tells": ["<what in general gave written ones away>"], "hardest_to_call": ["Q..", "Q.."]}`
`picks` has exactly `K` entries. Quote at most 8 words from any item.
When done, reply with only: `done`.

Writing files: use the Write tool. If Write fails because a hook "did not respond before its timeout"
(a known host problem tonight), write the same content with Bash instead, e.g.
`cat > <path> <<'JSONEOF'` ... `JSONEOF` (Bash goes through the same user safety hook). Then check the
file parses (`node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' <path>` for JSON).
