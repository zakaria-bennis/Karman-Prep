/*
 * What both parent links share: a parent's link to their student (student-invites.ts) and a
 * student's invite to a parent (invites.ts). A link is a long random token; the database keeps only
 * its SHA-256. The limits that apply to both live here too. No database here, so it is tested alone.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;

/** 32 random bytes, base64url: 43 characters, about 2^256 possibilities. */
export const INVITE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Parents one student may be connected to, however they were connected. */
export const MAX_PARENTS_PER_STUDENT = 4;

export function newInviteToken(
  random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))
): string {
  const bytes = random(32);
  if (bytes.length !== 32) throw new Error("A link needs 32 random bytes.");
  return Buffer.from(bytes).toString("base64url");
}

/** What the database keeps instead of a token or a code: its SHA-256, in hex. */
export async function hashInviteToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Buffer.from(digest).toString("hex");
}

/** How many of these moments fall within the last `windowMs` before `now`. */
export function countSince(moments: string[], windowMs: number, now: Date): number {
  const from = now.getTime() - windowMs;
  return moments.filter((m) => new Date(m).getTime() > from).length;
}
