// Where a student went wrong, in words Karman remembers (student-memory/notes.ts). It is said as the kind of
// slip when that can be worked out for sure, so the same habit on two questions is one note: a number
// subtracted that had to be added, a minus sign lost. Otherwise it names the step. No AI. Pure.
import "server-only";
import { uncolored } from "@/lib/explanations/guide";
import { AT_STEP } from "@/lib/student-memory/notes";
import { readLine } from "./line";
import type { WorkFound } from "./pieces";
import { linesOf, type SolutionStep } from "./truth";
import { toTyped } from "./typed-line";

/** What the last side of a line comes to, when it is a number. */
function worth(math: string): number {
  const line = readLine(math);
  return (line?.value ?? line?.links.at(-1)?.right)?.({}) ?? NaN;
}
const same = (a: number, b: number) => Math.abs(a - b) < 1e-7 * Math.max(1, Math.abs(b));

/** The solution's sign, what it turns into, and what the student did when that gives their number. */
const TURNED: [RegExp, string, string][] = [
  [/(?<=[\w)}]\s*)\+/g, "-", "subtracts a number that has to be added"],
  [/(?<=[\w)}]\s*)-/g, "+", "adds a number that has to be subtracted"],
  [/\\div(?![a-z])/g, "\\cdot ", "multiplies by a number that has to divide"],
  [
    /\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g,
    "($1)\\cdot($2)",
    "multiplies by a number that has to divide",
  ],
  [/\\(?:cdot|times)(?![a-z])/g, "\\div ", "divides by a number that has to multiply"],
];

function turnedAround(got: number, step: SolutionStep): string | null {
  for (const side of linesOf(step.math ?? "").flatMap((l) => l.split("=")))
    for (const [sign, other, says] of TURNED)
      for (const m of side.matchAll(sign)) {
        const turned = m[0].replace(
          new RegExp(sign.source.replace(/^\(\?<=.*?\)(?=\\)/, "")),
          other
        );
        const tried = side.slice(0, m.index) + turned + side.slice(m.index + m[0].length);
        if (same(worth(tried), got)) return says;
      }
  return null;
}

/** Null when nothing is known for sure. */
export function slipOf(found: WorkFound, steps: readonly SolutionStep[]): string | null {
  const wrong = found.pieces.find((p) => p.is === "wrong");
  if (!wrong)
    return found.point
      ? `answers with ${found.point.read} when the question asks for ${found.point.asked}`
      : null;
  if (wrong.should && "given" in wrong.should)
    return "copies the question's equation into the calculator with a mistake";
  const step = steps.find((s) => s.say === wrong.say);
  if (wrong.should) {
    const [got, right] = [worth(wrong.math), worth(wrong.should.right)];
    const around = step && turnedAround(got, step);
    if (around) return around;
    if (right !== 0 && same(got, -right))
      return right < 0 ? "loses a minus sign" : "puts a minus sign where there is none";
  }
  if (!step) return null;
  const say = uncolored(step.say).replace(/\\\((.+?)\\\)|\$([^$]+)\$/g, (_, a, b) =>
    toTyped(a ?? b)
  );
  return `${AT_STEP}${say}`;
}
