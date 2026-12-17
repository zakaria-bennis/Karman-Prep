// An admin only viewing as a tutor changes nothing (tutor review, 2026-12-09). Actions that act on
// the signed-in person's own record (their Stripe account, payouts, Cal.com connection, affiliate
// code) read the real sign-in, so while viewing they used to act on the ADMIN's own record. Each
// now asks this first and refuses, with tutorWriter's existing sentence (./access.ts).
import "server-only";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";

export const VIEWING = "You're viewing as this tutor, so nothing can be changed.";

/** Whether this signed-in person (their real Clerk id) is an admin viewing as someone else. */
export async function viewingAs(realClerkId: string): Promise<boolean> {
  return (await resolveEffectiveClerkId(realClerkId)).isImpersonating;
}
