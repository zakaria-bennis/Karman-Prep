// The checks every marketing form uses, on the visitor's screen (as a field is left) and again on the
// server (lead-actions.ts), so both say the same thing. Messages are in site-copy.ts ("form error ...").

/** name@domain.tld, no spaces. */
export function okEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) && v.trim().length <= 254;
}

/** A phone number: ten to fifteen digits, with the usual spaces, dots, dashes, brackets and a leading +. */
export function okPhone(v: string): boolean {
  const s = v.trim();
  const digits = s.replace(/\D/g, "");
  if (!/^\+?[\d\s().-]+$/.test(s) || digits.length < 10 || digits.length > 15) return false;
  // one digit over and over is nobody's; an American number's area code starts with 2 to 9
  if (/^(\d)\1+$/.test(digits)) return false;
  const american = /^1?(\d{10})$/.exec(digits)?.[1];
  return !american || (s.startsWith("+") && digits.length === 10) || /^[2-9]/.test(american);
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

/** A call time as the form sends it: "2026-11-19 5:15 pm". Calls start on the quarter hour (founder,
 *  2026-11-25). */
export function okSlot(v: string): boolean {
  return /^\d{4}-\d{2}-\d{2} (1[0-2]|[1-9]):(00|15|30|45) (am|pm)$/.test(v);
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

/** Whether a name holds a web address, which letters and full stops alone can spell: "freya.com", "www.freya". An
 *  initial or a saint's name is none ("J.R.", "St.John"). */
export function namesLink(v: string): boolean {
  return (
    /(^|[^\p{L}])www\./iu.test(v) ||
    /\p{L}{2}\.\p{Ll}{2}/u.test(v) ||
    /\p{L}{2}\.(com|net|org|info|co|io|me|app|ai|gg|tv|ly|xyz|site|link|edu|gov|us|uk)(?!\p{L})/iu.test(
      v
    )
  );
}

/** A name as it is typed: anything a name cannot hold is dropped at once. */
export function cleanName(v: string): string {
  return plainName(v)
    .replace(/[^\p{L}\p{M}' .-]/gu, "")
    .replace(/^[' .-]*?(?='?(?:\p{L}|$))/u, "");
}

/** A call slot that can really be booked: its date is today or later (a day of slack for time zones), no
 *  more than `days` ahead, and its hour is one the calendar offers (8 am to 11:45 pm Central). */
export function slotInWindow(v: string, now = new Date(), days = 32): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{1,2}):(?:00|15|30|45) (am|pm)$/.exec(v);
  if (!m) return false;
  const day = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const hour = (Number(m[4]) % 12) + (m[5] === "pm" ? 12 : 0);
  const from = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 864e5;
  return day >= from && day <= from + (days + 1) * 864e5 && hour >= 8 && hour <= 23;
}

/** An SAT or PSAT total: a multiple of 10 from `lo` to 1600. */
export function okScore(v: string, lo: number): boolean {
  const s = v.trim();
  if (!/^\d{3,4}$/.test(s)) return false;
  const n = Number(s);
  return n >= lo && n <= 1600 && n % 10 === 0;
}

export type LeadForm = "call";
