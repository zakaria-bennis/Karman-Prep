/*
 * The link a student sends their parent to pay for Pro (/join/pay/<token>). It names the student and is
 * signed with the server's own secret, so nobody can make one for another student. It opens the offer and
 * nothing of the student's work, and paying through it can only give that student a plan, so it does not
 * expire. Pure but for the secret, which callers pass.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** The student's 16 bytes, then half of the signature: 22 characters each. */
const TOKEN = /^([A-Za-z0-9_-]{22})([A-Za-z0-9_-]{22})$/;

const sign = (studentId: string, secret: string) =>
  createHmac("sha256", secret)
    .update(`pay-for-student:${studentId}`)
    .digest()
    .subarray(0, 16)
    .toString("base64url");

/** The token for one student (users.id), or null without a secret or for a made-up id. */
export function payToken(studentId: string, secret: string | undefined): string | null {
  if (!secret || !UUID.test(studentId)) return null;
  const id = studentId.toLowerCase();
  return Buffer.from(id.replace(/-/g, ""), "hex").toString("base64url") + sign(id, secret);
}

export const payPath = (token: string) => `/join/pay/${token}`;

/** Whose plan the link pays for (users.id), or null when it is not one of ours. */
export function readPayToken(token: string, secret: string | undefined): string | null {
  const parts = TOKEN.exec(token);
  if (!secret || !parts) return null;
  const hex = Buffer.from(parts[1], "base64url").toString("hex");
  const id = hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  const [given, right] = [Buffer.from(parts[2]), Buffer.from(sign(id, secret))];
  return given.length === right.length && timingSafeEqual(given, right) ? id : null;
}
