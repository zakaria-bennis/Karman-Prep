# Skill audit: run state (phase 2)

Read this to pick the run up in a fresh session. Branch `claude/skill-audit-1a0145`. Read-only on the
database throughout. Phase 1 is done (`PILOT-REPORT.md`).

## Rules in force

- Founder, 2026-11-29: at most **20 questions per reader context**, one batch, then it ends. Same cap
  for the second read. The orchestrator works from verdict files with scripts, not by reading
  question text in bulk.
- Up to four readers at once while `uptime` load is under about 8; two otherwise. No dev server,
  browser or builds.
- The orchestrator's rulings on the four phase-1 flags are already in `definitions.json` (`flags`).

## Working folder

`W=/private/tmp/claude-501/-Users-zakariabennis-Karman-Prep--claude-worktrees-skill-audit-1a0145/10547f4f-ae4f-4623-96cb-72b4a6cbd7c0/scratchpad`
(a temporary folder: if it is gone, rebuild it with the commands below; finished verdicts are also
copied into `phase2/verdicts/` in the repo at each commit).

- `$W/full/all.jsonl`: all 10,565 real live questions with their current skill
  (`node scripts/bank/skill-audit/draw-sample.mjs /Users/zakariabennis/Karman-Prep/.env.local $W/full --all`).
- `$W/p2/questions.jsonl`: the 9,485 questions the pilot did not read, plus 108 pilot questions in
  the seven skills the rulings touch (re-read under the new rules): 9,593 in all.
- `$W/p2/batches/`: 481 blind batches of 20 (274 `rw-`, 207 `math-`), from
  `node scripts/bank/skill-audit/prep-batches.mjs $W/p2/questions.jsonl $W/p2/batches --size 20 --seed karman-audit-p2`,
  plus `reader-prompt.md` (a copy of the repo's) and the two section definitions files.
- `$W/p2/verdicts/<batch>.jsonl`: one reader verdict per question.
- `$W/p2/claimed/<batch>`: marks a batch handed to a reader. `$W/p2/claim.sh N` prints and claims the
  next N unclaimed batches. A claimed batch with no complete verdict file needs a new reader
  (delete its claim mark).
- `$W/pilot/merged/verdicts.jsonl`: the pilot's verdicts with phase-1 rulings applied.

## Current reader setup (from 2026-11-29 01:25)

- Batches of 20 grouped by the question's CURRENT domain: `$W/p2/dbatches/<dom>-NNN.jsonl`
  (`ii` 73, `cs` 74, `ei` 71, `sec` 57, `alg` 75, `adv` 66, `psda` 27, `geo` 32; 475 batches, 9,433
  questions), made by `prep-domain-batches.mjs $W/p2/questions.jsonl $W/p2/dbatches --skip-ids
$W/p2/done-ids.txt`. Each domain has a compact card `card-<dom>.json` (its skills plus nearest
  neighbor domains); `card-rw-all.json` and `card-math-all.json` are for questions a reader marked
  "outside".
- 160 questions were already read in 20-batches with the full definitions (`$W/p2/verdicts/`,
  math-001 to math-008). They count; they are skipped by the domain batches.
- Reader: `subagent_type: intent:rune`, `model: sonnet` (about 49k tokens per batch against 100k for
  a general-purpose agent). Prompt: the text of `reader-prompt-card.md`, then
  `Card: D/dbatches/card-<dom>.json  Batch: D/dbatches/<name>.jsonl  Output: D/dverdicts/<name>.jsonl`
  with D = `$W/p2`. The orchestrator works through the batches in index order (ii, cs, ei, sec, alg,
  adv, psda, geo). A batch is done when `$W/p2/dverdicts/<name>.jsonl` has as many lines as the batch.
- Launching: a dispatcher subagent (general-purpose, Sonnet) gets a list of batch names and starts
  the readers ONE AT A TIME in the foreground (`$W/p2/dispatch.md`, reader template
  `$W/p2/dbatches/reader-task.txt`). Dispatchers never read questions. Two dispatchers at once while
  load is high (it was 17 at 01:15), up to four if load stays under 8.
- 2026-11-29 05:20: 414 of 475 batches done. Still to read (61): alg-071..075, adv-023..033,
  adv-057..066, psda-024..027, geo-002..032. Readers stopped when machine load hit 110 and the host's
  tool hook began timing out; resume once load is back under about 12. Check with
  `node $W/p2/validate.mjs $W/p2` (complete, bad, still to do).
- Checks: `node $W/p2/agree.mjs $W/p2` compares card verdicts with the earlier full-definition
  readings (`$W/p2/verdicts-90`) where they overlap.

## Steps

1. **Readers** (in progress): one Sonnet subagent per batch, prompt "Read $W/p2/one.md and follow it.
   Batch name: <name>". Progress: `node $W/p2/progress.mjs $W 15`.
2. **Second read**: every proposed move (phase 2 and pilot), blind (no current or proposed skill
   shown), by Opus, 20 per context. Agreement means it picks the proposed skill.
3. **Disagreements**: reviewed by the orchestrator through capped subagents; decisions go to a
   decisions file (`apply`, `hold`, `keep`, `retarget`).
4. **Proposal**: `node scripts/bank/skill-audit/build-proposal.mjs $W/full/all.jsonl
$W/pilot/merged/verdicts.jsonl $W/p2/verdicts <second-read-dir> <decisions.jsonl> <out.json>`.
5. **Apply script** (written, never run for real here): `apply-moves.mjs <env> <proposal.json>`
   is a dry run unless `--apply` is given.

## Status

- Readers: started 2026-11-29 01:10 with batches of 20. Earlier 90-question readings (12 batches)
  are set aside in `$W/p2/verdicts-90` and are not used.

## Done (2026-11-29 07:00)

- All 475 first-read batches and 44 second-read batches are complete; copies are in `phase2/dverdicts/`
  and `phase2/sverdicts/`. The proposal is `phase2/proposal.json` (602 apply, 237 hold); the report is
  `PHASE2-REPORT.md`. Rebuild with `build-proposal.mjs` pointed at a folder holding both
  `phase2/verdicts/` and `phase2/dverdicts/`, second reads `phase2/sverdicts/`, and an empty decisions file.
- Nothing has been applied. `apply-moves.mjs` dry run: 602 ready.
