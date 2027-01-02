/*
 * A question's words on one line, for a row that names it: an equation drawn on a line of its own stands in the
 * line too, and a clear gap keeps it from the sentence after it. Pure.
 */
import { plainEquationLatex } from "@/components/learn/equation-lines";

/** What stands between an equation and the sentence after it: a wide space, heard as a full stop (heardOf). */
const GAP = "\u2003";

const ALONE = /^(?:\$(?:\\\$|[^$])+\$|\\\((?:(?!\\\)).)+\\\))[.,;]?$/;

/** A line that is one equation and nothing else, as math in a line; null for words. */
const equation = (line: string, math: boolean): string | null => {
  if (ALONE.test(line)) return line;
  const plain = math ? plainEquationLatex(line) : null;
  return plain && `$${plain}$`;
};

/** Cut at a word, never inside a piece of math. */
function cut(line: string, most: number): string {
  if (line.length <= most) return line;
  let end = 0;
  for (const m of line.matchAll(/(?:\$(?:\\\$|[^$])+\$|\\\((?:(?!\\\)).)+\\\)|[^\s])+/g)) {
    if (m.index + m[0].length > most) break;
    end = m.index + m[0].length;
  }
  return end ? `${line.slice(0, end)}…` : line;
}

export function oneLine(
  text: string,
  {
    math = false,
    most = Infinity,
  }: {
    /** A Math question: an equation written in plain words is drawn as one. */
    math?: boolean;
    most?: number;
  } = {}
): string {
  // a title in italics is its words here: the line is cut short, and is read aloud. In math "<" is a sign.
  const lines = (math ? text : text.replace(/<\/?[a-z]+>/gi, ""))
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, x: string) => `$${x.replace(/\s+/g, " ").trim()}$`)
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
  let out = "";
  let was = false;
  for (const line of lines) {
    const drawn = equation(line, math);
    const gap = !out ? "" : !was ? " " : drawn ? ", " : /^[a-z,.;:)]/.test(line) ? " " : GAP;
    out += gap + (drawn ?? line);
    was = drawn !== null;
  }
  return cut(out, most);
}

/** What a question asks, for a row that is short of room: its last paragraph, the line the student answers, with
 *  the equations drawn just before it. "The function gives the cost" says nothing without the function. */
export function askedOf(prompt: string, math: boolean): string {
  const parts = prompt.split(/\n\s*\n/).filter((x) => x.trim());
  let from = Math.max(0, parts.length - 1);
  const drawn = (part: string) =>
    part
      .replace(/\$\$([\s\S]+?)\$\$/g, (_, x: string) => `$${x.replace(/\s+/g, " ").trim()}$`)
      .split("\n")
      .every((line) => !line.trim() || equation(line.trim(), math) !== null);
  while (from > 0 && drawn(parts[from - 1])) from -= 1;
  return oneLine(parts.slice(from).join("\n"), { math });
}

/** A past question's row. Reading questions all ask much the same thing, so theirs is how the passage begins. */
export const rowLine = (
  q: { prompt: string; above?: { passage?: string; passage_a?: string } },
  math: boolean
): string =>
  math
    ? askedOf(q.prompt, math)
    : oneLine(q.above?.passage || q.above?.passage_a || q.prompt, { most: 260 });

/** The same line for a screen reader, which hears no gap. */
export const heardOf = (line: string): string => line.replaceAll(GAP, ". ");
