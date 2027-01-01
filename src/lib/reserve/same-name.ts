import { plainName } from "@/lib/marketing/lead-rules";

/** A first name as it is compared: two ways of typing it are one. */
export const sameName = (name: string | null) =>
  plainName(name ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

/** Two typed names that mean one student of a family. Some type the whole name where the first is asked for, so
 *  "Tessa Lindgren" is Tessa (2027-01-01: a second seat was sold for the same child that way). */
export function sameStudent(a: string | null, b: string | null): boolean {
  const [x, y] = [sameName(a), sameName(b)];
  return !!x && !!y && (x === y || x.startsWith(`${y} `) || y.startsWith(`${x} `));
}
