import "server-only";
// The keys to an application. A browser holds a long random one in a cookie no script can read, and the database only
// its hash. The link to a laptop is another, in the part of the address after the #, which a browser never sends
// anywhere: it is in no log, no search engine, no visit record and no other site's referrer. The link in an email is the
// application's own id under our seal.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { visitorSecret } from "@/lib/site-ask/limit";
import { LINK_DAYS } from "./rules";
import { TOKEN } from "./token-shape";

export const COOKIE = "karman_teach";
/** 144 bits. */
export const newToken = () => randomBytes(18).toString("base64url");
export { TOKEN };
export const hashOf = (token: string) => createHash("sha256").update(token).digest("hex");

export async function heldHash(): Promise<string | null> {
  const held = (await cookies()).get(COOKIE)?.value;
  return held && TOKEN.test(held) ? hashOf(held) : null;
}
export async function hold(token: string): Promise<void> {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 86_400,
  });
}
export const letGo = async () => void (await cookies()).delete(COOKIE);
export const linkUntil = (now = Date.now()) => new Date(now + LINK_DAYS * 86_400_000).toISOString();

const sealed = (label: string, what: string) => {
  const secret = visitorSecret();
  if (!secret) throw new Error("apply: no secret to sign with");
  return createHmac("sha256", secret).update(`apply-${label}:${what}`).digest("base64url");
};
const same = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** What stands after the # in an applicant's emails: it opens their own page (/teach/next) and nothing else. */
export const pageToken = (id: string) => `${id}.${sealed("page", id).slice(0, 27)}`;
export function readPageToken(token: string): string | null {
  const m = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{27})$/.exec(token);
  return m && same(sealed("page", m[1]).slice(0, 27), m[2]) ? m[1] : null;
}

const PASS_MINUTES = 30;
/** Opens one file for an admin who is signed in, for half an hour. */
export function filePass(fileId: string, now = Date.now()): string {
  const what = `${fileId}.${Math.floor(now / 1000) + PASS_MINUTES * 60}`;
  return `${what}.${sealed("file", what)}`;
}
export function readFilePass(pass: string, now = Date.now()): string | null {
  const m = /^(([0-9a-f-]{36})\.(\d{10}))\.([A-Za-z0-9_-]{43})$/.exec(pass);
  if (!m || !same(sealed("file", m[1]), m[4]) || Number(m[3]) * 1000 < now) return null;
  return m[2];
}
