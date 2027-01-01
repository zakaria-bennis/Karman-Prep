// Finding a person by a name typed on any keyboard: "bjorn" finds Björn, "jose" finds José, and an
// apostrophe may be straight, curly or left out (the admin sweep, 2027-01-01).
import { plainName } from "@/lib/marketing/lead-rules";

/** Letters no accent can be taken off: they are letters of their own. */
const ALONE: Record<string, string> = { ø: "o", ł: "l", đ: "d", ı: "i", ß: "ss", æ: "ae", œ: "oe" };

/** Small letters, no accents, no apostrophes: how a typed word and a saved name are compared. */
export const foldName = (v: string) =>
  plainName(v)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[øłđıßæœ]/g, (c) => ALONE[c])
    .replace(/'/g, "");

/** The words of a search, folded, ten at most. */
export const nameWords = (q: string) => foldName(q).split(/\s+/).filter(Boolean).slice(0, 10);

/** Each plain letter with the letters it stands for, for a search the database does. */
const LIKE: Record<string, string> = {
  a: "aàáâãäåāăą",
  c: "cçćč",
  d: "dďđ",
  e: "eèéêëēėęě",
  g: "gğģ",
  i: "iìíîïīįı",
  l: "lłľļ",
  n: "nñńňņ",
  o: "oòóôõöøōő",
  r: "rřŕ",
  s: "sśšşș",
  t: "tťţț",
  u: "uùúûüūůűų",
  y: "yýÿ",
  z: "zźżž",
};
const APOSTROPHE = "['\u2019\u2018\u00B4\u0060]?";

/** What was typed, as a pattern for PostgREST's `imatch`: accents and apostrophes or not. */
export function namePattern(typed: string): string {
  const letters = [...foldName(typed)].map((c) =>
    LIKE[c] ? `[${LIKE[c]}]` : /[\p{L}\p{N}]/u.test(c) ? c : /["\\]/.test(c) ? "." : `[${c}]`
  );
  return letters
    .join(APOSTROPHE)
    .replace(/\[\^\]/g, ".")
    .replace(/\[\]\]/g, ".");
}

/** One `or` filter: the word is in one of these columns. */
export function filterIn(columns: readonly string[], word: string): string {
  const pattern = namePattern(word);
  return columns.map((c) => `${c}.imatch."${pattern}"`).join(",");
}

/** The same for a person: in the first name, the last name or the email. */
export const nameFilter = (word: string) => filterIn(["first_name", "last_name", "email"], word);
