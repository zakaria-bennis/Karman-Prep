/*
 * A school's dates in words, how much of its time is left, and the codes its classes are joined with. A
 * school's time is a last day the founder sets: its first year is free, then he sends an invoice and marks it
 * paid.
 */
export function formatLongDate(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Join codes: six letters and digits without look-alikes (no I, O, 0 or 1). */
export const JOIN_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const JOIN_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

export function makeJoinCode(random: (n: number) => Uint8Array = defaultRandom): string {
  const bytes = random(6);
  let code = "";
  for (const b of bytes) code += JOIN_CODE_ALPHABET[b % JOIN_CODE_ALPHABET.length];
  return code;
}

function defaultRandom(n: number): Uint8Array {
  const bytes = new Uint8Array(n);
  crypto.getRandomValues(bytes);
  return bytes;
}

/** Codes are typed by hand: accept lower case, spaces and dashes. */
export function normalizeJoinCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, "");
}

/** How much of the school's time is left on a given day: whole days to its last one (never below 0) and that
 *  as a share of a year, for its ring. */
export function timeLeft(until: string, now: Date = new Date()): { days: number; share: number } {
  const end = Date.parse(`${until.slice(0, 10)}T00:00:00Z`);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const days = Number.isFinite(end) ? Math.max(0, Math.round((end - today) / 86_400_000)) : 0;
  return { days, share: Math.min(1, days / 365) };
}

/** Where a school stands today: in its free time, paid for, past its last day, or closed by the founder. */
export type Standing = "free" | "paid" | "over" | "closed";
export function standingOf(
  school: { until: string; paidAt: string | null; closedAt: string | null },
  today: string
): Standing {
  if (school.closedAt) return "closed";
  if (school.until.slice(0, 10) < today) return "over";
  return school.paidAt ? "paid" : "free";
}
