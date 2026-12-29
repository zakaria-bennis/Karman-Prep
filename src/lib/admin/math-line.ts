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

/** A corner as the figure's reader named it: its letter, or its place on the picture where it has none. */
type Corner = string | { label?: string | null; x?: number | null; y?: number | null } | null;
const corner = (c: Corner | undefined): string =>
  c && typeof c === "object" ? c.label || `(${c.x ?? "?"}, ${c.y ?? "?"})` : c || "?";

/** What a mark on a figure stands at: a corner ("A"), or a side by its corners ("AB", "(40, 355) to (400, 355)"). */
export const placeOf = (at: Corner | Corner[] | undefined): string => {
  if (!Array.isArray(at)) return corner(at);
  const names = at.map(corner);
  return names.join(names.some((n) => n.startsWith("(")) ? " to " : "");
};
