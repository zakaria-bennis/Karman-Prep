import "server-only";
/* Who is asking about their own call (store.ts): the signed-in account and the addresses it has proved. */
import { provenEmails } from "@/lib/auth/proven-emails";
import { createAdminClient } from "@/lib/supabase/server";
import type { Caller } from "./store";

/** Null: the account has no record yet. Throws when it could not be read, so a call that is there is never said to
 *  be gone. */
export async function callerOf(clerkId: string): Promise<Caller | null> {
  const [{ data, error }, emails] = await Promise.all([
    createAdminClient().from("users").select("id").eq("clerk_id", clerkId).maybeSingle(),
    provenEmails(clerkId),
  ]);
  if (error) throw new Error(`the account: ${error.message}`);
  return data ? { userId: data.id, emails } : null;
}
