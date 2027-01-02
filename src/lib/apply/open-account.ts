import "server-only";
// An accepted applicant opens their tutor account from the link in the email (/join/teach). It goes by the account's
// own verified email, never by anything in the address, so a passed-on link opens nothing. It works once, for 30 days
// from the day they were accepted.
import { clerkClient } from "@clerk/nextjs/server";
import { verifiedPrimaryEmail } from "@/lib/auth/account-email";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { welcomeTeam } from "@/lib/mail/welcome-team";
import { later } from "@/lib/reserve/notify";
import { exactly } from "@/lib/db/exact-email";
import { untypedAdmin } from "@/lib/school/db";

export const OPEN_DAYS = 30;

export type Opening =
  /** They can press the button. */
  | "ready"
  /** It is a tutor's account already. */
  | "tutor"
  /** No accepted application for this email, or its time is over. */
  | "none"
  /** A parent's account, a school's, an outside tutor's, or one with a plan: a person sorts it out. */
  | "taken";

/** Null when it is not verified. A read that fails throws: it is no reason to say the email is the wrong one. */
const emailOf = async (clerkId: string): Promise<string | null> =>
  verifiedPrimaryEmail(await (await clerkClient()).users.getUser(clerkId));

const since = (now: Date) => new Date(now.getTime() - OPEN_DAYS * 86_400_000).toISOString();

async function look(clerkId: string, now: Date) {
  const db = untypedAdmin();
  const { data: me, error } = await db
    .from("users")
    .select("id, role")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (error) throw new Error(`open account: ${error.message}`);
  // no record yet: straight from sign-up. The button makes it, not the look: someone here with the wrong email would
  // be a student from then on
  if (me?.role === "tutor") return { state: "tutor" as Opening };
  const email = await emailOf(clerkId);
  if (!email) return { state: "none" as Opening };
  const { data: app, error: appError } = await db
    .from("tutor_applications")
    .select("id")
    .eq("status", "accepted")
    .is("account_opened_at", null)
    .gt("decided_at", since(now))
    .ilike("email", exactly(email))
    .order("decided_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (appError) throw new Error(`open account: ${appError.message}`);
  if (!app) return { state: "none" as Opening };
  const head = { count: "exact" as const, head: true };
  const [subs, grants, school] = await Promise.all([
    db
      .from("subscriptions")
      .select("user_id", head)
      .eq("user_id", clerkId)
      .in("status", ["active", "trialing", "past_due", "paused", "unpaid"]),
    db.from("plan_grants").select("user_id", head).eq("user_id", clerkId).is("revoked_at", null),
    me
      ? db.from("school_members").select("user_id", head).eq("user_id", me.id)
      : { count: 0, error: null },
  ]);
  const failed = subs.error ?? grants.error ?? school.error;
  if (failed) throw new Error(`open account: ${failed.message}`);
  const taken = (!!me && me.role !== "student") || !!(subs.count || grants.count || school.count);
  return { state: (taken ? "taken" : "ready") as Opening, userId: me?.id, applicationId: app.id };
}

export const openingFor = async (clerkId: string, now = new Date()): Promise<Opening> =>
  (await look(clerkId, now)).state;

/** They pressed the button. The application is used up first, so it opens one account at most. */
export async function openTutorAccount(clerkId: string, now = new Date()): Promise<Opening> {
  const { state, userId: known, applicationId } = await look(clerkId, now);
  if (state !== "ready") return state;
  const userId = known ?? (await ensureUserRow(clerkId));
  if (!userId) throw new Error("open account: no record was made");
  const db = untypedAdmin();
  const { data: used, error } = await db
    .from("tutor_applications")
    .update({ account_opened_at: now.toISOString(), account_user_id: userId })
    .eq("id", applicationId)
    .eq("status", "accepted")
    .is("account_opened_at", null)
    .select("id");
  if (error) throw new Error(`open account: ${error.message}`);
  if (used?.length !== 1) return "none";
  const { data: made, error: roleError } = await db
    .from("users")
    .update({ role: "tutor" })
    .eq("id", userId)
    .eq("role", "student")
    .select("id");
  if (roleError || made?.length !== 1) {
    // given back, so the next press can try again
    await db
      .from("tutor_applications")
      .update({ account_opened_at: null, account_user_id: null })
      .eq("id", applicationId);
    throw new Error(`open account: ${roleError?.message ?? "the role did not change"}`);
  }
  await later(() => welcomeTeam(userId));
  return "tutor";
}
