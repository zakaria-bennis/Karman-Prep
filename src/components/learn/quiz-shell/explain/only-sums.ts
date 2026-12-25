import type { Guide } from "@/lib/explanations/guide";

/** "The same value as the first line" speaks of a row the student typed, not of a line that is drawn. */
const TYPED_ROW = /\b(?:in|on|as) (?:one|the (?:same|next|first|second|third|last)) line\b/gi;

const DRAWN = /\b(?:graph|curve|parabola|line)\b/i;

/** Nothing of it is a graph: the lines are arithmetic, or a function and then its value at a number
 *  ("f(x) = ...", "f(2)"), and only those values are read. */
export const onlySums = (lines: Guide["calculator"]) =>
  lines.every((l) => {
    if (l.table || l.point || DRAWN.test(l.why.replace(TYPED_ROW, ""))) return false;
    const named = (l.line ?? "").replace(/^[a-z]\(x\)=.*$/, "");
    return !/[xy]/.test(named.replace(/\\[a-z]+/gi, ""));
  });
