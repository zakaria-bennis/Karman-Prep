import "server-only";
/*
 * Which of our records still have a sign-in. A deleted sign-in keeps its record (clerk-sync.ts), so one email can be on
 * an old record and on the account its owner made since. Clerk is asked which one lives: what is bought for an email
 * goes to that account, and never to a closed one.
 */
import { clerkClient } from "@clerk/nextjs/server";
import { untypedAdmin } from "@/lib/school/db";
import { isDevAuthBypassActive } from "./dev-auth";

export interface LivingAccount {
  id: string;
  clerk_id: string;
  role: string | null;
}

/** The accounts of these that can still sign in, each with the addresses it has proved (lower case). Throws when
 *  Clerk could not be asked: nobody is taken for closed, or for living, on a guess. */
export async function livingOf(clerkIds: readonly string[]): Promise<Map<string, string[]>> {
  if (!clerkIds.length) return new Map();
  if (isDevAuthBypassActive()) {
    // the local stand-in accounts are not at Clerk: their records are all there is
    const { data, error } = await untypedAdmin()
      .from("users")
      .select("clerk_id, email")
      .in("clerk_id", [...clerkIds]);
    if (error) throw new Error(`the accounts: ${error.message}`);
    return new Map(
      ((data ?? []) as { clerk_id: string; email: string | null }[]).map((u) => [
        u.clerk_id,
        u.email ? [u.email.toLowerCase()] : [],
      ])
    );
  }
  const { data } = await (
    await clerkClient()
  ).users.getUserList({ userId: [...clerkIds], limit: 100 });
  return new Map(
    data.map((u) => [
      u.id,
      u.emailAddresses
        .filter((e) => e.verification?.status === "verified")
        .map((e) => e.emailAddress.toLowerCase()),
    ])
  );
}

/** The living account an email belongs to, or null: the one that has proved the address before one that only carries
 *  it, then the newest. */
export async function livingAccount(email: string): Promise<LivingAccount | null> {
  const address = email.trim().toLowerCase();
  if (!address) return null;
  const { data, error } = await untypedAdmin()
    .from("users")
    .select("id, clerk_id, role")
    .eq("email", address)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(`the account: ${error.message}`);
  const rows = (data ?? []) as LivingAccount[];
  const living = await livingOf(rows.map((r) => r.clerk_id));
  const here = rows.filter((r) => living.has(r.clerk_id));
  return here.find((r) => living.get(r.clerk_id)!.includes(address)) ?? here[0] ?? null;
}
