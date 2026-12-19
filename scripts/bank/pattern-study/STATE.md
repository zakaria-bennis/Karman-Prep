> **Data lives outside the repository (2026-12-01).** The GitHub repo is public, so everything that quotes
> real or generated question text (readings, tallies, results, logs, skeletons, outside claims) sits in
> `~/Karman-Prep-generation-2026-12-01/pattern-study-data/` (override with `PATTERN_STUDY_DATA`;
> see `data-dir.mjs`). Paths below that name results/, tallies/, readings/, partd-log/ or outside/ mean
> that folder. Never commit question text here.

# Pattern study: run state

Branch `claude/pattern-study-27c91d`. Read-only on the database throughout. Task: find how real SAT
questions are built (Part A numbers, Part B readings, Part C library). Generation is NOT part of it.

## Rules in force

- Founder, 2026-11-29: at most 20 questions per reader context; one batch, then the reader ends. The
  orchestrator works from files with scripts and never reads question text in bulk.
- Up to four subagents while `uptime` load is under ~8, two otherwise. No dev server, browser, builds.
- Copyright: question text stays in the scratch folder, never in the repo. The repo holds numbers,
  stem templates that recur 3+ times, patterns, and fragments of at most 8 words.
- Skill tags: the skill audit (branch `claude/skill-audit-1a0145`) may move ~1 in 19 questions.
  Questions its readers proposed to move are left out of batches (`maybe-moving.txt`). RW is fully
  audited; Math per-skill reading waits for the orchestrator's word that moves are written.

## Folders

- `W=/private/tmp/claude-501/-Users-zakariabennis-Karman-Prep--claude-worktrees-pattern-study-27c91d/869c57ab-bdf6-4de9-b2c0-34d84499942c/scratchpad`
  (temporary; rebuild with the commands below).
- `$W/dump/real.jsonl`, `$W/dump/gen.jsonl`: the questions (text). `$W/audit/`: audit verdicts,
  `maybe-moving.txt`, `read-ids.txt`. `$W/batches/`: reader batches and `index.json`.
- Repo: `scripts/bank/pattern-study/` — `results/` (Part A), `readings/` (reader outputs),
  `tallies/` (aggregate.mjs output), `sheets/` (Part C skill sheets), `prompts/`.

## Commands

```
cd <worktree>; ln -s /Users/zakariabennis/Karman-Prep/node_modules node_modules   # once
node scripts/bank/pattern-study/dump.mjs /Users/zakariabennis/Karman-Prep/.env.local $W/dump
node scripts/bank/pattern-study/measure.mjs $W/dump scripts/bank/pattern-study/results
node scripts/bank/pattern-study/report.mjs scripts/bank/pattern-study/results
# audit verdicts: git show origin/claude/skill-audit-1a0145:<jsonl files> plus the audit scratch
#   dverdicts -> $W/audit/all-verdicts.jsonl; maybe-moving = verdict skill != current skill
node scripts/bank/pattern-study/make-batches.mjs $W/dump $W/audit $W/batches
node scripts/bank/pattern-study/aggregate.mjs scripts/bank/pattern-study/readings scripts/bank/pattern-study/tallies
```

Reader (subagent_type `intent:rune`, model sonnet): "Read prompts/reader-rw.md (or reader-math.md)
and follow it. Batch: $W/batches/<name>.jsonl Output: readings/<name>.json".
Second reader + sheet (opus): prompts/check-and-sheet.md with TALLY, DOMAIN_TALLY, NUMBERS,
DEFINITION ($W/definitions.json), CHECK, CLAIMS_OUT, CHECK_OUT, SHEET_OUT paths.

## Progress

(updated as work goes; see bottom)

### 2026-11-29 03:20

- Part A done: `results/` (real-stats.json, gen-stats.json, real-vs-gen.json, overview.md,
  real-vs-generated.md, skills/<id>.md for all 72). Checker `check-question.mjs` and its calibration
  `library/CHECKER-CALIBRATION.md` (made by `calibrate.mjs`). Catalog draft `library/CATALOG.md` (105 kinds).
- Part B running: three dispatcher subagents (prompt `$W/dispatch.md`) over dom-_ (all 8 domains x 2)
  and skill-_ -1/-2 for the 16 Information and Ideas + Craft and Structure skills. Check progress:
  `ls scripts/bank/pattern-study/readings`. A dispatcher skips batches already done, so rerun it with the
  same list if it died.
- Generated questions read with the same checklist (blind-ish, plus `sat_likeness`): batches
  `$W/batches/gen-rw-1,2` and `gen-m-1,2` -> `readings-generated/skill-gen-*.json`.
- Next per skill once `readings/skill-<id>-1.json` and `-2.json` exist: run aggregate.mjs, then one
  opus `intent:rune` agent with `prompts/check-and-sheet.md` -> `readings/claims-<id>.json`,
  `readings/check-<id>.json`, `sheets/<id>.md`.
- Math per-skill reading waits for the orchestrator's word that the audit's moves are written; then
  rebuild `maybe-moving.txt` (it becomes empty once tags are final: re-dump first) and batches.

### 2026-11-29 07:50 (after the 03:30-06:00 memory pause)

HARD RULES now (orchestrator, 07:45): at most TWO subagents alive at once, started directly by this
session (no dispatcher subagents); push after every finished unit; keep this file current.
Use `general-purpose` agents (the `intent:rune` type has no Bash, and the host Write hook was timing out;
prompts tell agents to fall back to a Bash heredoc).

Brief as amended by the founder (via orchestrator): comparison first (contrast batches: level 1-2 vs 6-7,
neighbor skill, practice vs exam pool; prompt `prompts/reader-contrast.md`, builder `make-contrast.mjs`);
outside claims tested on the bank (`outside/claims.json` 82 claims / 26 URLs, `test-outside.mjs` ->
`outside/TESTED.md`: 24 held, 9 partly, 1 did not hold (absolute words do NOT mark wrong answers);
reader-type claims are tested by each skill's second reader); Part D blind test decides when a sheet is
ready (`prompts/partd-*.md`, `partd.mjs mix|score`; ready = judge at chance in 2 rounds + auto checks pass).

Skill moves were WRITTEN to the live bank at ~07:12 (602 questions). Old dump kept at
`$W/dump-pre-moves`; fresh dump at `$W/dump`. For new batches use an empty audit dir (tags are final).

Priority skills (depth over coverage): rw-main-idea, rw-completing-an-argument, rw-precise-word-choice,
rw-text-structure. State:

- rw-main-idea: sheet done; Part D r1 items mixed (`$W/partd/rw-main-idea/r1`), judge running.
- rw-completing-an-argument: sheet done; Part D r1 writer running.
- rw-precise-word-choice: all readings + contrasts done; sheet writer was lost in the pause; rerun.
- rw-text-structure: readings + contrasts done; sheet not started.
  Part D loop per round r: writer -> `node check-question.mjs written.jsonl` -> `node partd.mjs mix $W/dump <dir> <skill> --seed <s>`
  -> judge -> `node partd.mjs score <dir>` -> reviser edits the sheet (copy kept as `<dir>/sheet-used.md`).

### 08:20

Part D logs: `partd-log/<skill>-r<n>.json`. Rounds so far all 5/5 caught (see notes file in the shared
notes folder `pattern-study-NOTES.md`). Round 4 uses skeletons (`prompts/skeleton-builder.md`,
`make-skeleton-batch.mjs`, output `sheets/skeletons/<skill>.md`); writer takes SKELETONS.

### 09:00

REPORT.md written (also in the shared notes folder). Part D: 18 rounds + 1 control, no sheet ready.
Next if continuing: Central ideas r5 (reviser for r4 not run), Precise word reviser for r4, Completing
an argument reviser for r6-r8; or Text structure sheet (all readings and comparisons done).

### 2026-11-29 ~10:00 (continuing on the founder's "keep going")

Founder answers (via orchestrator): keep the bar (judge at chance two rounds running); when a skill gets
to 3/5 or fewer caught, build a mixed set of 20 for the FOUNDER to judge and tell the orchestrator.
Lean harder on item modeling (structure only; topic and every sentence new). Judge reasons feed the
next round after confirmation on real items; give the writer ALL confirmed tells of the skill as hard
counts (`prompts/partd-ledger.md` -> `sheets/tells/<skill>.md`) plus two real models per level
(`node partd.mjs models <dump> <round-dir> <skill> --levels 2,3,4,5,6 --per 2`, writes
`<round-dir>/models.jsonl`, adds them to used-real.txt). Writer prompt takes LEDGER and MODELS.
Limits: 20 questions per context, at most two subagents, one heavy slot (mkdir /tmp/claude-501/kp-heavy-1
before a heavy job, rmdir after), read-only DB.

Math now: thin skills first. Batches in `$W/batches-math` (built from the post-move dump with an empty
audit dir). Mapping: Probability m-probability (50 real), Circle theorems m-circles (19), Operations with
rational expressions m-rational-expressions (22), Evaluating statistical claims m-studies-and-experiments
(18), Systems word problems m-systems-in-context (31), Data representations m-reading-data-displays (42).
Per skill: reader-math on skill-<id>-1 (and -2), aggregate, check-and-sheet with check-<id>.jsonl.

### ~10:40 HOLD (orchestrator): let running agents finish (Precise r5 writer, Probability sheet), start

nothing new until the orchestrator messages again. Next after the hold: mix + judge Precise r5
(`node partd.mjs mix $W/dump $W/partd/rw-precise-word-choice/r5 rw-precise-word-choice --seed p5`),
then Math readers for m-reading-data-displays and m-systems-in-context, then Probability round 1.
Note: in batch files a question's table is under the key `table` (not figure_table_data). The Probability
sheet agent was told the wrong key, so 7 claims (c20, c21, c22, c36, c39, c41, c42) rest on reader counts
only; re-test them on the tables when the sheet is next revised. Tell future Math agents: key `table`.
Precise r5: written (autocheck 25/25 each) and mixed; judge not yet run (hold).

### Founder decision (in chat, ~11:00): SWITCH METHOD to siblings

Every trial question starts from ONE real question (its parent) and keeps its structure: reasoning
steps, clue placement, kinds of wrong answers; topic, numbers and every sentence new, never its wording.
Write ~5 siblings per parent, judge ranks them, keep the hardest to spot. Start with Math (m-probability),
then RW (Precise word round 6 as siblings). Sheets become checklists. No parallel copies of this
workflow (Mac session cap). Precise r5 (sheet + ledger + models) still gets judged as the last old-method round.

### ~11:30 resumed (cap raised to five sessions; still two subagents)

Precise r5 (old method + ledger + models): 4/5 caught (best old-method score). Sibling tools:
`prompts/sibling-writer.md` (parents -> PER siblings each, anatomy first), `prompts/sibling-selector.md`
(blind, solves, keeps the least spottable non-broken sibling per parent). Round dirs `$W/partd/<skill>/s<n>/`:
parents.jsonl (`partd.mjs models ... --per 1`, renamed), siblings.jsonl, select.json, written.jsonl, then mix/judge/score.
Probability s1: parents at levels 1-5 picked; sibling writer running. Precise: ledger for r5 running.

### ~13:10 Probability sibling round 1: 3/5 caught (chance 1.25, p 0.07), mean rank of written 4.2

First round at the founder's "close" line: founder judging page sent in chat
(`$W/founder/probability-set-1.html`, same 20 items as s1; key `$W/partd/m-probability/s1/key.json`).
Flaw found: two real items in the s1 mix were exact duplicates (other ids) of two parents (Q12, Q19), and
the judge's two most confident catches were those parents' siblings. `partd.mjs mix` now drops real
items with word overlap >= 0.5 to any parent. Precise sibling s1 writer running; Probability ledger +
recheck of the 7 table claims running.

### ~14:00

Precise sibling round 1: 3/5 caught (mean rank of written 5.4); founder page sent too
(`founder-page.mjs <round-dir> <out.html> "<title>"`, out in `$W/founder/`). Ledgers updated for both skills
(Sibling-specific sections). Probability's 7 table claims rechecked: 6 keep, 1 drop.
Probability is small and templated: `partd.mjs mix ... --reuse --sim 0.65` lets real items from earlier
mixes return (fresh judge each time) while parents of every sibling round and their near-copies stay out.
(A bug in the first --reuse run overwrote used-real.txt; rebuilt from the key files; fixed to append.)
Probability s2 judge running; Precise s2 writer running.

### ~14:40 Sibling scores so far (caught of 5; mean rank of written, chance 10.5)

Probability s1 3 (4.2), s2 4 (4.8). Precise s1 3 (5.4), s2 5 (3.0). Better than the old method (5/5, ~3)
but not at chance two rounds running. Selector now takes LEDGER and CHECK (checker FAIL = score >= 4).
Running: Probability s3 writer, Precise s2 ledger.

### ~15:40

Probability s3: 3/5 (chance-level; s2 was 4/5, so s4 must also be at chance for a pass). Precise s3: 4/5.
Checker gate added: table totals add up. Parent picker (`partd.mjs models`) now skips near-copies of
each other and of every earlier parent (`--sim`), and `--reuse` lets items from earlier mixes be parents.
Running: Probability s4 writer, Precise s3 ledger.

### ~16:30 Probability s4: 4/5 (mean rank 5.2). Sibling series: Probability 3,4,3,4; Precise 3,5,4.

Mix for small Math skills now uses `--reuse --sim 0.75` (exact parent duplicates are ~1.0). New
`sibling-parity.mjs <parents> <siblings>`: RW siblings must keep parent word count (10%), sentence count,
colon/semicolon and named source; 13/15 Precise s3 siblings were off. Writer prompt requires it.
Running: Probability s4 ledger, Precise s4 writer.
Precise s4 (with parity enforced): 5/5. Padding to match parent length added facts that "do no work".
Precise sibling series 3,5,4,5: stuck with this method. Paused after s4 pending the founder's own picks.

### ~17:30 STOPPED and reported: Probability s5 5/5. Series Probability 3,4,3,4,5; Precise 3,5,4,5.

Mix now excludes only THIS round's parents (+ near-copies). Waiting for the founder's picks on the two
judging pages and for direction. REPORT.md has an afternoon section.

### ~18:00 EDIT LADDER (orchestrator): measure where detection starts

Rung 1 = parent with numbers only changed (Math) / one noun pair (RW); rung 2 = + new setting/topic, same
frames; rung 3 = sibling (reuse the judged sibling rounds s1-s5 / s1-s4 as rung 3 data). Prompts
`prompts/ladder-rung.md`, `prompts/ladder-solver.md` (independent Math check: rung 1 and 2 all 10/10 ok).
`ladder.mjs split <rung-dir>` -> a/ and b/ rounds; all-real control = empty written.jsonl + `partd.mjs mix --k 0`.
Folders `$W/partd/<skill>-ladder/rung1|rung2|control`. Probability fillers must reuse real items across
rounds (41 usable items; parents are never reused); Precise ladder parents are all unused before.
Leak audit of Probability mixes: no notation, letter or choice-order difference written vs real.

### ~18:40 Founder judging in the real quiz engine

Founder asked to judge the sets as they appear in the quiz engine. Scratch harness `$W/quiz-view/`
(server.mjs modeled on tests/quiz-shell/fixture, real QuizShell, picker overlay), launch config
"blind-quiz" (port 4331, untracked .claude/launch.json). Sets: Probability = sibling round s3 (clean mix;
key `$W/partd/m-probability/s3/key.json`), Precise = sibling round s1 (key `.../rw-precise-word-choice/s1/key.json`).
Written RW passages are kept inside question_text like most real ones (a separate passage field was a giveaway).
Ladder so far (Probability): rung 1 a 2/5, b 1/5; rung 2 a 4/5, b 1/5; all-real control: judge picked 5 real at confidence up to 5.

### ~19:30 Ladder done; reported to the orchestrator. Table and reading in REPORT.md ("Evening: edit ladder").
