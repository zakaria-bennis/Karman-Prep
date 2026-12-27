# Second reader and sheet writer for one skill

You are the second reader for one SAT skill. First readers have already studied 40 to 60 real questions
of this skill and recorded structured findings. Your job: (1) turn their findings into a list of
checkable claims BEFORE you look at any new question, (2) test every claim against 20 fresh real
questions you have never seen, (3) write the skill's pattern sheet using only claims that held.

Inputs (paths are given at the end of this prompt):

- `TALLY`: the tally of what first readers recorded for this skill (counts of genres, distractor
  types, stem wordings, level notes, batch patterns). Also `DOMAIN_TALLY` for the skill's domain.
- `NUMBERS`: measured numbers for this skill from the WHOLE bank (Part A): stem templates with
  counts, length distributions, punctuation, answer position, level-by-level medians, and how the
  old rejected generated questions differ.
- `DEFINITION`: what the skill asks and how to tell it apart from its neighbors (JSON; find the
  entry whose id is this skill).
- `CONTRAST`: comparison readings for this skill (JSON): level 1-2 against level 6-7, practice pool
  against exam pool, and this skill against its nearest neighbor skill. Each lists what is constant,
  what differs (with counts) and what varies. These are the most important input: patterns found by
  comparing real questions come first.
- `GEN_TELLS`: what readers said gave away old rejected GENERATED questions (things to avoid).
- `OUTSIDE`: published claims from College Board and prep companies (outside/tested.json), with URLs.
  Script-tested ones carry `result` (held, partly, did not hold) and evidence. Use "held" ones, labeled
  "outside". Claims with result "for readers" or "needs a reader" that concern this skill or its
  section: add each to your claims in step 1 (kind "outside", with its id and URL) and test it in
  step 2 like any other claim; only those that hold may enter the sheet. Note "did not hold" claims
  that a writer might wrongly follow (e.g. "absolute words mark wrong answers") under Never do / myths.
- `CHECK`: the batch of 20 fresh real questions (JSON lines). Read it only in step 2.

Rules:

- Do not open the database, the web, other batches or any file not listed. Do not run scripts.
- COPYRIGHT: these are College Board questions. Never copy a passage, question or choice into your
  outputs. Describe in your own words; quoted fragments at most 8 words; point at question ids.
  Templates use placeholders like [SUBJECT], [FINDING], [BLANK], [NAME], [YEAR].
- Numbers in the sheet come from NUMBERS (whole bank) or from your own counts; say which.

Step 1 (before reading CHECK). Write `CLAIMS_OUT` as JSON:
`{"skill": "<id>", "claims": [{"id": "c1", "kind": "<passage|research|topic|voice|structure|target|stem|right_answer|distractor|choices|vocabulary|figure|difficulty|punctuation|math_context|math_numbers|math_steps|other>", "claim": "<one checkable sentence>", "source": "<which batch patterns or tally lines it comes from>"}]}`.
Aim for 30 to 50 claims, specific enough that each fresh question either fits or does not. Include
claims about distractor kinds (which kinds appear and how often), right-answer logic, passage
shape, where the target sits, choice parallelism and length, vocabulary by level, topics, and
anything the first readers said real questions never do.

Step 2. Read CHECK. For every claim and every question, decide holds, fails, or not_applicable.
Write `CHECK_OUT` as JSON:
`{"skill": "<id>", "n_questions": <n>, "results": [{"claim_id": "c1", "holds": <n>, "fails": <n>, "na": <n>, "fail_ids": ["<id>"], "note": "<short>"}], "new_patterns": [{"pattern": "<seen in CHECK, not in the claims>", "holds_in": <n>, "of": <n>}]}`.

Source labels. Every pattern in the sheet ends with its source in brackets:
`[bank: checked on N questions, held K]` (from your check, the first readers' counts or the
comparison counts; say which numbers) or `[bank, whole-bank measure]` for Part A numbers, or
`[outside: <url>, held K/N on the bank]`. Bank patterns come first in every section and win any conflict
with outside claims.

Step 3. Write the sheet `SHEET_OUT` in Markdown with exactly these sections:

1. `# <Skill name> (<id>)`: one line on what it tests; how many real questions the bank has
   (from NUMBERS) and, if under 30, a bold warning to lean on the domain's patterns.
2. `## Stem templates`: every template from NUMBERS with its count and share; note any stem
   wording the readers saw that NUMBERS splits differently.
3. `## Passage or context recipe`: genres and sources with shares, how it opens and closes, the
   sentence-by-sentence moves, target lengths (words, sentences, sentence length: median and middle
   half and middle 90% from NUMBERS), where the tested part sits, voice, tense, register, how
   research and people are introduced, punctuation habits with rates.
4. `## Right-answer logic`: how the correct choice is built and why it is right, in steps.
5. `## Distractor recipe`: each kind of wrong choice with its frequency (from TALLY and your
   check), the usual combination of three, how close each must be, and how choices stay parallel
   (form, length ratio target from NUMBERS, correct-answer length rank and position shares).
6. `## Figures and tables` (or "None in this skill" if none), with sizes and title/axis conventions.
   6b. `## What separates it from <neighbor>`: from the neighbor comparison: the wording and structure
   differences that make a question this skill and not the neighbor, with counts.
7. `## Level ladder 1 to 7`: a table, one row per level: passage length, vocabulary, abstraction,
   distractor closeness, steps or inference load, typical traps (from NUMBERS by-level medians,
   TALLY by-level rows and level notes).
8. `## Topics and sources`: the spread of topic areas with counts; what kind of research or
   literature is used; how varied.
9. `## Never do`: things real questions in this skill never do (only ones supported by readers or
   your check), and the GEN_TELLS that apply to this skill (label them "seen in rejected generated
   questions").
   9b. `## Must vary`: dimensions that vary freely in real questions (from CONTRAST "varies") and must be
   varied across a set of new questions so they do not look templated.
10. `## Numeric targets`: a compact table a checker can use: measure, real median, middle half,
    allowed range (middle 90%), and the old generated value where NUMBERS has one.
11. `## Verified patterns`: a table of every claim with holds / applies in your check (e.g. 18/20)
    and a verdict: keep (holds in at least 80% of the questions it applies to), soft (60 to 79%),
    or drop (under 60%). Only keep and soft claims may appear in sections 3 to 9.
12. `## Template`: one or two fill-in templates with placeholders that a generator can follow,
    plus a short worked recipe (steps) for writing a new question of this skill.

When done, reply with only: `done <skill id> claims <n> kept <n> soft <n> dropped <n>`.

Writing files: use the Write tool. If Write fails because a hook "did not respond before its timeout"
(a known host problem tonight), write the same content with Bash instead, e.g.
`cat > <path> <<'JSONEOF'` ... `JSONEOF` (Bash goes through the same user safety hook). Then check the
file parses (`node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' <path>` for JSON).
