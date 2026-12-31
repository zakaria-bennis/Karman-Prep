// A new account's record in the `users` table, made the first time the account arrives somewhere that
// needs it (founder, 2026-11-13: a free account goes straight from sign-up to the student portal, so the
// record can no longer wait for the intake to create it). Never overwrites: an existing record, and its
// role, are left exactly as they are. Server only.
import { currentUser } from "@clerk/nextjs/server";
import { isErased } from "@/lib/account/erased";
import { accountName } from "@/lib/moderation/names";
import { createAdminClient } from "@/lib/supabase/server";
import { accountEmail, verifiedPrimaryEmail } from "./account-email";

/** The `users.id` for this Clerk account, creating a student record if there is none. Null if it could
 *  not be read or made, or was deleted (no Clerk session in this request, or the database refused). */
export async function ensureUserRow(clerkId: string): Promise<string | null> {
  const db = createAdminClient();
  const find = async () =>
    (await db.from("users").select("id, email").eq("clerk_id", clerkId).maybeSingle()).data;
  const existing = await find();
  if (existing) return isErased(existing.email) ? null : existing.id;
  let clerk: Awaited<ReturnType<typeof currentUser>> = null;
  try {
    clerk = await currentUser();
  } catch {
    return null; // the dev sign-in bypass has no Clerk session
  }
  if (!clerk || clerk.id !== clerkId) return null;
  const { error } = await db.from("users").upsert(
    {
      clerk_id: clerkId,
      email: accountEmail(clerk),
      role: "student",
      first_name: accountName(clerk.firstName),
      last_name: accountName(clerk.lastName),
      avatar_url: clerk.imageUrl || null,
    },
    { onConflict: "clerk_id", ignoreDuplicates: true }
  );
  if (error) {
    console.error("[ensure-user] could not create the record", error);
    return null;
  }
  const id = (await find())?.id ?? null;
  if (id) await waitingHours({ id, clerk_id: clerkId }, clerk);
  return id;
}

/** Private hours somebody bought for a new account's address wait for it (src/lib/private-orders). Called by whatever
 *  makes the record: here, or the end of the intake (api/auth/sync-user). Never throws. */
export async function waitingHours(
  account: { id: string; clerk_id: string },
  clerk: Parameters<typeof verifiedPrimaryEmail>[0]
): Promise<void> {
  const email = verifiedPrimaryEmail(clerk);
  if (!email) return;
  // called on the module: nothing a door was handed is checked in there, so the door scan
  // (security/doors) must not count its work as the door's own check
  const waiting = await import("@/lib/private-orders/join");
  await waiting.hoursForNewAccount(email, account);
}
