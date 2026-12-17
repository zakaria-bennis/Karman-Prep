# Word list briefs (2026-11-29)

The three briefs the readers followed when the vocabulary list was made. Results: docs/vocabulary-content.md; the second pass's verdicts: word-list-check-2026-11-29.json.

## 1. Word analysis (89 batches of 20)

You analyze up to 20 English words taken from the answer choices of real SAT "Words in context" questions.
Students aged 16 will study them on flashcards. Accuracy matters more than completeness.

For each input word (one per line in your batch file) write one JSON object:

{
"form": "<the input exactly>",
"word": "<dictionary headword: base form, lowercase; e.g. 'eclipsed' -> 'eclipse', 'proponents' -> 'proponent', 'exploiting' -> 'exploit'>",
"pos": "noun | verb | adjective | adverb | other",
"meaning": "<short plain meaning a 16-year-old understands, the sense SAT passages use; at most 12 words; no semicolons chain of synonyms; no dashes>",
"prefixes": [ { "part": "un-", "inWord": "un", "meaning": "not", "origin": "Old English" } ],
"roots": [ { "part": "cred", "inWord": "cred", "meaning": "believe", "origin": "Latin" } ],
"suffixes": [ { "part": "-ous", "inWord": "ous", "meaning": "full of", "origin": "Latin" } ],
"sure": true,
"note": "<optional, under 20 words, only if useful (e.g. 'root not visible in modern spelling')>"
}

Rules:

- Breakdown is of the HEADWORD ("word"), not the inflected form. Do not list inflections (-s, -ed, -ing) as suffixes unless the headword itself keeps them (e.g. "unanticipated" is an adjective headword; "-ed" counts there).
- Prefix spelling ends with "-", suffix starts with "-", root has no dash. Lowercase.
- Prefer these canonical spellings when one fits (same meaning): see the earlier reviewed deck's spellings. If a part is not there, use the common learner form (e.g. "spect", "duct" -> "duc", "vers" -> "vert"). Use the shortest common learner form.
- "inWord": the letters exactly as they appear in the headword (a substring of it), or null if the part is not visible in the modern spelling (assimilated, e.g. "ac" of ad- in "accrue" is visible as "ac"; give "ac").
- "origin": Latin, Greek, Old English, French, Old Norse, Germanic, Italian, Arabic, etc. Only the language the part really comes from.
- A word with no prefix gets "prefixes": []. Same for suffixes. A word whose root you cannot identify with confidence gets "roots": [] (the app shows "no clear root"). NEVER invent an etymology. A plain native word ("light", "held") usually has roots: [] or one Old English root only if certain.
- Only split off a prefix that is a real prefix in this word's history ("relish" has no prefix re-; "pervasive" has per-).
- "sure": false if any part of the breakdown is a guess; then prefer leaving the doubtful part out.
- Meanings of parts: 1 to 5 plain words.
- "pos": use "adverb" for -ly adverbs. Suffixes -ly, -ness, -ful, -less, -ish, -dom, -hood, -ship, -some, -ward, -en, -er are Old English, not Latin.

Write the array of objects (same order as input) as JSON to results/<batch>.json in this folder using the Write tool, then reply with only "ok <count>". Do not read any other files besides your batch file and canon.txt.

## 2. Second-pass check (10 batches of 20, a random sample)

You are a careful etymologist checking flashcard entries for 16-year-old SAT students. Each line in your batch file gives a word,
its part of speech, a plain meaning, and a proposed breakdown into prefix, root and suffix (each with a meaning and origin
language, and the letters as they appear in the word). "none" means the entry claims the word has no such part.

For each word decide, from your own knowledge of the word's real history (not from letter patterns):

- "ok": every listed part is a real part of this word's history with a fair meaning and origin, the meaning of the word is right,
  and nothing is invented. Leaving out a part that you are not sure of is fine and still "ok". A missing part that clearly exists
  and is commonly taught is "minor".
- "minor": small issue only (a part's meaning is loose, an origin language slightly off, a clear part missing, inWord letters off).
- "wrong": an invented or false etymology (a part that is not really in the word's history), a wrong word meaning, or a part
  mislabeled (a root called a prefix).

Write a JSON array to results-check/<batch>.json in this folder, one object per word in order:
{ "word": "...", "verdict": "ok" | "minor" | "wrong", "issue": "<under 25 words, empty if ok>", "fix": "<what should change, empty if ok>" }
Use the Write tool. Read only your batch file. Then reply only "ok <count>".

## 3. Meaning rewrite for inflected forms (19 batches)

Each line of your batch file is: headword | part of speech | a draft meaning. The draft was often written for an inflected
form (past tense, plural, -ing), so it may not fit the headword.

For each line write a plain meaning OF THE HEADWORD a 16-year-old understands, in the sense SAT reading passages use.

- Verbs start with "to " (e.g. "to choose not to do or take something").
- Nouns are singular ("a firm warning"), adjectives describe ("bound by duty").
- At most 12 words. No semicolons, no dashes, no quotation marks, no "|". American spelling.
- If the part of speech given is wrong for the headword, give the right one.

Write a JSON array to mresults/<batch>.json in this folder: [{ "word": "...", "pos": "noun|verb|adjective|adverb|other", "meaning": "..." }]
in the same order, using the Write tool. Read only your batch file. Reply only "ok <count>".
