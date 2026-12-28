import type { GuideLine } from "@/lib/explanations/guide";

// On Karman's calculator everything typed in a fraction, an exponent or a root stays in it until the right
// arrow key is pressed (math-field/config.ts). A student who types a line straight through gets another
// number, so the walk names the key where a line goes on after one of the three.

/** These leave an exponent by themselves (CHARS_THAT_BREAK_OUT_OF_SUPSUB). */
const LEAVES_EXPONENT = /^(?:[=~<>]|\\(?:sim|le|ge|lt|gt)(?![a-zA-Z]))/;

/** Where the group that opens at `from` ends; one letter or number when it has no braces. */
function groupEnd(line: string, from: number) {
  const [open, close] = line[from] === "[" ? "[]" : "{}";
  if (line[from] !== open) return from + 1;
  let depth = 0;
  for (let i = from; i < line.length; i++) {
    if (line[i] === open) depth++;
    else if (line[i] === close && --depth === 0) return i + 1;
  }
  return line.length;
}

/** What has to be left with the right arrow key while the line is typed, in the order it comes up. */
export function toLeave(line: string): string[] {
  const found = new Set<string>();
  for (const m of line.matchAll(/\\[dt]?frac(?![a-zA-Z])|\\sqrt(?![a-zA-Z])|\^/g)) {
    let end = m.index + m[0].length;
    const what = m[0] === "^" ? "exponent" : m[0] === "\\sqrt" ? "root" : "fraction";
    if (line[end] === "[") end = groupEnd(line, end);
    end = groupEnd(line, end);
    if (what === "fraction") end = groupEnd(line, end);
    const rest = line.slice(end).replace(/^(?:\s|\\[,;! ])+/, "");
    // nothing more is typed in the group around it, unless that is the top of a fraction
    if (!rest || (rest[0] === "}" && rest[1] !== "{")) continue;
    if (what === "exponent" && LEAVES_EXPONENT.test(rest)) continue;
    found.add(what);
  }
  return [...found];
}

const either = new Intl.ListFormat("en-US", { type: "disjunction" });

/** The sentence about the right arrow key for each line: once in a walk, at the first line that needs the
 *  key, and never when the explanation names the key itself. */
export function leaveNote(lines: readonly GuideLine[], at: number): string | null {
  if (lines.some((l) => /\barrow key\b/i.test(l.why))) return null;
  if (lines.findIndex((l) => l.line && toLeave(l.line).length) !== at) return null;
  const all = toLeave(lines[at].line!).map((w) => `the ${w}`);
  return `Press the right arrow key to leave ${either.format(all)}.`;
}
