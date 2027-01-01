import "server-only";
/*
 * The mark on a browser a parent paid in, signed out, from their student's link (parent-pay.ts). The paid page shows
 * the payment, the card and cancelling only where this mark is, or to the link in the payer's emails.
 */
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";

const NAME = "kp_payer";
const DAYS = 400;

export const heldPayer = async (): Promise<string | null> =>
  (await cookies()).get(NAME)?.value ?? null;

/** The same mark for every payment made here. Only in a server action or a route: it sets the cookie. */
export async function holdPayer(): Promise<string> {
  const held = (await heldPayer()) ?? randomBytes(24).toString("base64url");
  (await cookies()).set(NAME, held, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/join/pay",
    maxAge: DAYS * 24 * 60 * 60,
  });
  return held;
}
