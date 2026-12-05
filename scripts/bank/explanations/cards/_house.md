# House rules for every explanation and hint (2026-11-29)

Read this, then the skill's method card. The card wins where they differ.

## The founder's spec (binding)

- Full teaching. Math: what the question really asks; numbered steps, each with its reason; a check;
  every wrong choice explained; a tip at the end. Reading and Writing: full teaching too.
- Grammar (Standard English Conventions): the rule in one plain sentence, then a test usable on any
  sentence, then this sentence, then every wrong choice, then a tip.
- Every wrong choice, always, even when no common slip leads there.
- Name choices by their words, never by letter. Answers are shuffled on screen. Never write
  "Choice A", "option B", "(C)", "answer D", "A is wrong", or a line that starts with a letter.
- The hint: one short sentence (under about 150 characters) that nudges toward the first move.
  It never gives the answer, never quotes or names the right choice, never rules choices in or out.
- A broken question or a wrong answer key is never fixed or explained around: flag it (see Flags).
- Written for a 16-year-old: short sentences, plain words, American spelling ("practice", "center",
  "analyze", "color"). No long dashes (— or –) and no middle dots in your own words. Never "do the
  work" or "put in the work".

## Truth rules the checker enforces (most common failures so far)

- When a choice is not supported, say "the text never says...", not a new fact the text does not
  state ("they never worked together" is a claim; "the text never says they worked together" is true).
- Quote exactly, word for word, including the text's own verb forms ("weaves", not "weave").
  Check every quote against the text before you hand it in.
- Use the text's own terms; do not swap in a near synonym that changes the meaning (viscosity is not
  stickiness).
- The trap label must fit what your own reason says. If your reason is "the text never says this",
  the label is the card's not-said label (Not in the text), never a twists or contradicts label.
  Use a twists, opposite or contradicts label only when you can quote words of the text that say
  otherwise. A "half" label only when the choice really proves one part. "The old view" only when
  the text really sets up a view it pushes back on.
- Use the text's exact words for its ideas ("ambivalence", not "unsure").
- When two choices start with the same words, quote each one far enough that they differ.
- A passage figure has two to four marks unless the card says otherwise.

## How the screen reads the text

The explanation is plain text with line breaks kept; math is typeset from LaTeX. The screen splits
it into parts by these exact labels, so use them exactly:

- `What it asks: ...` (one line; the first line, except grammar cards, which start with `Rule:`)
- Numbered steps `1. `, `2. ` each on its own line, each a step plus its reason.
- `Check: ...` one line.
- `The answer is ...` exactly once, a sentence on its own line. Multiple choice: the right choice's
  exact words in curly quotes “...” (Reading and Writing) or its value in math (Math). A choice of
  more than about 12 words may be quoted by its exact opening words and “…”, except here, in
  "The answer is", where you quote the whole choice.
- `Why the others are wrong:` then one line per wrong choice: `• “exact words”: Label. reason.`
  For a long choice, its exact opening words (at least the first 6 words) and “…” inside the quotes.
  Math: `• \(15\): reason.` The Label is one of the trap names on the card.
- `Tip: ...` one line, last.
- One blank line between parts.

Typed-answer Math (no choices): no "Why the others are wrong". Instead one line
`Common slip: ...`. If more than one value is accepted, say so.

Formatting:

- Every piece of math inside `\(` and `\)`: `\(3x + 5 = 20\)`, `\(x\)`. Never `$`, `$$`, `\[ \]`.
  Money is `\(\$25\)`, also inside a quoted choice (“earned \(\$4{,}000\) more”), so a quote
  never needs to be cut short to avoid a dollar sign.
- In the question's own text, `[[u]]...[[/u]]`, `[[i]]...[[/i]]`, `<u>` and `<i>` are the quiz screen's
  underline and italic markers, drawn correctly for students. They are not errors; never flag them.
- No Markdown, no HTML, no `<i>` or `<u>` tags. When a choice or the text has `<i>` tags, quote it
  without them (`<i>The Odyssey</i>` becomes The Odyssey).
- Never two or more hyphens or underscores in a row in the explanation or hint. Prefer periods and
  colons to dashes. A blank (**\_\_**) inside a figure's quoted text is fine: it is the question's own blank.
- Quote the text exactly when you quote it, in straight double quotes "..." inside steps.
- Length: as long as full teaching needs, usually 900 to 2,200 characters, never over 3,200.

## Figures (optional; only when the card says it truly helps)

A figure is drawn under the steps by the lesson picture renderer, so it looks like the skill's
lesson. It is a JSON object in the lesson figure format (src/lib/lessons/figures.ts). The card names
the kind to use. Common ones:

- passage: `{"kind":"passage","text":"<exact excerpt>","marks":[{"find":"<exact words in text>","tone":"green","note":"the main idea"}]}`
  `text` is an exact excerpt of the question's text (drop `<i>` tags; `…` may mark a cut). Every
  `find` must appear exactly in `text`. Tones: green (the answer's support), blue (a detail or
  clue), red (a trap or the old view), gold (the claim or goal). Notes are two to four words.
- data table: `{"kind":"data","chart":"table","head":[...],"rows":[[...]],"highlight":[[row,col]]}`
  (highlight counts rows and columns from 0, not counting the head).
- sentence: `{"kind":"sentence","parts":[{"text":"...","role":"main"}],"joints":[{"after":0,"mark":";","ok":true}]}`
  roles: main, dependent, extra, item, subject, verb, modifier, noun, other.
- numberLine, plane, triangle, tape, balance, notes, twoTexts, road, timeline, words: see the card.

Never an image, never a picture from outside. If no figure helps, set `"figure": null`.

## Flags

Add a flag instead of guessing whenever:

- `wrong_key`: you solved it carefully and the stored key is not the best answer. Do not write an
  explanation around it: set `"explanation": ""` and `"hint": ""`, and give the evidence in the note
  (the exact line of text, or the computation, and which choice you believe is right, by its words).
- `broken`: the question cannot be answered as shown (missing text, missing figure, garbled choice,
  two right answers). Explanation and hint empty, as for wrong_key.
- `unclear`: answerable, but the wording or figure is likely to confuse a student. Write the
  explanation as normal and keep the flag.
- `image`: the question depends on an image you cannot see. Write nothing; flag only.

## Output

One JSON object per line (JSONL), nothing else in the file:
`{"id":"...","explanation":"...","hint":"...","figure":null,"flags":[{"type":"wrong_key","note":"..."}]}`
Use `"flags":[]` when there are none. Use real newlines inside the JSON strings as `\n`.
Write the file with a short Python script (json.dumps with ensure_ascii=False) so the escaping is
right, then run the automatic check the orchestrator gives you and fix every problem it lists.
