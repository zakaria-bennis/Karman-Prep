import "server-only";
// Whether an account's own email, confirmed in Clerk, is the one that was typed. Our `users` row can hold an address
// nobody confirmed yet, so a typed email gives nobody a role or a student's work by that row alone.
import { clerkClient } from "@clerk/nextjs/server";
import { verifiedPrimaryEmail } from "./account-email";

/** Clerk not answering counts as no. */
export async function provenEmail(clerkId: string | null | undefined, email: string) {
  if (!clerkId) return false;
  try {
    const account = await (await clerkClient()).users.getUser(clerkId);
    return verifiedPrimaryEmail(account)?.trim().toLowerCase() === email.trim().toLowerCase();
  } catch {
    return false;
  }
}

export const notProven = (email: string) =>
  `The email ${email} is not confirmed on that account yet, or we could not check it. Ask them to sign in and confirm it, then try again.`;
