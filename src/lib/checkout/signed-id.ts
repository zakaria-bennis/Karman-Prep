/*
 * A link that names one record and is signed with the server's own secret, so nobody can make one for another
 * record and nothing about it has to be kept: 16 bytes of id, then half of an HMAC-SHA256 over the id and what
 * the link is for. A link made for one purpose never opens another. Pure but for the secret callers pass.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const TOKEN = /^([A-Za-z0-9_-]{22})([A-Za-z0-9_-]{22})$/;
type Purpose = "pay-for-student" | "private-order" | "private-hours";

const sign = (purpose: Purpose, id: string, secret: string) =>
  createHmac("sha256", secret)
    .update(`${purpose}:${id}`)
    .digest()
    .subarray(0, 16)
    .toString("base64url");

/** Null without a secret or for a made-up id. */
export function signId(purpose: Purpose, given: string, secret: string | undefined): string | null {
  if (!secret || !UUID.test(given)) return null;
  const id = given.toLowerCase();
  return Buffer.from(id.replace(/-/g, ""), "hex").toString("base64url") + sign(purpose, id, secret);
}

/** The id it names, or null when it is not one of ours. */
export function readSignedId(
  purpose: Purpose,
  token: string,
  secret: string | undefined
): string | null {
  const parts = TOKEN.exec(token);
  if (!secret || !parts) return null;
  const hex = Buffer.from(parts[1], "base64url").toString("hex");
  const id = hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  const [given, right] = [Buffer.from(parts[2]), Buffer.from(sign(purpose, id, secret))];
  return given.length === right.length && timingSafeEqual(given, right) ? id : null;
}
