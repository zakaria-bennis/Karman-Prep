// A student's work as it really comes (founder, 2026-12-24): scattered, out of order, partly erased, on a
// figure or in the calculator. So each piece is judged by itself against the question and its solution, and
// never by what happens to stand above it: on 398 shuffled solutions, judging in order called 26 wrong, and
// piece by piece called none. Then the mistake the others came from is picked out.
import "server-only";
import { checkWork, type Truth } from "./check";
import { readWrongPoint } from "./graph";
import { readLine, type Line } from "./line";
import { rightInOwnWay, sameNumber, stoppedEarly } from "./own";
import { linesOf, type SolutionStep } from "./truth";
import { mistyped, signsOf } from "./typed";

export type From = "writing" | "erased" | "figure" | "calculator" | "deleted";
export type Piece = { math: string; from: From };
export type Judged = Piece & {
  /** "after": wrong only because it came from the wrong piece. */
  is: "right" | "wrong" | "after" | "unsure";
  /** On the wrong piece: what its left side is equal to, or the equation as the question gives it. */
  should?: { left: string; right: string } | { given: string };
  /** The explanation's own words on that step. */
  say?: string;
  /** What a number standing alone is, when it is the answer they gave: r². */
  means?: string;
};
export type WorkFound = {
  pieces: Judged[];
  /** What the student answered with in place of what was asked: read off their graph, or a step too early. */
  point: { read: string; asked: string } | null;
};

const IN_CALCULATOR: ReadonlySet<From> = new Set(["calculator", "deleted"]);
const MOST = 7;

/** 7, −3, 5/3, 8.66. */
export function numberText(n: number): string {
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  for (let d = 1; d <= 60; d++) {
    const top = Math.round(a * d);
    if (Math.abs(a * d - top) < 1e-7 * Math.max(1, a * d))
      return d === 1 ? `${sign}${top}` : `${sign}\\frac{${top}}{${d}}`;
  }
  return `${sign}${Number(a.toFixed(3))}`;
}

/** Two sides that are the same for every number: 4x and 2(2x). */
function sameSide(a: Line, b: Line): boolean {
  const [x, y] = [a.links[0]?.sides[0], b.links[0]?.sides[0]];
  if (!x || !y || x.letters.join() !== y.letters.join() || !x.letters.length) return false;
  return [1.7, -2.3, 6.1].every((t) => {
    const at = Object.fromEntries(x.letters.map((l, i) => [l, t + i]));
    return Math.abs(x.at(at) - y.at(at)) < 1e-7;
  });
}

const follows = (from: string, to: string) => checkWork([from, to]).verdicts[1] === "follows";

export function judgePieces(
  pieces: Piece[],
  truth: Required<Truth>,
  steps: SolutionStep[],
  answers: { picked: string; correct: string },
  /** Pieces that may have been read wrong: never called wrong. */
  doubtful: ReadonlySet<string> = new Set()
): WorkFound {
  const judged = pieces.map((p): Judged => {
    // what is typed to be graphed may be a try or a tool: only a copied equation is judged there (below)
    if (IN_CALCULATOR.has(p.from)) {
      // y = 2x + 1 is how f(x) = 2x + 1 is graphed
      const signs = signsOf(p.math).join(" ");
      const right =
        checkWork([p.math], truth).verdicts[0] === "follows" ||
        truth.givens.some((g) => signsOf(g).join(" ") === signs);
      return { ...p, is: right ? "right" : "unsure" };
    }
    // "= 2x + 6" means nothing without the piece it went on from, and which that was is a guess (the reader
    // joins the two where it is plain): right when it goes on from one of them, and never called wrong
    if (/^\s*=/.test(p.math)) {
      const on = pieces.some((o) => o !== p && follows(o.math, p.math));
      return { ...p, is: on ? "right" : "unsure" };
    }
    const v = checkWork([p.math], truth).verdicts[0];
    if (v === "wrong") return { ...p, is: doubtful.has(p.math) ? "unsure" : "wrong" };
    return { ...p, is: v === "follows" || rightInOwnWay(p.math, truth) ? "right" : "unsure" };
  });

  // a doubtful reading that says the same as a sure one was read right after all: 2x = 24 beside x = 12
  const sure = judged.filter((p) => p.is === "wrong");
  for (const p of judged)
    if (doubtful.has(p.math) && !IN_CALCULATOR.has(p.from) && p.is === "unsure")
      if (
        checkWork([p.math], truth).verdicts[0] === "wrong" &&
        sure.some((o) => follows(o.math, p.math) || follows(p.math, o.math))
      )
        p.is = "wrong";

  // the question's own equation, copied with one sign wrong: with two solutions one of them may still be right
  const oneLetter = (l: string) => readLine(l)?.letters.length === 1;
  const copies = new Map<Judged, string>();
  for (const p of judged)
    if (p.is === "unsure" && !IN_CALCULATOR.has(p.from) && !doubtful.has(p.math)) {
      if (!oneLetter(p.math)) continue;
      const others = [...truth.solution, ...truth.choices];
      const slip = mistyped([p.math], truth.givens.filter(oneLetter), others);
      const right =
        slip && judged.some((o) => signsOf(o.math).join() === signsOf(slip.given).join());
      if (!slip || right) continue;
      p.is = "wrong";
      copies.set(p, slip.given);
    }

  const wrong = judged.filter((p) => p.is === "wrong");
  // The one the others came from. Wrong lines often agree with each other (4x = 16, x = 4, 2x = 8), and
  // which was read first says nothing in scattered work: the solution's earliest step is where it began.
  // Copying the question comes before all of them.
  const at = new Map(wrong.map((p) => [p, copies.has(p) ? -1 : stepOf(p.math, steps)]));
  const first = wrong.filter(
    (p) =>
      !wrong.some(
        (o) =>
          o !== p &&
          !(at.get(o)! > at.get(p)! && Number.isFinite(at.get(o))) &&
          follows(o.math, p.math) &&
          !follows(p.math, o.math)
      )
  );
  const root = (first.length ? first : wrong).reduce<Judged | undefined>(
    (a, b) => (!a || at.get(b)! < at.get(a)! ? b : a),
    undefined
  );
  if (root) {
    for (const p of wrong) {
      // either way round: two lines with the same solution say the same thing
      const same = follows(root.math, p.math) || follows(p.math, root.math);
      if (p !== root) p.is = same ? "after" : "unsure";
    }
    const given = copies.get(root);
    Object.assign(root, given ? { should: { given } } : onWrong(root.math, truth, steps));
  } else {
    const rows = judged.filter((p) => IN_CALCULATOR.has(p.from));
    const slip = mistyped(
      rows.map((r) => r.math),
      truth.givens,
      [...truth.solution, ...truth.choices]
    );
    if (slip) Object.assign(rows[slip.row], { is: "wrong", should: { given: slip.given } });
  }

  const typed = judged.filter((p) => IN_CALCULATOR.has(p.from)).map((p) => p.math);
  const found = judged.some((p) => p.is === "wrong");
  const graph = found ? null : readWrongPoint(typed, answers.picked, answers.correct);
  const written = judged.filter((p) => !IN_CALCULATOR.has(p.from));
  const early =
    found || graph
      ? null
      : stoppedEarly(
          written.map((p) => p.math),
          truth.solution,
          answers
        );
  if (early)
    for (const p of written)
      if (p.is === "unsure" && sameNumber(p.math, answers.picked)) p.means = early.read;
  return { pieces: inOrder(fewest(judged), truth, steps), point: graph ?? early };
}

/** The first step of the solution that works out the same side; Infinity when none does. */
function stepOf(math: string, steps: SolutionStep[]): number {
  const line = readLine(math);
  const at = !line
    ? -1
    : steps.findIndex((s) =>
        linesOf(s.math ?? "").some((l) => {
          const own = readLine(l);
          return !!own && sameSide(line, own);
        })
      );
  return at < 0 ? Infinity : at;
}

/** In the order of the solution, as the student may have gone: what the question gives, then step by step. A
 *  piece that belongs to no step stays with the one it was read after. */
function inOrder(all: Judged[], truth: Required<Truth>, steps: SolutionStep[]): Judged[] {
  const given = new Set(truth.givens.map((g) => signsOf(g).join(" ")));
  let last = -1;
  return all
    .map((p) => {
      const step = given.has(signsOf(p.math).join(" ")) ? -1 : stepOf(p.math, steps);
      if (Number.isFinite(step)) last = step;
      return { p, at: last };
    })
    .sort((a, b) => a.at - b.at)
    .map((x) => x.p);
}

function onWrong(math: string, truth: Required<Truth>, steps: SolutionStep[]): Partial<Judged> {
  const { should } = checkWork([math], truth);
  const left = /^(.*?)=(?!.*=)/.exec(math.replace(/\\sim(?![a-z])|~/, "="))?.[1].trim();
  const step = steps[stepOf(math, steps)];
  return {
    ...(should !== null && left ? { should: { left, right: numberText(should) } } : {}),
    ...(step ? { say: step.say } : {}),
  };
}

/** The most that is worth reading: what cannot be judged goes first, then the oldest right pieces. */
function fewest(all: Judged[]): Judged[] {
  const out = all.filter((p, i) => all.findIndex((o) => o.math === p.math && o.is === p.is) === i);
  for (const kind of ["unsure", "after", "right"] as const)
    while (out.length > MOST) {
      const i =
        kind === "after"
          ? out.findLastIndex((p) => p.is === kind)
          : out.findIndex((p) => p.is === kind);
      if (i < 0) break;
      out.splice(i, 1);
    }
  return out;
}
