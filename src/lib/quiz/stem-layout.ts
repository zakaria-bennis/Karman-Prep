// How a reading question's words are laid out on the quiz screen (founder, 2026-11-26: "the layout
// of the passages, question and little excerpt" should be cleaner). The bank's text came from PDFs and
// test sites, so it carries their line breaks: a sentence broken across lines ("Rev. Amos\nBarton"),
// notes as "•" or "- " lines, and sometimes the question asked before the passage. This turns one
// stored string into blocks the screen can set like the real test: paragraphs that flow, a notes
// list, verse kept line by line, "Text 1" and "Text 2" labels, and the question last.
// Display only: the stored text is never changed.

import { equationLineLatex } from "@/components/learn/equation-lines";

export type StemBlock =
  | { kind: "prose"; text: string }
  | { kind: "verse"; text: string }
  | { kind: "notes"; items: string[] }
  | { kind: "label"; text: string }
  | { kind: "prompt"; text: string };

const BULLET = /^\s*(?:[•●▪◦·]|[-–*](?=\s))\s*/;
const LABEL = /^Text\s*[12]$/i;
// The question itself: it asks something, or tells the student what to choose.
const PROMPT =
  /\?\s*$|^(?:Which choice|Which quotation|Which finding|Which statement|What is|What does|What choice|Based on the text|According to the text|(?:The|A) student wants)/i;

// A question's first words.
const OPENER = /^(?:Which|What|Based on|According to|As used in|(?:The|A) student wants)\b/;
// Where a question run onto the passage's own line starts: a question opener, then text to the
// end that holds no other sentence and ends with "?".
const TRAILING_ASK =
  /(?:^|\s)((?:Which (?:choice|quotation|finding|statement)|What (?:is|does|choice)|Based on the text|According to the text|As used in the text|(?:The|A) student wants)[^?]*\?)\s*$/;

/** One paragraph's lines joined into flowing prose: a break the PDF put mid-sentence becomes a space. */
export function unwrapProse(text: string): string {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  // A dash split across the break ("distinction --" / "- why") closes up, so it reads as one dash.
  return lines
    .reduce(
      (out, line) =>
        out && (/[-–—]$/.test(out) || /^[-–—]/.test(line))
          ? `${out}${line}`
          : out
            ? `${out} ${line}`
            : line,
      ""
    )
    .replace(/[ \t]{2,}/g, " ");
}

/** Lines meant to stay lines: a poem or song, set as the source set it. */
function isVerse(lines: string[], wholeText: string): boolean {
  if (lines.length < 2) return false;
  const saysVerse = /\b(poem|poetry|verse|song|lyrics|sonnet|ode|ballad|stanza)\b/i.test(wholeText);
  // Hard-wrapped prose fills its lines; verse lines are short or start with a capital.
  const short = lines.filter((l) => l.trim().length < 60).length;
  const capital = lines.filter((l) =>
    /^(?:<\/?[ui]>|\[\[\/?[ui]\]\])*[“"'(]?[A-Z]/.test(l.trim())
  ).length;
  // a play may be in verse: every line begins with a capital and none fills the width
  if (!saysVerse)
    return (
      /\b(play|tragedy|comedy|Shakespeare)\b/.test(wholeText) &&
      lines.length > 2 &&
      capital === lines.length &&
      short === lines.length
    );
  return short / lines.length >= 0.5 || capital / lines.length >= 0.75;
}

function blocksOfParagraph(para: string, wholeText: string): StemBlock[] {
  const lines = para.split("\n").filter((l) => l.trim());
  if (!lines.length) return [];
  const out: StemBlock[] = [];
  // A "Text 1" label on its own line, then that text.
  if (LABEL.test(lines[0].trim())) {
    out.push({ kind: "label", text: lines[0].trim().replace(/^Text\s*/i, "Text ") });
    lines.shift();
    if (!lines.length) return out;
  }
  // The question and its passage stored in one paragraph (2026-12-09): the question is set apart
  // first, so neither a poem's lines nor a notes list can swallow it.
  const whole = lines.map((l) => l.trim()).join("\n");
  if (OPENER.test(whole)) {
    // asked first, the passage after it ("Which choice ...? The passage ...")
    const end = whole.search(/\?\s/);
    if (end > 0 && !/\b(?:Which|What)\b/.test(whole.slice(end + 1)))
      return [
        ...out,
        { kind: "prose", text: unwrapProse(whole.slice(0, end + 1)) },
        ...blocksOfParagraph(whole.slice(end + 1).trim(), wholeText),
      ];
  } else {
    // asked last, on the passage's own last line or a line of its own
    const ask = TRAILING_ASK.exec(lines[lines.length - 1]);
    if (ask) {
      const rest = [...lines.slice(0, -1), lines[lines.length - 1].slice(0, ask.index)].filter(
        (l) => l.trim()
      );
      if (rest.length)
        return [
          ...out,
          ...blocksOfParagraph(rest.join("\n"), wholeText),
          { kind: "prose", text: ask[1].trim() },
        ];
    }
  }
  // The intro line ("The following text is from ...") run straight into a poem's lines: apart.
  if (
    lines.length > 2 &&
    /^(?:The following text|This text is|Text\s*[12] is)/i.test(lines[0].trim()) &&
    /[.:”"’]$/.test(lines[0].trim()) &&
    isVerse(lines.slice(1), wholeText)
  ) {
    out.push({ kind: "prose", text: lines[0].trim() });
    out.push({
      kind: "verse",
      text: lines
        .slice(1)
        .map((l) => l.trimEnd())
        .join("\n"),
    });
    return out;
  }
  const firstBullet = lines.findIndex((l) => BULLET.test(l));
  if (firstBullet >= 0 && lines.slice(firstBullet).filter((l) => BULLET.test(l)).length >= 2) {
    // Notes: a lead line or two ("...taken the following notes:"), the items, then anything after
    // the last item (a question run on without a blank line).
    if (firstBullet > 0)
      out.push(...blocksOfParagraph(lines.slice(0, firstBullet).join("\n"), wholeText));
    const items: string[] = [];
    let i = firstBullet;
    for (; i < lines.length; i++) {
      if (BULLET.test(lines[i])) items.push(lines[i].replace(BULLET, "").trim());
      else if (/^[a-z(]/.test(lines[i].trim()) && items.length)
        items[items.length - 1] += ` ${lines[i].trim()}`; // an item wrapped onto a second line
      else break;
    }
    out.push({ kind: "notes", items });
    if (i < lines.length) out.push(...blocksOfParagraph(lines.slice(i).join("\n"), wholeText));
    return out;
  }
  if (isVerse(lines, wholeText)) {
    out.push({ kind: "verse", text: lines.map((l) => l.trimEnd()).join("\n") });
    return out;
  }
  // A question run onto the passage's last line without a blank line: give it its own block. The
  // line before it may end a sentence or a blank ("... it therefore seems unlikely that ______"),
  // which is how a completion passage ends (founder, 2026-12-09: the passage left, the question right).
  const last = lines[lines.length - 1].trim();
  if (
    lines.length > 1 &&
    PROMPT.test(last) &&
    /(?:[.!?:”"’)]|_{2,})$/.test(lines[lines.length - 2].trim())
  ) {
    out.push({ kind: "prose", text: unwrapProse(lines.slice(0, -1).join("\n")) });
    out.push({ kind: "prose", text: last });
    return out;
  }
  out.push({ kind: "prose", text: unwrapProse(lines.join("\n")) });
  return out;
}

/** The lines of a poem one by one; underlined or slanted words that run on are closed and opened again. */
export function verseLines(text: string): string[] {
  const open: string[] = [];
  return text.split("\n").map((line) => {
    const before = open.join("");
    for (const [tag, slash] of line.matchAll(/<(\/?)[uib]>|\[\[(?:\/?)[uib]\]\]/g))
      if (slash || tag.startsWith("[[/")) open.pop();
      else open.push(tag);
    const after = [...open].reverse().map((t) => t.replace(/^(<|\[\[)/, "$1/"));
    return before + line + after.join("");
  });
}

/** A line naming the underlined words instead of underlining them: Underlined portion: “...”,
 *  Underlined claim: ..., or "The word placed is underlined in the excerpt." */
const UNDERLINED_LINE =
  /\n+[ \t]*(?:Underlined (?:portion|claim|sentence|text|word|phrase):[ \t]*(?:“([^”\n]+)”|([^“\n]+?))|The (?:word|phrase) [“"]?([^”"\n]+?)[”"]? is underlined in the (?:excerpt|text|passage)\.)[ \t]*(?=\n|$)/;

/**
 * The underlined words underlined in the passage, where a source named them on a line of their
 * own ("Underlined portion: “...”") instead (founder, 2026-12-20: three questions printed the
 * line). Only when the words appear exactly once above it; otherwise the text stays as stored.
 */
export function underlineNamedPortion(text: string): string {
  const m = UNDERLINED_LINE.exec(text);
  if (!m) return text;
  const quote = m[1] ?? m[2] ?? m[3];
  const before = text.slice(0, m.index);
  if (before.split(quote).length !== 2 || /<u>|\[\[u\]\]/.test(before)) return text;
  const after = text.slice(m.index + m[0].length).replace(/^\n+/, "");
  return `${before.replace(quote, `<u>${quote}</u>`)}\n\n${after}`;
}

/** A sentence the source broke in two with an empty line ("graphic art\n\nof his own tribe") made
 *  whole: the first half ends on a word or comma, the second starts in lower case, and both are
 *  prose (founder, 2026-12-20: nine questions showed half a sentence, then a gap). */
function joinHalves(blocks: StemBlock[]): StemBlock[] {
  return blocks.reduce<StemBlock[]>((out, b) => {
    const last = out[out.length - 1];
    if (
      last?.kind === "prose" &&
      b.kind === "prose" &&
      /[A-Za-z,]$/.test(last.text) &&
      /^[a-z]{2,}\s/.test(b.text)
    )
      out[out.length - 1] = { kind: "prose", text: `${last.text} ${b.text}` };
    else out.push(b);
    return out;
  }, []);
}

/** A reading question's stored words as blocks to set. The question is marked and placed last;
 *  a passage field (`prompt: false`) has no question to find. `intro` is the line over the passage, which is
 *  often the only place that says "poem". */
export function layoutStem(
  text: string,
  { prompt: findPrompt = true, intro = "" }: { prompt?: boolean; intro?: string | null } = {}
): StemBlock[] {
  const clean = underlineNamedPortion(text.replace(/\r\n?/g, "\n"))
    .trim()
    // "Text 2" on a line of its own begins the second text, with an empty line before it or not
    .replace(/\n(?=Text[ \t]*2[ \t]*\n)/gi, "\n\n")
    // "Text 1: The island ..." is a label and its text
    .replace(/^[ \t]*(Text[ \t]*[12])[ \t]*:[ \t]*\n?(?=\S)/gim, "\n$1\n\n")
    .replace(/^\n+/, "")
    // notes stored with an empty line after each are one list
    .replace(/(?<=\n[ \t]*[•●][^\n]*)\n[ \t]*\n(?=[ \t]*[•●])/g, "\n");
  if (!clean) return [];
  const blocks = joinHalves(
    clean.split(/\n[ \t]*\n+/).flatMap((p) => blocksOfParagraph(p, `${intro ?? ""}\n${clean}`))
  );
  if (!findPrompt) return blocks;
  // The question is the last prose block that asks; when the source put it first, it moves last.
  const proseIdx = blocks
    .map((b, i) => (b.kind === "prose" && PROMPT.test(b.text) ? i : -1))
    .filter((i) => i >= 0);
  if (!proseIdx.length) return blocks;
  const at = proseIdx[proseIdx.length - 1] === blocks.length - 1 ? blocks.length - 1 : proseIdx[0];
  // The student's goal ("The student wants to compare ...") is part of the question: it goes with
  // it, never with the notes (founder, 2026-12-20).
  const goal = at > 0 ? blocks[at - 1] : undefined;
  const goalAt =
    goal?.kind === "prose" &&
    /^(?:The|A) student wants\b/.test(goal.text) &&
    at === blocks.length - 1
      ? at - 1
      : -1;
  const asked = (blocks[at] as { text: string }).text;
  const prompt: StemBlock = {
    kind: "prompt",
    text: goalAt >= 0 ? `${(goal as { text: string }).text} ${asked}` : asked,
  };
  const rest = blocks.filter((_, i) => i !== at && i !== goalAt);
  // Only a question that opens the text moves; one in the middle (rare) keeps its place.
  if (at === 0 || at === blocks.length - 1) return [...rest, prompt];
  return blocks.map((b, i) => (i === at ? prompt : b));
}

// A line that must stay a line of its own in a math stem or choice: a list item ("I. ...",
// "• ...", "(A) ...", "1. ..."), a table row, or display math.
const OWN_LINE = /^\s*(?:[•●▪◦·]|[-–*]\s|\(?(?:[IVX]{1,4}|[A-Da-d])[.)]\s|\$\$|\\\[)|\t|\|| {3,}\S/;
const NUMBERED = /^\s*\(?\d{1,2}[.)]\s/;
// A sentence that has ended: the break after it may be meant.
const SENTENCE_END = /[.?!:]["”’')\]]*\s*$/;
// Words a sentence cannot end on: a line that stops at one was cut by the page's edge.
const CANNOT_END =
  /(?:^|[\s(])(?:a|an|the|of|is|are|was|were|be|by|to|in|at|on|for|from|with|and|or|that|than|as|if|per|each|what|which)\s*$/i;

const LOWER_START = /^\s*[a-z]{2,}[\s,]/;

/** A line with its math spans taken out: the words it is made of. */
function wordsOnly(line: string): string {
  return line.replace(/\\\(.*?\\\)|\$[^$]*\$/g, " ");
}
function proseWords(line: string): number {
  return wordsOnly(line).match(/[A-Za-z]{2,}/g)?.length ?? 0;
}
/** A label and its values ("Data set A: 8, 11, 12", "Circle B: (x + 7)² + y² = 21"). */
function isLabelLine(line: string): boolean {
  const words = wordsOnly(line);
  const colon = words.lastIndexOf(":");
  return colon >= 0 && !/[A-Za-z]{2,}/.test(words.slice(colon + 1));
}
function staysApart(line: string): boolean {
  return OWN_LINE.test(line) || isLabelLine(line) || equationLineLatex(line) !== null;
}

/** True when the break between two lines fell inside a sentence: the PDF or the importer wrapped
 *  the line there, the author did not end it. */
function brokeMidSentence(before: string, after: string, next: string | undefined): boolean {
  if (!before.trim() || !after.trim()) return false; // a blank line is a paragraph break
  if (staysApart(before) || staysApart(after) || NUMBERED.test(before)) return false;
  if (SENTENCE_END.test(before)) return false;
  // the next line starts in lower case, mid-sentence ("... \(P(x) = 533(1.011)^x\)" / "models the")
  if (LOWER_START.test(after)) return true;
  // a bare expression between two halves of one sentence ("... is defined by" / "h(x) = aˣ + b" /
  // "where a and b are constants"): the three lines are one sentence
  const words = proseWords(after);
  if (!words && next !== undefined && LOWER_START.test(next)) return true;
  // the line before is a sentence still open, and the line after carries on with it: more words,
  // or the sentence's last few symbols ("... the value of" / "\(k\)?")
  const open = proseWords(before) >= 3 || CANNOT_END.test(wordsOnly(before));
  return open && (words > 0 || SENTENCE_END.test(after));
}

/** What stands between two lines: the break, a space, or (a word hyphenated across the break,
 *  "8-\ninch") nothing to see. Always one character. */
function joint(before: string, after: string, next: string | undefined): string {
  if (!brokeMidSentence(before, after, next)) return "\n";
  return /[A-Za-z0-9]-$/.test(before) && /^[a-z]/.test(after) ? "\u2060" : " ";
}

/** Math stems keep their lines (equations sit on their own), but a sentence the PDF broke in the
 *  middle is joined: "hours after a\nstudy began", "increase by\n50% every". Same length as the
 *  source, so nothing that counts characters moves. Every screen that shows a math question's
 *  words or choices goes through this (founder, 2026-12-20: a question showed with a one-word
 *  line, "a", then "by"). */
export function unwrapMathProse(text: string): string {
  const lines = text.split("\n");
  let out = lines[0];
  for (let i = 1; i < lines.length; i++)
    out += joint(lines[i - 1], lines[i], lines[i + 1]) + lines[i];
  return out;
}

/** Which part of a reading question's words a pane shows when the question is split across two
 *  panes of glass (founder, 2026-11-26): the passage on the left ("lead"), the question on the
 *  right ("ask"), or all of it in one pane. A math question's words are never split. */
export type StemPart = "all" | "lead" | "ask";

/** A reading question's blocks for one part. Without a question to split off, "lead" is empty. */
export function readingPart(text: string, part: StemPart): StemBlock[] {
  const blocks = layoutStem(text);
  if (part === "all") return blocks;
  const hasPrompt = blocks.at(-1)?.kind === "prompt";
  if (part === "ask") return hasPrompt ? blocks.slice(-1) : blocks;
  return hasPrompt ? blocks.slice(0, -1) : [];
}
