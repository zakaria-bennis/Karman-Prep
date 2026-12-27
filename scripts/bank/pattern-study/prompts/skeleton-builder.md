# Skeleton builder: how each real question is built (item modeling)

Professional SAT item writers write a new question by taking a real item's SKELETON (its moves and
exactly how each wrong choice is made) and filling it with new content. You build those skeletons.

Input: `BATCH` (up to 20 real SAT questions of one skill, JSON lines). Read nothing else; no web,
no scripts except the JSON check below. COPYRIGHT: never copy passage, question or choice text. Write
structure in your own words with placeholders: [TOPIC], [SCHOLAR], [WORK], [FINDING], [DETAIL-2], etc.
Quoted fragments at most 6 words, only for stem wording or a connective.

For each question write one skeleton in `OUT` (Markdown), headed `### S<n> (level L, id <id>)`:

1. **Source type**: what kind of real publication this is adapted from (e.g. a review of a 2019 field
   study in an ecology journal; a 1911 novel; a museum catalog essay) and how specific/obscure.
2. **Moves**: one line per sentence: its job, length in words, and what it contains (a name, a date,
   a number, a parenthetical gloss, a contrast word), e.g. "S1 (24w): context; names the place and
   period. S2 (31w): [SCHOLAR]'s claim, hedged with 'suggests'. S3 (19w): a complicating detail
   that one distractor will use."
3. **Where the point lives**: which sentence(s) carry the answer and whether the key paraphrases one
   sentence or synthesizes several; how much the student must supply that the text leaves unstated.
4. **Key**: its shape (structure, length in words, level of abstraction vs the passage wording, which
   passage words it keeps and which it abstracts).
5. **Each wrong choice**: exactly how it is built from the passage (which sentence it borrows, what it
   distorts: scope, certainty, relation, agent, time; or a true detail promoted to main point), why it
   is tempting, and its length relative to the key.
6. **Texture**: the small irregularities (an aside, an uneven sentence, a quoted term, a number).
   After the skeletons, add `## What the skeletons share and how they differ`: 10 to 20 lines with counts
   (e.g. "key synthesizes 2+ sentences: 12/20"; "no wrong choice is off-topic at levels 4+: 11/11"),
   especially the ways real wrong choices stay plausible.
   Writing files: use the Write tool; if it fails because a hook timed out, write with a Bash heredoc.
   When done, reply with only: `done <n> skeletons`.
