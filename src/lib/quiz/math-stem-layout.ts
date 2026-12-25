// How a math question's words are set on the quiz screen (founder, 2026-12-20, from his review of
// every layout): what is shown apart (an equation, a system of equations, a list of numbers) sits
// centered above, its lines close together, and the words of the question come next, merged into one paragraph when the setup is short. A long setup keeps its question as a
// paragraph of its own. Statements I, II and III are the question's options: a list under the words,
// set left, apart from any equation (founder, 2026-12-20, round 2). A display line the words lead into ("... is modeled by" / "where ...") keeps
// its place, so a sentence is never broken. Display only: the stored text is never changed.
import { splitMathText } from "@/components/learn/math-segments";
import { unwrapMathProse } from "./stem-layout";

export type MathStemBlock =
  | { kind: "display"; lines: string[] }
  | { kind: "prose"; paragraphs: string[] }
  | { kind: "options"; lines: string[] };

const MATH = /\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]/g;
/** A line that is math alone ("$$2x + 3 = 7$$", "$y = 3$, $z = 4$"). */
const mathOnly = (line: string) => {
  const rest = line.replace(MATH, "");
  return rest !== line && rest.replace(/[\s,;.]/g, "") === "";
};
/** Statements I, II and III. */
const statement = (line: string) => /^(?:I|II|III|IV)\.\s+\S/.test(line);
/** A statement stored as math, its number and words in \\text ("$$\\text{I. } y<3$$"), as the others are. */
const asStatement = (line: string): string => {
  const m = /^\$\$\s*\\text\{\s*(I|II|III|IV)\.\s*([^{}]*)\}\s*([\s\S]*?)\s*\$\$$/.exec(line);
  if (!m) return line;
  return [`${m[1]}.`, m[2].trim(), m[3] && `\\(${m[3]}\\)`].filter(Boolean).join(" ");
};
/** A list of numbers ("3,710; 3,710; 3,230"). */
const numberList = (line: string) =>
  /^[-−–\d\s,;.%$()]+$/.test(line) && (line.match(/[;,]\s/g) ?? []).length >= 2;
/** A list with its name in front ("Data set A: $2$, $3$, $5$"): the names and numbers stay together. */
const namedList = (line: string) => {
  const named = /^([A-Z][\w ]{0,30}):\s+(\S.*)$/.exec(line);
  return !!named && numberList(named[2].replace(/\\\(|\\\)|\$/g, "").trim());
};
/** A line the quiz draws as one centered equation: the same test the quiz's own math drawing uses
 *  (an equation stored in pieces, "\(h(t)\) = −4.9\(t^2\) + 2", is one equation too). */
const drawnAsEquation = (line: string) => {
  const segs = splitMathText(line, true, true, true, true).filter(
    (s) => s.kind !== "text" || s.value.trim()
  );
  return segs.length === 1 && segs[0].kind === "block";
};
const isDisplay = (line: string) =>
  mathOnly(line) || drawnAsEquation(line) || numberList(line) || namedList(line);
/** The setup before a long question is kept apart past this length. */
const SHORT_SETUP = 160;

type Piece = { display: boolean; text: string; breakBefore: boolean };

export function layoutMathStem(text: string): MathStemBlock[] {
  const lines = unwrapMathProse(text).split("\n");
  const pieces: Piece[] = [];
  const options: string[] = [];
  let blank = false;
  for (const raw of lines) {
    const line = asStatement(raw.trim());
    if (!line) {
      blank = true;
      continue;
    }
    if (statement(line)) {
      options.push(line);
      blank = true;
      continue;
    }
    const display = isDisplay(line);
    const prev = pieces[pieces.length - 1];
    // A prose line that runs on from a prose line ending mid-sentence is the same sentence.
    if (prev && !prev.display && !display && !blank && !/[.?!:]["”’)]?$/.test(prev.text)) {
      prev.text = `${prev.text} ${line}`;
    } else pieces.push({ display, text: line, breakBefore: blank || !!prev?.display });
    blank = false;
  }
  // A display line moves up only when the words before it are whole sentences; one the words
  // lead into keeps its place.
  const movable = pieces.map(
    (p, i) =>
      p.display && pieces.slice(0, i).every((q) => q.display || /[.?!]["”’)]?$/.test(q.text))
  );
  const top = pieces.filter((_, i) => movable[i]);
  const rest = pieces.filter((_, i) => !movable[i]);
  const blocks: MathStemBlock[] = [];
  if (top.length) blocks.push({ kind: "display", lines: top.map((p) => p.text) });
  for (const p of rest) {
    const last = blocks[blocks.length - 1];
    if (p.display) {
      if (last?.kind === "display") last.lines.push(p.text);
      else blocks.push({ kind: "display", lines: [p.text] });
    } else if (last?.kind === "prose") last.paragraphs.push(p.text);
    else blocks.push({ kind: "prose", paragraphs: [p.text] });
  }
  // Context and question: one paragraph when the setup is short, apart when it is long.
  for (const b of blocks)
    if (b.kind === "prose" && b.paragraphs.length > 1) {
      const setup = b.paragraphs.slice(0, -1).join(" ");
      if (setup.length <= SHORT_SETUP) b.paragraphs = [b.paragraphs.join(" ")];
    }
  if (options.length) blocks.push({ kind: "options", lines: options });
  return blocks;
}

/** A display line that is math alone is drawn as a centered equation; any other is centered text. */
export function isEquationLine(line: string): boolean {
  return mathOnly(line) || drawnAsEquation(line);
}
