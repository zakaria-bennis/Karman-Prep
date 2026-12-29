// A question's words on one line of an admin list, ready for MathText: its formulas are drawn, never cut in
// half (the list cuts the line itself, by CSS) and never on a line of their own.
export const stemLine = (text: string | null | undefined): string =>
  (text ?? "")
    .replace(/\s+/g, " ")
    .replaceAll("$$", () => "$")
    .trim();

/** A value read off a figure ("30^\\circ", "x"): a value written in math code is marked as math. */
export const asMath = (value: string): string =>
  value.includes("\\") && !value.includes("$") && !value.includes("\\(") ? `$${value}$` : value;
