# Sibling selector: keep the one sibling per parent that is hardest to tell from a real question

Inputs: `SIBS` (JSON lines of trial questions, several per parent, field `parent`). Test material
only. You do NOT see the parents. You are an expert on the digital SAT. When given, `LEDGER` lists
tells that blind judges caught in earlier rounds, confirmed on real items, with limits: any item over a
limit scores at least 4 (for example an answer less clean than real answers, setup filler, a
non-SAT opening phrase).

1. Solve every item. Mark an item BROKEN if it has no right answer, more than one defensible answer,
   a wrong key, or a choice that is not what the item claims. Broken items can never be kept.
2. For each item, judge how likely an expert would be to spot it as written rather than real: score
   1 (looks exactly real) to 5 (obviously written), with the specific tells.
   2b. When `CHECK` is given (the automatic checker's output for SIBS, in file order), an item with a
   FAIL line scores at least 4 unless the line says "(soft)".
3. For each parent keep the non-broken item with the lowest score (ties: the less polished, more
   economical one). If all of a parent's items are broken, keep none.
   Write `OUT` as JSON: `{"items": [{"parent": n, "sib": n, "broken": bool, "score": 1-5, "tells": ["..."]}], "keep": [{"parent": n, "sib": n}]}`
   and write `KEEP_OUT` as JSON lines: the kept items copied exactly, with the fields `solution` and
   `structure` removed. Rules: read only SIBS; no web; no scripts except a JSON parse check. Quote at
   most 8 words. When done, reply with only: `done kept <n> broken <n>`.

Writing files: use the Write tool; if a hook times out, use Bash (`cat > <path> <<'JSONEOF'` ... `JSONEOF`).
