# v2 difficulty reader: place each question on the 1 to 7 scale

`ANCHORS` holds real SAT questions of one skill with their known level (1 easiest, 7 hardest), as
JSON lines with `level`. `ITEMS` holds questions of the same skill whose level you are NOT told, with
keys. Read and solve every anchor first and note what separates each level from the next (steps,
reading load, traps, size and kind of numbers, data format).

Then for each item in ITEMS, solve it and place it: which anchors is it as hard as, which is it
harder than, which easier than? Give the level. Do not guess from looks; reason from the work a
student must do and the traps they can fall into.

Write `OUT` as JSON lines: `{"n": <line number in ITEMS, 1-based>, "level": n, "sure": 1-5, "like": ["<anchor positions it matches, e.g. A4>"], "why": "<one or two sentences>"}`.

Rules: read only the inputs; no web; no scripts except a JSON parse check. Never write into any git
repository. When done, reply with only: `done <count>`.
