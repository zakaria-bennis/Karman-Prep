/*
 * The parts of the question itself that an explanation draws again: the sentence with the answer in
 * its blank, the two ideas a transition joins, the goal a set of notes serves. All of it comes from
 * the question and its right answer, so it is there for every question, whatever its explanation
 * says; what cannot be read for certain is null and is not drawn. Pure.
 */
import { layoutStem, unwrapProse } from "@/lib/quiz/stem-layout";
import { blankSegments } from "@/components/learn/dash-blank-display";
import type { StudentQuizQuestion } from "@/types/quiz";
import { sentences } from "./math-spans";
import { findQuote } from "./quotes";
import type { FilledSentence, Ideas } from "./view";

type Texts = Pick<
  StudentQuizQuestion,
  "question_text" | "passage" | "passage_a" | "passage_b" | "passage_intro"
>;

/** The passage as prose, wherever the bank keeps it: its own field, or before the question. */
export function passageProse(q: Texts): string[] {
  if (q.passage) return layoutStem(q.passage, { prompt: false }).flatMap(proseOf);
  return layoutStem(q.question_text)
    .filter((b) => b.kind !== "prompt")
    .flatMap(proseOf);
}
const proseOf = (b: ReturnType<typeof layoutStem>[number]): string[] =>
  b.kind === "prose" ? [b.text] : [];

/** Everything a student reads before the question: what an explanation can quote. A notes list's
 *  opening line ("While researching a topic ...") is the test's, not the notes'. */
export function passageTexts(q: Texts): string[] {
  const own = [q.passage, q.passage_a, q.passage_b, q.passage_intro].filter(
    (t): t is string => typeof t === "string" && t.trim() !== ""
  );
  const blocks = layoutStem(q.question_text).filter((b) => b.kind !== "prompt");
  const notes = blocks.some((b) => b.kind === "notes");
  return [
    ...own,
    ...blocks.flatMap((b) =>
      b.kind === "notes" ? b.items : "text" in b && !(notes && b.kind === "prose") ? [b.text] : []
    ),
  ];
}

/** The question's own sentence or two ("Which choice ..."). */
export function askOf(q: Texts): string {
  const blocks = layoutStem(q.question_text);
  const prompt = blocks.find((b) => b.kind === "prompt");
  return prompt && "text" in prompt ? prompt.text : unwrapProse(q.question_text);
}

const strip = (s: string) => s.replace(/<\/?[ui]>|\[\[\/?[ui]\]\]/g, "");

/** The paragraph with the question's blank: what comes before it and after it. */
function aroundBlank(q: Texts): { before: string; after: string } | null {
  for (const p of passageProse(q)) {
    const parts = blankSegments(p, true);
    const blanks = parts.filter((s) => s.isBlank);
    if (blanks.length !== 1) continue;
    const i = parts.findIndex((s) => s.isBlank);
    const text = (list: typeof parts) => strip(list.map((s) => s.value).join(""));
    return { before: text(parts.slice(0, i)), after: text(parts.slice(i + 1)) };
  }
  return null;
}

/** Everything after the last sentence that ended, and the first sentence to end. */
const openSentence = (before: string) => {
  const all = sentences(before);
  const last = all[all.length - 1] ?? "";
  return /[.!?…]["”’')\]]*\s*$/.test(last) && /\s$/.test(before) ? "" : last;
};

/** "As used in the text, what does the word “plain” most nearly mean?": the sentence the word is in,
 *  and what it means there. */
export function wordInSentence(q: Texts, answer: string): FilledSentence | null {
  const m = /(?:word|phrase)\s+[“"]([^”"]+)[”"]/i.exec(askOf(q));
  if (!m) return null;
  const word = m[1].replace(/[,.]$/, "");
  for (const p of passageProse(q))
    for (const sentence of sentences(strip(p))) {
      const at = findQuote(sentence, word)?.[0];
      if (at)
        return {
          before: sentence.slice(0, at.start).trimStart(),
          fill: sentence.slice(at.start, at.end),
          after: sentence.slice(at.end).trimEnd(),
          means: strip(answer.trim()),
        };
    }
  return null;
}

/** The sentence the blank sits in, with the right words in place. */
export function filledSentence(q: Texts, answer: string): FilledSentence | null {
  const at = aroundBlank(q);
  if (!at || !answer.trim()) return null;
  return {
    before: openSentence(at.before).trimStart(),
    fill: strip(answer.trim()),
    after: (sentences(at.after)[0] ?? "").trimEnd(),
    means: null,
  };
}

const LINKS: [string, string[]][] = [
  [
    "Contrast",
    "however|nevertheless|nonetheless|still|by contrast|in contrast|on the other hand|on the contrary|conversely|instead|regardless|that said|even so|despite this|despite that|alternatively|rather|though|yet|but|having said that|in spite of this|all the same|by comparison".split(
      "|"
    ),
  ],
  [
    "Cause and effect",
    "therefore|thus|consequently|as a result|hence|accordingly|for this reason|for that reason|because of this|as such|so|in turn|in response|to that end|to this end|as a consequence".split(
      "|"
    ),
  ],
  [
    "Adding on",
    "moreover|furthermore|in addition|additionally|also|besides|what's more|further|and|likewise|similarly|in the same way|by the same token|too|as well".split(
      "|"
    ),
  ],
  ["An example", "for example|for instance|as an example|to illustrate".split("|")],
  ["More exactly", "specifically|in particular|more specifically|namely".split("|")],
  ["The same idea, stronger", "in fact|indeed|as a matter of fact|in effect".split("|")],
  ["The same idea again", "in other words|that is|put another way|put differently".split("|")],
  [
    "Summing up",
    "in conclusion|in sum|in short|overall|to sum up|in summary|all in all".split("|"),
  ],
  ["At the same time", "meanwhile|simultaneously|at the same time|in the meantime".split("|")],
  [
    "What came next",
    "then|next|finally|afterward|afterwards|later|subsequently|eventually|ultimately|soon|thereafter|after that|in the end|lastly|second|secondly|third".split(
      "|"
    ),
  ],
  [
    "What came before",
    "previously|earlier|before then|before that|initially|at first|originally|first".split("|"),
  ],
  ["Today", "currently|today|now|nowadays|at present".split("|")],
];

/** How a transition joins two ideas, in a couple of words; null for one not in the list. */
export function linkMeaning(transition: string): string | null {
  const t = transition
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/^[^a-z]+|[^a-z]+$/g, "");
  return LINKS.find(([, words]) => words.includes(t))?.[0] ?? null;
}

/** The idea before the blank, the transition, and the idea it leads into. */
export function transitionIdeas(q: Texts, answer: string): Ideas | null {
  const at = aroundBlank(q);
  if (!at) return null;
  const open = openSentence(at.before);
  const done = at.before.slice(0, at.before.length - open.length).trimEnd();
  const first = sentences(done).pop()?.trim();
  const rest = (sentences(at.after)[0] ?? "").trim();
  if (!first || !rest) return null;
  // "The team, ______, found": the words round the blank read on without it
  const second = `${open.trim().replace(/[,;]$/, "")} ${rest.replace(/^[,;]\s*/, "")}`.trim();
  const word = answer.trim().replace(/^[,;\s]+|[,;:.\s]+$/g, "");
  return {
    first: { label: null, text: first },
    link: { word, means: linkMeaning(word) },
    second: { label: null, text: second.charAt(0).toUpperCase() + second.slice(1) },
  };
}

/** What the student in a notes question wants to do ("emphasize a difference between the two"). */
export function goalOf(q: Texts): string | null {
  const m = /student wants to\s+([\s\S]+?)[.?](?:\s|$)/i.exec(unwrapProse(q.question_text));
  return m ? m[1].trim() : null;
}

const SMALL =
  /^(?:the|and|that|with|from|this|were|was|have|has|had|for|its|their|which|they|also|into|than|then|when|who|are|not|but|one|two|can|been|other)$/;
const keywords = (s: string) =>
  new Set(
    (
      strip(s)
        .toLowerCase()
        .match(/[\p{L}\p{N}]{3,}/gu) ?? []
    )
      .filter((w) => !SMALL.test(w))
      .map((w) => w.replace(/(?:ing|ed|es|s)$/, ""))
  );

/** The notes the right answer is made of: those most of whose words it uses. None when it cannot
 *  be told (every note, or no note, fits). */
export function notesUsed(q: Texts, answer: string): string[] {
  const notes = layoutStem(q.question_text).flatMap((b) => (b.kind === "notes" ? b.items : []));
  const said = keywords(answer);
  const used = notes.filter((n) => {
    const words = [...keywords(n)];
    const shared = words.filter((w) => said.has(w)).length;
    return shared >= 3 && shared / words.length >= 0.55;
  });
  return used.length && used.length < notes.length ? used : [];
}
