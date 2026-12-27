// Three things real students do that a solution does not (the founder's own writing, 2026-12-24): a letter of
// their own for what is asked (b for the ladder's height), a root or a sum left standing alone (√64), and an
// answer taken one step too early (25, which is r²). The first two only ever say "right". Pure arithmetic.
import "server-only";
import { checkWork, type Truth } from "./check";
import { readLine, type Line } from "./line";

const near = (a: number, b: number) => Math.abs(a - b) < 1e-7 * Math.max(1, Math.abs(b));
const lettersIn = (lines: string[]) => new Set(lines.flatMap((l) => readLine(l)?.letters ?? []));

/** A side by its points, as it is written: s_{AC} is AC. */
const spoken = (letter: string) => /^s_\{?([A-Z]{2})\}?$/.exec(letter)?.[1] ?? letter;
const renamed = (math: string, from: string, to: string) =>
  math.replace(/\\[A-Za-z]+|[A-Za-z]/g, (m) => (m === from ? to : m));

/** Every number a line of the solution comes to: 100 − 36 = 64. */
const valuesOf = (line: Line): number[] =>
  line.links
    .flatMap((l) => l.sides)
    .filter((s) => !s.letters.length)
    .map((s) => s.at({}));

type Own = { asked: Set<string>; theirs: string[]; values: number[]; all: Truth };
const worked = new WeakMap<Truth, Own>();

function ownOf(truth: Required<Truth>): Own {
  const before = worked.get(truth);
  if (before) return before;
  const { givens, solution } = truth;
  const asked = lettersIn(givens);
  const made: Own = {
    asked,
    theirs: [...lettersIn(solution)]
      .map(spoken)
      .filter((l) => /^([a-z]|[A-Z]{2})$/.test(l) && (l.length === 2 || !asked.has(l))),
    values: solution.flatMap((s) => {
      const line = readLine(s);
      return line ? valuesOf(line) : [];
    }),
    all: { givens: [...givens, ...solution] },
  };
  worked.set(truth, made);
  return made;
}

/** Right in the student's own way: with their letter for the solution's, or as a value the solution has. */
export function rightInOwnWay(math: string, truth: Required<Truth>): boolean {
  const line = readLine(math);
  if (!line) return false;
  const { asked, theirs, values, all } = ownOf(truth);
  if (line.value && !line.letters.length)
    return !line.starts.bare && values.some((v) => near(v, line.value!({})));
  const [own, more] = line.letters.filter((l) => !asked.has(l));
  if (more || !/^[A-Za-z]$/.test(own ?? "")) return false;
  return theirs.some((l) => checkWork([renamed(math, own, l)], all).verdicts[0] === "follows");
}

/** 2x, r² and 3(x + 7) are things an answer can be; 134 + C and 5 · 18 are only sums on the way. */
const oneThing = (latex: string) => {
  let inside = latex;
  for (let was = ""; was !== inside; )
    [was, inside] = [inside, inside.replace(/\([^()]*\)|\{[^{}]*\}/g, "")];
  return (
    !/(?!^)[+-]|\\(cdot|times|div)|^\(?\d+\)?\s*\^/.test(inside) && !/^\(?\d+\)?\s*\^/.test(latex)
  );
};

const numberOf = (text: string): number | null => {
  const line = readLine(text.replace(/\$|\\[()]/g, ""));
  const n = line?.value && !line.letters.length ? line.value({}) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Two numbers standing alone that are the same: 25 and $25$. */
export function sameNumber(a: string, b: string): boolean {
  const [x, y] = [numberOf(a), numberOf(b)];
  return x !== null && y !== null && near(x, y);
}

/** The wrong answer is a true number of the solution, for something other than what is asked: 25 is r², and
 *  the question asks for r. Only when the student has that number in their work. */
export function stoppedEarly(
  written: string[],
  solution: string[],
  answers: { picked: string; correct: string }
): { read: string; asked: string } | null {
  const [picked, correct] = [numberOf(answers.picked), numberOf(answers.correct)];
  if (picked === null || correct === null || near(picked, correct)) return null;
  const has = written.some((w) => {
    const l = readLine(w);
    if (!l) return false;
    const all = l.value && !l.letters.length ? [l.value({})] : valuesOf(l).slice(-1);
    return all.some((v) => near(v, picked));
  });
  if (!has) return null;
  const named = solution.flatMap((s) => {
    const l = readLine(s);
    const left = l?.links[0]?.sides[0];
    const value = l ? valuesOf(l).at(-1) : undefined;
    const last = l?.links.at(-1);
    if (!left?.letters.length || !last || last.sides[1].letters.length || value === undefined)
      return [];
    return l!.links.every((k) => k.sign === "=")
      ? [{ left: s.split("=")[0].trim(), letters: left.letters.join(), value }]
      : [];
  });
  const asked = named.at(-1);
  // the last line has to be the answer itself, or what was asked is not known
  if (!asked || !near(asked.value, correct)) return null;
  const all = named.filter(
    (n) => near(n.value, picked) && n.left !== asked.left && oneThing(n.left)
  );
  // two things that come to the same number: the one in the letters of what is asked
  const same = all.filter((n) => n.letters === asked.letters);
  const [read, more] = all.length > 1 ? same : all;
  return read && !more ? { read: `\\(${read.left}\\)`, asked: `\\(${asked.left}\\)` } : null;
}
