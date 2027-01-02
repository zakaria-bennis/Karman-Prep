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

/** What one search may take of a request's address. Each letter stands there with all its accents, in three columns, and
 *  an address past about 8,000 letters is refused, which once read as "People didn't load" for ever. */
const ROOM = 5000;

/** The words of a search, folded: as many as fit, which is more than it takes to find anyone. */
export function nameWords(q: string): string[] {
  const words: string[] = [];
  let room = ROOM;
  for (const typed of foldName(q).split(/\s+/).filter(Boolean)) {
    let word = "";
    for (const c of typed) {
      const next = encodeURIComponent(nameFilter(word + c)).length;
      if (next > room) break;
      word += c;
    }
    if (!word) break;
    words.push(word);
    room -= encodeURIComponent(nameFilter(word)).length;
    if (word !== typed) break;
  }
  return words;
}

/** One `or` filter: the word is in one of these columns. */
export function filterIn(columns: readonly string[], word: string): string {
  const pattern = namePattern(word);
  return columns.map((c) => `${c}.imatch."${pattern}"`).join(",");
}

/** The same for a person: in the first name, the last name or the email. */
export const nameFilter = (word: string) => filterIn(["first_name", "last_name", "email"], word);
