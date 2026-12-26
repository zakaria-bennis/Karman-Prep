/*
 * The link that stops an email with no sign-in. It names the account and which email, signed with the
 * server's own secret, so nobody can stop another family's. Pure but for the secret, which callers pass.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const EMAIL_KINDS = [
  "student-daily",
  "parent-daily",
  "session-reminder",
  "updates",
] as const;
export type EmailKind = (typeof EMAIL_KINDS)[number];

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const sign = (kind: EmailKind, userId: string, secret: string) =>
  createHmac("sha256", secret).update(`stop-email:${kind}:${userId}`).digest("base64url");

export function stopLink(site: string, kind: EmailKind, userId: string, secret: string): string {
  const q = new URLSearchParams({ k: kind, u: userId, s: sign(kind, userId, secret) });
  return `${site}/api/email/stop?${q}`;
}

/** Whose email the link stops, or null when it is not one of ours. */
export function readStopLink(
  q: URLSearchParams,
  secret: string | undefined
): { kind: EmailKind; userId: string } | null {
  const [k, userId, s] = [q.get("k"), q.get("u") ?? "", q.get("s") ?? ""];
  const kind = EMAIL_KINDS.find((x) => x === k);
  if (!secret || !kind || !UUID.test(userId)) return null;
  const [given, right] = [Buffer.from(s), Buffer.from(sign(kind, userId, secret))];
  return given.length === right.length && timingSafeEqual(given, right) ? { kind, userId } : null;
}

/** So Gmail and Apple Mail show their own Unsubscribe button (RFC 8058). */
export const stopHeaders = (link: string) => ({
  "List-Unsubscribe": `<${link}>`,
  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
});
