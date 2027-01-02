// Who is reserving a seat: the signed-in account, with what it already knows, so the form asks for
// nothing twice (founder, 2026-11-25). Server only.
import { currentUser } from "@clerk/nextjs/server";
import { accountEmail } from "@/lib/auth/account-email";
import { safeAuth } from "@/lib/auth/dev-auth";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { untypedAdmin } from "@/lib/school/db";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { parentUnused } from "@/lib/parent/back-to-student";
import { STAFF_ROLES } from "@/lib/checkout/staff-roles";
import type { Buyer } from "./service";

export interface BuyerProfile extends Buyer {
  /** A parent account reserves as the parent; a student account that has been used reserves as the
   *  student; a brand-new account is asked. */
  who: "parent" | "student" | null;
  firstName: string;
  fullName: string;
  /** The SAT the account already said it is taking, YYYY-MM-DD. */
  satDate: string;
  goal: string;
  /** A tutor's or a teacher's account: a seat is never theirs. */
  staff: boolean;
  /** An admin viewing the site as this account: they may look, and nothing is saved for them. */
  viewing: boolean;
}

/** The signed-in account's id and email, or null when nobody is signed in. */
export async function reserveBuyer(): Promise<Buyer | null> {
  const me = await reserveProfile();
  return me ? { clerkId: me.clerkId, email: me.email } : null;
}

/** The account a call on the form acts for: signed in as itself, never an admin viewing as someone, and never a
 *  tutor or a teacher (the page says why). */
export async function reservingAccount(): Promise<Buyer | null> {
  const me = await reserveProfile();
  return me && !me.viewing && !me.staff ? { clerkId: me.clerkId, email: me.email } : null;
}

/** `record`: make a new account's record. A page that only fills in a name leaves it: nobody was asked yet whether they
 *  are the student. */
export async function reserveProfile({ record = true } = {}): Promise<BuyerProfile | null> {
  const { userId } = await safeAuth();
  if (!userId) return null;
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  if (record) await ensureUserRow(clerkId);
  const { data } = await untypedAdmin()
    .from("users")
    .select(
      "email, role, first_name, last_name, sat_test_date, goal_sat_score, onboarding_completed_at"
    )
    .eq("clerk_id", clerkId)
    .maybeSingle();
  let email = (data?.email as string | undefined) ?? "";
  let first = (data?.first_name as string | undefined) ?? "";
  let last = (data?.last_name as string | undefined) ?? "";
  if (!email || !first) {
    try {
      const clerk = await currentUser();
      if (clerk?.id === clerkId) {
        email ||= accountEmail(clerk);
        first ||= clerk.firstName ?? "";
        last ||= clerk.lastName ?? "";
      }
    } catch {
      // the local stand-in account has no Clerk session: the record is all there is
    }
  }
  if (!email) return null;
  const role = data?.role as string | undefined;
  return {
    clerkId,
    email,
    who:
      // a parent's account nothing hangs on yet may be a student who tapped the wrong card: asked again
      role === "parent"
        ? (await parentUnused(clerkId).catch(() => false))
          ? null
          : "parent"
        : role === "student" && data?.onboarding_completed_at
          ? "student"
          : null,
    firstName: first,
    fullName: [first, last].filter(Boolean).join(" "),
    satDate: (data?.sat_test_date as string | null) ?? "",
    goal: data?.goal_sat_score ? String(data.goal_sat_score) : "",
    staff: STAFF_ROLES.has(role ?? ""),
    viewing: isImpersonating,
  };
}
