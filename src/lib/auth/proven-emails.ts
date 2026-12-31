import "server-only";
/*
 * The addresses the signed-in person has proved are theirs. What somebody typed (an order's payer, a call's booker)
 * is only ever matched to an account by one of these, never by an address the account merely carries.
 */
import { currentUser } from "@clerk/nextjs/server";
import { untypedAdmin } from "@/lib/school/db";
import { isDevAuthBypassActive } from "./dev-auth";

/** Lower case; empty when none is proved, or when it is not this account that is signed in. Throws when it could
 *  not be asked. */
export async function provenEmails(clerkId: string): Promise<string[]> {
  if (isDevAuthBypassActive()) {
    // the local stand-in account has no Clerk session: its record is all there is
    const { data, error } = await untypedAdmin()
      .from("users")
      .select("email")
      .eq("clerk_id", clerkId)
      .maybeSingle();
    if (error) throw new Error(`the account: ${error.message}`);
    return data?.email ? [String(data.email).toLowerCase()] : [];
  }
  const me = await currentUser();
  if (me?.id !== clerkId) return [];
  return me.emailAddresses
    .filter((e) => e.verification?.status === "verified")
    .map((e) => e.emailAddress.toLowerCase());
}

/** The same for a page that can do without: none when it could not be asked, so only the account itself is matched. */
export const provenOrNone = (clerkId: string): Promise<string[]> =>
  provenEmails(clerkId).catch((e) => {
    console.error("[auth] the proved addresses could not be read", e);
    return [];
  });
