import type { Guide } from "@/lib/explanations/guide";

/** "The same value as the first line" speaks of a row the student typed, not of a line that is drawn. */
const TYPED_ROW = /\b(?:in|on|as) (?:one|the (?:same|next|first|second|third|last)) line\b/gi;

const DRAWN = /\b(?:graph|curve|parabola|line)\b/i;

const FUNCTION = /^[a-z]\(x\)=.*$/;

/** Nothing of it is a graph: the lines are arithmetic, or a function and then its value at a number
 *  ("f(x) = ...", "f(2)"), and only those values are read. Without a function nothing is drawn, whatever the words
 *  say ("line t" of a figure). */
export const onlySums = (lines: Guide["calculator"]) => {
  const draws = lines.some((l) => FUNCTION.test(l.line ?? ""));
  return lines.every((l) => {
    if (l.table || l.point || (draws && DRAWN.test(l.why.replace(TYPED_ROW, "")))) return false;
    const named = (l.line ?? "").replace(FUNCTION, "");
    return !/[xy]/.test(named.replace(/\\[a-z]+/gi, ""));
  });
};
