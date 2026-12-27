// Finds the first line of a student's work that does not follow from what comes before it. Plain arithmetic,
// no AI: it costs nothing, and it never makes up a mistake. When a line cannot be judged for sure (words, a
// new fact, a shape this cannot read) it says nothing about that line, because telling a student that right
// work is wrong is the worst thing this could do.
import { readLine, type At, type Line, type Link, type Sign } from "./line";
import { triedOut } from "./typed";
import { among, reduced, rootsOf, rowOf, trueAlong, type Roots } from "./solve";

export type Verdict = "follows" | "wrong" | "unsure";
export type Checked = {
  verdicts: Verdict[];
  /** The first wrong line. */
  first: number | null;
  /** For a line that ends in a number: the number it should have had, when that is certain. */
  should: number | null;
  /** The line the wrong one was compared with, or null when it is wrong by itself (5·8 = 45). */
  from: { of: "work" | "given" | "solution"; index: number } | null;
};

const TRIES = [0.37, 1.9, -2.6, 5.3, 11.7];
const holds = (gap: number, sign: Sign, slack: number) => {
  const e = Math.max(slack * 1.01, 1e-6);
  if (sign === "=") return Math.abs(gap) <= e;
  return sign[0] === "<" ? gap <= (sign === "<=" ? e : 0) : gap >= (sign === ">=" ? -e : 0);
};
const within = (a: Roots, b: Roots, slack: number) =>
  b === "all" || (a !== "all" && a.every((n) => among(n, b, slack)));

type Known = Line & { of: "work" | "given" | "solution"; index: number };
type Judged = { verdict: Verdict; should?: number | null; from?: Known | null };
const UNSURE: Judged = { verdict: "unsure" };

/** 5·8 = 40 is right or wrong by itself. "4 = 6" is not judged: it is how a student finds that an equation
 *  has no solution. Nor is 37 < 36: it is how a point is found not to be in a region. */
function byItself(line: Line): Judged {
  let verdict: Verdict = "follows";
  for (const l of line.links) {
    if (l.sides.some((s) => s.letters.length)) continue;
    const gap = l.gap({});
    if (!Number.isFinite(gap)) verdict = "unsure";
    else if (!holds(gap, l.sign, line.slack)) {
      if (l.sign !== "=" || l.sides.every((s) => s.bare)) verdict = "unsure";
      else return { verdict: "wrong", should: l.left({}), from: null };
    }
  }
  return { verdict };
}

/** "x = 3" and "x − 3 = 0" with nothing before them may be one of several cases, or a try. */
const isCase = (line: Line) => {
  const row =
    line.letters.length === 1 && line.links.length === 1 && rowOf(line.links[0], line.letters);
  const [a, b] = line.links[0]?.sides ?? [];
  return !!row && Math.abs(row[0]) === 1 && (b.bare || a.bare);
};

const numberOnRight = (line: Line, link: Link, letters: string[]) => {
  const at = (n: number): At => Object.fromEntries(letters.map((l) => [l, n]));
  return line.links.length === 1 && link.right(at(1.3)) === link.right(at(-4.1));
};

function oneLetter(line: Line, known: Known[]): Judged {
  const [letter] = line.letters;
  const mine = rootsOf(line, letter);
  if (mine === null) return UNSURE;
  if (mine === "all") return { verdict: "follows" };
  // "x = 0" beside an equation that 0 and 3 both solve is only one of its cases: a line that shares the 0 may
  // still be wrong about the 3
  const oneOfMore = (roots: number[]) =>
    known.some((k) => {
      const all = k.letters.join() === letter ? rootsOf(k, letter) : null;
      return !!all && all !== "all" && within(roots, all, k.slack) && !within(all, roots, k.slack);
    });
  let partly = false;
  let against: { k: Known; roots: number[] } | null = null;
  for (const k of [...known].reverse()) {
    if (k.letters.length !== 1 || k.letters[0] !== letter) continue;
    const theirs = rootsOf(k, letter);
    if (theirs === null) return UNSURE;
    // 3(x + 7) = 3x + 21 is true for every number, so it says nothing of this one
    if (theirs === "all") continue;
    const slack = Math.max(line.slack, k.slack);
    // the same numbers; some of them (one of two cases); or more (after squaring both sides)
    if (mine.length && within(mine, theirs, slack)) return { verdict: "follows" };
    if (within(theirs, mine, slack)) {
      if (!oneOfMore(theirs)) return { verdict: "follows" };
      partly = true;
    }
    if (theirs.length && !against) against = { k, roots: theirs };
  }
  if (!against || partly) return UNSURE;
  const { k, roots } = against;
  const should =
    roots.length === 1 && numberOnRight(line, line.links[0], line.letters)
      ? line.links[0].left({ [letter]: roots[0] })
      : null;
  return { verdict: "wrong", should, from: k };
}

/** Straight-line equations in any letters: nothing left over follows; only a number left over is wrong. */
function byRows(line: Line, known: Known[]): Judged {
  const letters = [...new Set([line, ...known].flatMap((l) => l.letters))];
  const rows: number[][] = [];
  for (const k of known)
    for (const link of k.links) {
      const row = rowOf(link, letters);
      if (row) rows.push(row);
    }
  let verdict: Verdict = "follows";
  for (const link of line.links) {
    const row = rowOf(link, letters);
    if (!row) return UNSURE;
    // 5x + 3 = 5x + 7 may be the question's own point; 3(x + 2) = 3x + 2 is a slip
    if (row.slice(0, -1).every((n) => Math.abs(n) < 1e-9) && !line.latex.includes("("))
      return UNSURE;
    const left = reduced(row, rows);
    if (left.slice(0, -1).some((n) => n !== 0)) verdict = "unsure";
    else if (Math.abs(left.at(-1)!) > Math.max(1e-6, line.slack * Math.max(...row.map(Math.abs)))) {
      const should = numberOnRight(line, link, line.letters) ? link.right({}) - left.at(-1)! : null;
      return { verdict: "wrong", should, from: known.at(-1) ?? null };
    }
  }
  return { verdict };
}

/** A condition such as −2x > 8, against the one it was made from. */
function unequal(line: Line, known: Known[]): Judged {
  const [letter] = line.letters;
  const same = known.filter((k) => k.letters.join() === letter && k.links[0].sign !== "=");
  const straight = (l: Line) => l.links.every((k) => rowOf({ ...k, sign: "=" }, [letter]));
  // two conditions can both be given, and a curve can split into cases: only one, rewritten, can be judged
  if (!same.length || ![line, ...same].every(straight)) return UNSURE;
  if (same.length > 1 && [line, ...same].some((l) => l.links.length > 1)) return UNSURE;
  const truth = (l: Line, x: number) =>
    l.links.every((k) => holds(k.gap({ [letter]: x }), k.sign, 0));
  const walk = Array.from({ length: 1601 }, (_, i) => (i - 800) / 4 + 0.013);
  const mine = walk.map((x) => truth(line, x));
  if (same.some((k) => walk.every((x, i) => truth(k, x) === mine[i])))
    return { verdict: "follows" };
  // x ≥ 25 under x ≤ 55 is a second condition. The same limit turned around, or another limit the same
  // way around, is not.
  const shape = (t: boolean[]) => ({
    up: t[t.length - 1],
    limit: t.findIndex((v, i) => i > 0 && v !== t[i - 1]),
  });
  const own = shape(mine);
  const all = same.map((k) => shape(walk.map((x) => truth(k, x))));
  if (own.limit < 0 || !all.every((k) => (k.limit === own.limit) !== (k.up === own.up)))
    return UNSURE;
  return { verdict: "wrong", should: null, from: same.at(-1)! };
}

function judge(line: Line, known: Known[]): Judged {
  if (!line.links.length) return UNSURE;
  const alone = byItself(line);
  if (alone.verdict === "wrong" || !line.letters.length) return alone;
  if (line.links.some((l) => l.sign !== "="))
    return line.letters.length === 1 ? unequal(line, known) : UNSURE;
  if (line.letters.length === 1 && known.some((k) => k.letters.join() === line.letters[0])) {
    const one = oneLetter(line, known);
    if (one.verdict !== "wrong") return one;
    // with other letters about, it may stand on one of the other equations
    const also = byRows(line, known);
    return also.verdict === "follows" ? also : one;
  }
  // 3(x² + 2) = 3x² + 8 is true for no number at all. 5x + 3 = 5x + 7 may be the question's own point
  if (
    !known.length &&
    line.latex.includes("(") &&
    line.letters.length === 1 &&
    line.links.every((l) => l.sides.every((p) => p.letters.length))
  )
    if (rootsOf(line, line.letters[0])?.length === 0)
      return { verdict: "wrong", should: null, from: null };
  // a curve among the known lines can split into cases, which rows of numbers cannot tell apart
  if (!known.some((k) => k.links.some((l) => !rowOf(l, k.letters))))
    return known.length ? byRows(line, known) : UNSURE;
  if (line.letters.length < 2) return UNSURE;
  if (known.some((k) => trueAlong(line, k) === "always")) return { verdict: "follows" };
  // two different equations about, and a third may come from both; one, however it is written, cannot give another
  const same = known.filter((k) => k.letters.join() === line.letters.join());
  // (and nothing else is known of these letters: with a = 4 and b = 10, ab = 40 comes from both)
  const one =
    same.every((k) => trueAlong(k, same[0]) === "always") &&
    !known.some((k) => !same.includes(k) && k.letters.some((l) => line.letters.includes(l)));
  return same.length && one && trueAlong(line, same[0]) === "never"
    ? { verdict: "wrong", should: null, from: same[0] }
    : UNSURE;
}

/** "= 2x + 6" under "2(x + 3)" goes on from it. Equal for every number, or wrong. When a letter has gone, a
 *  number was put in its place, and that is another matter. */
function goesOn(before: Line, after: Line): Judged {
  const [last, next] = [before.ends, after.starts];
  if (last.letters.join() !== next.letters.join()) return UNSURE;
  const gaps = TRIES.map((t) => {
    const at = Object.fromEntries(last.letters.map((l, i) => [l, t + i * 1.31]));
    return last.at(at) - next.at(at);
  });
  if (gaps.some((g) => !Number.isFinite(g))) return UNSURE;
  if (gaps.every((g) => holds(g, "=", after.slack))) return byItself(after);
  return { verdict: "wrong", should: last.letters.length ? null : last.at({}), from: null };
}

/** "x = 13 or x = −13" is two lines side by side. */
const partsOf = (latex: string) =>
  latex.split(/\\text\s*\{\s*(?:or|and)\s*\}|\s(?:or|and)\s|\\quad|\\lor/).filter((p) => p.trim());

export type Truth = {
  /** All the math in the question itself: its equations, and the letters it uses. */
  givens?: string[];
  /** The steps of the question's own worked solution: every one is true. The student has not seen them,
   *  so a line is only ever measured against them, never said to come from one. */
  solution?: string[];
  /** The math in the answer choices: a line copied from one is not a step. */
  choices?: string[];
};

type Facts = {
  known: Known[];
  copied: Known[];
  /** What the solution says of a letter that is more than one number in it: y at x = 0, then y at x = 1. */
  several: Known[];
};
/** Working out what a question gives is most of a check, and each piece is checked against the same one. */
const worked = new WeakMap<Truth, Facts>();

function factsOf(truth: Truth): Facts {
  const before = worked.get(truth);
  if (before) return before;
  const { givens = [], solution = [], choices = [] } = truth;
  const known: Known[] = [];
  const others: Known[] = [];
  const facts = (all: string[], of: "given" | "solution", only?: Set<string>) =>
    all.forEach((g, index) => {
      for (const part of partsOf(g)) {
        const line = readLine(part);
        // a letter the question never uses may stand for something else in the student's work, and facts
        // that cannot all be true at once are not one set of facts
        if (!line?.links.length || !line.letters.length) continue;
        if (only && line.letters.some((l) => !only.has(l))) continue;
        const fact = { ...line, of, index };
        if (judge(line, known).verdict !== "wrong") known.push(fact);
        else if (of === "solution" && line.letters.length === 1) others.push(fact);
      }
    });
  facts(givens, "given");
  facts(solution, "solution", new Set(givens.flatMap((g) => readLine(g)?.letters ?? [])));
  const more = new Set(others.map((o) => o.letters[0]));
  const isSeveral = (k: Known) =>
    k.of === "solution" && k.letters.length === 1 && more.has(k.letters[0]);
  const several = [...known.filter(isSeveral), ...others];
  // a line of the question, of the solution or of an answer choice is no mistake, even where it is one case of
  // several, or true for no number
  const copied = [...givens, ...choices, ...solution.flatMap(partsOf)]
    .map(readLine)
    .flatMap((l, index) => (l?.links.length ? [{ ...l, of: "given" as const, index }] : []));
  const made = { known: known.filter((k) => !isSeveral(k)), copied, several };
  worked.set(truth, made);
  return made;
}

/** The student's lines, top to bottom. `truth` is not to be changed between calls. */
export function checkWork(lines: string[], truth: Truth = {}): Checked {
  const { known: given, copied, several } = factsOf(truth);
  const known = [...given];
  const verdicts: Verdict[] = [];
  let before: Line | null = null;
  for (const [i, latex] of lines.entries()) {
    const on = /^\s*=/.test(latex);
    const parts = on ? [latex.replace(/^\s*=/, "")] : partsOf(latex);
    let verdict: Verdict = parts.length ? "follows" : "unsure";
    const read: Line[] = [];
    let last: Line | null = null;
    for (const part of parts) {
      const line = readLine(part);
      const judged: Judged = !line
        ? UNSURE
        : on
          ? before
            ? goesOn(before, line)
            : UNSURE
          : judge(line, known);
      if (
        judged.verdict === "wrong" &&
        (copied.some((c) => judge(line!, [c]).verdict === "follows") ||
          triedOut(part, truth.givens ?? []))
      ) {
        verdict = "unsure";
        continue;
      }
      if (judged.verdict === "wrong")
        return {
          verdicts: [...verdicts, "wrong"],
          first: i,
          should: judged.should != null && Number.isFinite(judged.should) ? judged.should : null,
          from: judged.from ? { of: judged.from.of, index: judged.from.index } : null,
        };
      const isOne = () => several.some((k) => judge(line!, [k]).verdict === "follows");
      if (judged.verdict === "unsure" && !(line && !on && isOne())) verdict = "unsure";
      if (line && !(judged.verdict === "unsure" && isCase(line))) read.push(line);
      if (line) last = line;
    }
    verdicts.push(verdict);
    if (!on)
      for (const line of read)
        if (line.links.length && line.letters.length) known.push({ ...line, of: "work", index: i });
    before = last;
  }
  return { verdicts, first: null, should: null, from: null };
}
