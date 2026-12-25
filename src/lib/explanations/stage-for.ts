// Which drawing of an explanation's figure stands beside the words in hand. A figure is drawn step by step,
// and a step shows it as far as it has come. Why an answer is wrong, and the calculator's lines, are read
// before any step, but often speak of what a later step draws ("the hypotenuse", "(51, 30)", "corner D"):
// then the first drawing that shows all of it is the one to look at.
import type { Guide } from "./guide";

type Stages = Guide["stages"];

/** Words and labels as they compare: without LaTeX, spaces and degree signs. */
const plain = (text: string) =>
  text
    .replace(/\{\d:|[{}$]/g, "")
    .replace(/\\(?:text|circ|left|right)\b|\\[(),;:! ]|[°^]/g, "")
    .replace(/−/g, "-")
    .replace(/\s+/g, "");

const labelsOf = (figure: unknown): string[] => {
  const labels = figure && typeof figure === "object" && "labels" in figure ? figure.labels : null;
  return (Array.isArray(labels) ? labels : []).flatMap((l: unknown) => {
    const text = l && typeof l === "object" && "text" in l ? l.text : null;
    return typeof text === "string" ? [text] : [];
  });
};

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The labels that the words name: a corner by its letter in math, anything else as it is written. */
function named(words: string, labels: readonly string[]): string[] {
  const math = [...words.matchAll(/\\\(([\s\S]*?)\\\)/g)]
    .map((m) => m[1].replace(/\\[a-zA-Z]+/g, " "))
    .join(" ");
  const said = plain(words);
  const says = (text: string) =>
    new RegExp(`(?<![\\d.,])${escaped(text)}(?!\\d|[.,]\\d)`).test(said);
  return labels.filter((label) => {
    const bare = plain(label);
    if (/^[A-Z]$/.test(bare)) return math.includes(bare);
    if (bare.length < 3) return false;
    // "100" is not in "1,100", nor "end" in "depends" (the spaces are gone, so words are looked up whole)
    if (/^[a-z ]+$/i.test(label.trim()))
      return new RegExp(`\\b${escaped(label.trim())}\\b`, "i").test(words);
    // a point is also named by its two numbers: "it reaches 30 million at about 51 minutes"
    const [, x, y] = /^\((-?[\d.]+),(-?[\d.]+)\)$/.exec(bare) ?? [];
    return says(bare) || (!!x && x.length + y.length > 3 && says(x) && says(y));
  });
}

/** The place in `stages` of the drawing for a step (counted from 0; null is the finished figure), or for the
 *  words read before the steps. */
export function stageFor(stages: Stages, stop: number | null, words = ""): number {
  let at = stages.length - 1;
  if (stop === null) return at;
  while (at > 0 && stages[at].stop > stop) at -= 1;
  if (!words || stages.length < 2) return at;
  const shown = stages.map((s) => labelsOf(s.figure));
  const wanted = named(words, [...new Set(shown.flat())]);
  const missing = (i: number) => wanted.filter((label) => !shown[i].includes(label)).length;
  let best = at;
  for (let i = at + 1; i < stages.length; i++) if (missing(i) < missing(best)) best = i;
  return best;
}
