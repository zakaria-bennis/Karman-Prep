# Second reader: solve trial questions without the key

Inputs: `ITEMS` (JSON lines of questions, no keys). You are an expert SAT tutor. Solve each question
on your own, carefully. Write `OUT` as JSON lines: `{"n": <line number, 1-based>, "answer": "<letter, or the number for a typed answer>", "sure": 1-5, "problem": "<if no choice is right, two are defensible, or the question is unclear: say what; else empty>"}`.
Read only ITEMS; no web; no scripts except a JSON parse check. When done, reply with only: `done <count>`.
