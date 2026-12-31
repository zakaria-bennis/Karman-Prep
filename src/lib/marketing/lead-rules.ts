// The checks every marketing form uses, on the visitor's screen (as a field is left) and again on the
// server (call-actions.ts), so both say the same thing. Messages are in site-copy.ts ("form error ...").

/** name@domain.tld, no spaces. */
export function okEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) && v.trim().length <= 254;
}

/** A phone number: ten to fifteen digits, with the usual spaces, dots, dashes, brackets and a leading +. */
export function okPhone(v: string): boolean {
  const s = v.trim();
  const digits = s.replace(/\D/g, "").length;
  return /^\+?[\d\s().-]+$/.test(s) && digits >= 10 && digits <= 15;
}

/** A phone number as it is typed, or as a phone or a payment provider holds it ("+15125550142"):
 *  (512) 555-0142, or + and digits for a number abroad. "" stays "". */
export function formatPhone(v: string): string {
  const all = v.replace(/\D/g, "");
  if (v.trim().startsWith("+") && !/^1\d{10}$/.test(all)) return `+${all.slice(0, 15)}`;
  const d = all.replace(/^1(?=\d{10})/, "").slice(0, 10);
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

/** The same number as a payment provider wants it: + and digits, a ten-digit number taken as American. */
export function dialPhone(v: string): string {
  const d = v.replace(/\D/g, "");
  return v.trim().startsWith("+") || d.length !== 10 ? `+${d}` : `+1${d}`;
}

/** A name with its apostrophes and hyphens as the plain ' and -. An iPhone types O’Neil with a curly one,
 *  text pasted from elsewhere brings other hyphens, and Hebrew and Armenian have signs of their own: each is
 *  turned into the plain sign, never dropped, so one name is always written, saved and searched one way. */
export function plainName(v: string): string {
  return v
    .replace(/[\u2018\u2019\u201A\u201B\u2032\u2035\u00B4\u0060\uA78B\uA78C\uFF07\u05F3]/g, "'")
    .replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D\u05BE\u058A]/g, "-");
}

/** A name the server was sent, ready to save: plain signs, on one line, with no invisible characters. */
export function savedName(v: string): string {
  return plainName(v)
    .replace(/\p{Cf}/gu, "")
    .replace(/\p{C}/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** A person's name: letters in any alphabet, with spaces, hyphens, apostrophes and full stops between them.
 *  It may open with an apostrophe ('t Hooft). No digits and no other symbols. */
export function okName(v: string): boolean {
  return /^'?\p{L}[\p{L}\p{M}' .-]*$/u.test(plainName(v).trim());
}

/** A name as it is typed: anything a name cannot hold is dropped at once. */
export function cleanName(v: string): string {
  return plainName(v)
    .replace(/[^\p{L}\p{M}' .-]/gu, "")
    .replace(/^[' .-]*?(?='?(?:\p{L}|$))/u, "");
}

/** An SAT or PSAT total: a multiple of 10 from `lo` to 1600. */
export function okScore(v: string, lo: number): boolean {
  const s = v.trim();
  if (!/^\d{3,4}$/.test(s)) return false;
  const n = Number(s);
  return n >= lo && n <= 1600 && n % 10 === 0;
}
