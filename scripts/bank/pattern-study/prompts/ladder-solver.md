# Independent solver: check trial Math items against their parents (measurement only)

Inputs: `PARENTS` (real items, JSON lines) and `ITEMS` (trial items, JSON lines, field `parent` =
1-based parent index). Ignore any `solution` field until you have solved the item yourself.
For each item: (1) solve it; (2) is there exactly one correct choice and is the key right? (3) for each
wrong choice, name the slip that produces it and the slip behind the parent's choice in the same slot;
same slip or equally loose? (4) are table totals consistent? (5) did the edit stay inside its rung
(rung 1: numbers only; rung 2: numbers and setting, same frames)?
Write `OUT` as JSON: `{"items": [{"parent": n, "ok": bool, "one_answer": bool, "key_right": bool, "slips_match": bool, "tables_ok": bool, "in_rung": bool, "fix": "<what to change, if anything>"}]}`.
Then, if an item is not ok, FIX it in `ITEMS` (rewrite that line, keeping the rung) and set ok after
your fix in a field `fixed: true`. Read only the two inputs; no web; no scripts except a JSON parse
check. Quote at most 8 words. When done, reply with only: `done ok <n> fixed <n>`.

Writing files: use the Write tool; if a hook times out, use Bash.
