import { closedAccount } from "@/lib/mail/stops";
import { stopSessionReminders } from "@/lib/session-reminders/settings";
import { stopStudentEmail } from "@/lib/student-email/settings";
import { dropTermChange } from "@/lib/portal/next-term";
import { tellDeleted, whoToTell } from "@/lib/account/deleted-told";
import "server-only";
// What Clerk tells us about an account after sign-up (/api/webhooks/clerk): a new email or name, and a deleted
// account. Throws when our database or Stripe could not be written, so Clerk sends the event again.
import { clerkClient } from "@clerk/nextjs/server";
import { isErased } from "@/lib/account/erased";
import { alertUntilSent } from "@/lib/billing/alerts";
import { stripe } from "@/lib/integrations/stripe/client";
import { closeParentInvites } from "@/lib/parent/closed";
import { SUBSCRIPTION_PLAN_IDS } from "@/lib/plans/catalog";
import { untypedAdmin } from "@/lib/school/db";
import { onlySchoolAdmin } from "@/lib/school/only-admin";
import { createAdminClient } from "@/lib/supabase/server";
import { accountName } from "@/lib/moderation/names";
import { appUrl } from "@/lib/reserve/notify";
import { disconnectCalendar } from "@/lib/tutor-calendar/connection";
import { verifiedPrimaryEmail } from "./account-email";

/** The account as Clerk has it now, not as the event says: events can arrive late or out of order. Only an
 *  email Clerk has verified replaces ours, since bills and school invites trust it. */
export async function syncClerkUser(clerkId: string): Promise<void> {
  const clerk = await (await clerkClient()).users.getUser(clerkId).catch((e: unknown) => {
    if ((e as { status?: number })?.status === 404) return null; // deleted since: its own event says so
    throw e;
  });
  if (!clerk) return;
  const email = verifiedPrimaryEmail(clerk);
  // a name we would not save ourselves leaves the one we have
  const [first, last] = [accountName(clerk.firstName), accountName(clerk.lastName)];
  const { error } = await createAdminClient()
    .from("users")
    .update({
      ...(email ? { email } : {}),
      ...(first ? { first_name: first } : {}),
      ...(last ? { last_name: last } : {}),
    })
    .eq("clerk_id", clerkId)
    // someone whose record was erased stays erased, even while their sign-in still stands
    .is("erased_at", null);
  if (error) throw new Error(`clerk sync: ${error.message}`);
}

/** The account is gone, so nobody can sign in to cancel: its monthly plan is set to end, never to renew. Its
 *  record and work stay until the founder deletes them (Admin, People), and the founder is told. A Cohort or a package is only
 *  named: money may still be owed on it, either way. */
export async function closeClerkUser(clerkId: string): Promise<void> {
  const db = createAdminClient();
  const [{ data: user, error: userError }, { data: plans, error }] = await Promise.all([
    db.from("users").select("id, role, email").eq("clerk_id", clerkId).maybeSingle(),
    db
      .from("subscriptions")
      .select("plan_id, stripe_subscription_id, cancel_at_period_end")
      .eq("user_id", clerkId)
      .in("status", ["active", "trialing", "past_due", "paused", "unpaid"]),
  ]);
  if (userError ?? error) throw new Error(`clerk delete: ${(userError ?? error)!.message}`);
  // deleted from Admin, which does all of this itself
  if (!user || isErased(user.email)) return;
  // the money first: nothing that fails below leaves a plan renewing. One Stripe did not take is thrown at the end, once
  // the rest is done, and Clerk sends this again
  const renews = new Set<string>(SUBSCRIPTION_PLAN_IDS);
  const ended: string[] = [];
  const left: string[] = [];
  let unended: unknown = null;
  try {
    for (const p of plans ?? []) {
      if (!renews.has(p.plan_id) || !p.stripe_subscription_id.startsWith("sub_")) {
        left.push(p.plan_id);
        continue;
      }
      if (!p.cancel_at_period_end) {
        // Stripe ends no plan with a change of length waiting on it
        await dropTermChange(await stripe.subscriptions.retrieve(p.stripe_subscription_id));
        await stripe.subscriptions.update(p.stripe_subscription_id, { cancel_at_period_end: true });
      }
      ended.push(p.plan_id);
    }
  } catch (e) {
    unended = e;
  }
  // a tutor's own calendar: the next two-minute job takes it out and gives the permission back
  if (user.role === "affiliate_tutor") await disconnectCalendar(user.id);
  // its private calendar address stops answering: it needs no sign-in, so it would outlive the account
  const { error: feedError } = await db
    .from("calendar_feed_tokens")
    .delete()
    .eq("user_id", user.id);
  if (feedError) throw new Error(`clerk delete: ${feedError.message}`);
  // a parent who left is no one's parent here: the emails about a student go by these links
  const { data: unlinked, error: linkError } = await db
    .from("parent_student_links")
    .delete()
    .eq("parent_user_id", user.id)
    .select("student_user_id");
  if (linkError) throw new Error(`clerk delete: ${linkError.message}`);
  await closeParentInvites(user.id);
  // a student who left is nobody's child here: the parent's portal went on with "No practice" and plans to buy for
  // them. Whoever pays keeps the child, for the card and the invoices, and is told (deleted-told.ts)
  const told = await whoToTell(user.id);
  if (told) {
    const gone = db.from("parent_student_links").delete().eq("student_user_id", user.id);
    const pay = told.payers.map((p) => p.id);
    const { error: childError } = await (pay.length
      ? gone.not("parent_user_id", "in", `(${pay.join(",")})`)
      : gone);
    if (childError) throw new Error(`clerk delete: ${childError.message}`);
  }
  // nor does any email go out to an account that is gone
  await Promise.all([
    closedAccount(user.id),
    stopStudentEmail(user.id),
    stopSessionReminders(user.id),
  ]);
  const noAdmin = await onlySchoolAdmin(untypedAdmin(), user.id);
  if (unended) throw unended;
  await alertUntilSent(`clerk-deleted:${clerkId}`, "account-deleted", {
    subject: `An account was deleted (${user.role ?? "student"})`,
    lines: [
      "Someone deleted their sign-in, so they can no longer open Karman.",
      ended.length
        ? `Set to end and never renew: ${ended.join(", ")}.`
        : "They had no plan that renews.",
      ...(left.length ? [`Still open, for you to decide: ${left.join(", ")}.`] : []),
      ...(noAdmin
        ? [
            "They were their school's only admin, so nobody can run that school now. It needs a new admin.",
          ]
        : []),
      // by the role too: when Clerk sends this again, the links are already gone
      ...(unlinked?.length || user.role === "parent"
        ? ["As a parent, they are no longer connected to any student."]
        : []),
      `Their record and work are still here. To delete them: Admin, People, ${appUrl()}/admin/people/${user.id}`,
    ],
  });
  await tellDeleted(told, left.length > 0);
}
