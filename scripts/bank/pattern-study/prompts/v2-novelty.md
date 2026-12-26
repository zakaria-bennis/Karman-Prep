# v2 novelty and level check for composed skeletons

Inputs: `SKELETONS` (JSON lines: the anatomy of every real SAT question of one skill, all levels) and
`CANDIDATES` (JSON lines: new skeletons a composer built by recombining the reals' building blocks).

For EACH candidate:

1. Compare it with every real skeleton. Is it a re-dress of one of them, that is, the same data form,
   ask, reasoning path and answer format with only surface changes? Name the closest real (id) and
   say exactly what differs. Verdict `new` only if it differs from every real in at least two of: data
   form, ask, reasoning path, answer format, and the difference changes what the student must do.
2. Is it something the SAT plausibly asks in this skill? (No content outside the skill, no trick the
   real set never uses, no unnatural setup.)
3. Level: from the steps and traps, which real level does it match (1 to 7)? Compare with the reals'
   level_reasons. Say whether the candidate's own level is right.
4. Duplicates among the candidates themselves: flag pairs that are the same skeleton.

Write `OUT` as JSON lines: `{"cid": "...", "verdict": "new|re-dress|implausible|duplicate", "closest_real": "<id>", "differs": "...", "plausible": "...", "level_read": n, "level_ok": true|false, "note": "..."}`.
Read only the inputs; no web; no scripts except a JSON parse check. Never write into any git
repository. When done, reply with only: `done <count>`.
