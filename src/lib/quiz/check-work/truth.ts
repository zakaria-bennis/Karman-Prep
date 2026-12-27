// What is true of a question, as the checker reads it: the math in its words, in its worked solution and in
// its choices. Pure.
import type { Truth } from "./check";

/** Every piece of math in a text: between $ signs or \( \). */
export const mathIn = (text: string): string[] =>
  [...text.matchAll(/\$([^$]+)\$|\\\((.+?)\\\)/g)].map((m) => (m[1] ?? m[2]).trim());

/** {1:these words} are only colored on the page. */
const uncolored = (s: string) => s.replace(/\{\d+:((?:[^{}]|\{[^{}]*\})*)\}/g, "$1");

/** A step's math as single lines: a system or a chain of cases is several. */
export const linesOf = (math: string): string[] =>
  uncolored(math)
    .replace(
      /\\begin\{(aligned|array|gathered|cases)\}(\{[^}]*\})?|\\end\{(aligned|array|gathered|cases)\}/g,
      ""
    )
    .split(/\\\\(?:\[[^\]]*\])?/)
    .flatMap((l) => l.split(/[,;]\s*\\;|\\quad|\\qquad/))
    .map((l) =>
      l
        .replace(/\\[()]|\\nobreak|&|\\[,;!]|\{\}/g, "")
        .replace(/\{([=<>])\}/g, "$1")
        .trim()
    )
    .filter(Boolean);

export type SolutionStep = { math?: string; say: string };

export const truthOf = (q: {
  text: string;
  choices: string[];
  steps: SolutionStep[];
}): Required<Truth> => ({
  givens: mathIn(q.text),
  solution: q.steps.flatMap((s) => (s.math ? linesOf(s.math) : [])),
  choices: q.choices.flatMap((c) => {
    const inside = mathIn(c);
    return inside.length ? inside : [c];
  }),
});
