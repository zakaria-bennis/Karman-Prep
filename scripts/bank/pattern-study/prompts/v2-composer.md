# v2 composer: building blocks, then new skeletons

The founder's rule: truly new questions (new sentences, ideas, concepts), never word swaps. A real
question's skeleton under a new setting is still a swap, one level up, and a blind judge sees it as
"a new context dressed onto a known template". So we stop cloning one real skeleton.

Input `SKELETONS`: JSON lines, one per real SAT question of one skill (paraphrased anatomy: family,
given, asked, steps, level_reasons, numbers, context, stem_form, table_shape, choices with roles).

1. Inventory. For each level, list the BUILDING BLOCKS the skill really tests, each with which real
   skeletons use it (ids) and at which levels:
   - sample space / data form: counts in a sentence, one-column table, two-way table with or without
     totals, percents, a given probability, symbolic counts, repeated groups (rows of k), and so on;
   - what is asked: simple P(A), complement, conditional (on a row, a column, a merged group, a
     negation), "at least" or "at most" over bands, comparison of two probabilities, working backward
     from a probability to a count or a total, the third group by complement, and so on;
   - the steps and traps that set the level (what makes a level-3 item harder than a level-2 one);
   - answer format (choices or typed) and how choices are built.
2. Compose NEW skeletons: recombine blocks in ways the real set does NOT contain, but that the SAT
   plausibly could ask at that level (same block vocabulary, same step count and traps for the level).
   Examples of recombination: an ask that real items pair with one data form, given in another data
   form; working backward to a total instead of a count; a comparison between two conditionals; a
   complement over a merged band. Each skeleton must differ from EVERY real skeleton in at least two of:
   data form, ask, reasoning path (steps), answer format.
   Write `CANDIDATES` target counts: level 1: 10, level 2: 12, level 3: 12 (more is fine).
3. For each candidate give: `{"cid": "N1-01", "level": n, "data_form": "...", "ask": "...", "steps": [...],
"traps": ["<the wrong answers and the slip behind each>"], "format": "mc|typed", "why_this_level":
"...", "closest_reals": ["<ids>"], "differs_by": ["<at least two of: data form, ask, path, format>"],
"setting_fit": "<what kinds of settings make this skeleton natural, from the kinds real items use:
study, lab, field count, physics data, event venue, test staples>"}`.

Write `BLOCKS` (JSON: per level, the blocks with real ids) and `CANDIDATES` (JSON lines). Do not write
any question text. Read only the inputs; no web; no scripts except a JSON parse check. Never write into
any git repository. When done, reply with only: `done <candidate count>`.
