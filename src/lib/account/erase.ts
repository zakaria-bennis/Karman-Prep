import "server-only";
// Deletes a student or a parent for good: their files, then every row about them (erase_person, the newest
// migration that defines it), then their sign-in. Payments stay, with no name on them, as the privacy page says. Each
// step can be run again, so a press that stopped half way is finished by the next one.
import { clerkClient } from "@clerk/nextjs/server";
import { pictureFolders } from "@/lib/chat/own-picture";
import { removeRecordings } from "@/lib/recordings/erase";
import { getPrivateFileStore, type StorageDriver } from "@/lib/scholarship/storage";
import { tellDeleted, whoToTell } from "./deleted-told";
import { removeReports } from "./erase-reports";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { onlySchoolAdmin } from "@/lib/school/only-admin";

/** Why it was not done, in words for the person who pressed. */
export class CannotErase extends Error {}

/** What is left of a guarantee claim's words and counts. A refused claim must keep a reason (the table's check). */
export const ERASED_CLAIM = { reason: "deleted", standing: {} };

const WHY: Record<string, string> = {
  not_found: "That person was not found.",
  role: "Only a student or a parent can be deleted here.",
  plan: "They have a plan that still charges. End it in Stripe first, so nobody keeps paying.",
  seat: "They are named as a parent on a seat with payments still to come. Wait for the last payment, or stop the payments in Stripe. Then delete them.",
  session: "They have a session coming up. Cancel it first, so their tutor knows.",
  claim: "They have a guarantee claim waiting. Decide it first.",
  school: "They are their school's only admin. Make someone else an admin first.",
};

async function erase(db: UntypedAdmin, userId: string, check: boolean) {
  const { error } = await db.rpc("erase_person", { p_user: userId, p_check: check });
  if (!error) return;
  const why = WHY[error.message.match(/erase_person: (\w+)/)?.[1] ?? ""];
  if (why) throw new CannotErase(why);
  throw new Error(`erase: ${error.message}`);
}

/** A Cohort or Private guarantee claim that waits is decided first, as Pro's is (erase_person asks for that one). */
async function claimWaiting(db: UntypedAdmin, clerkId: string): Promise<boolean> {
  const { data, error } = await db
    .from("guarantee_claims")
    .select("status")
    .eq("student_clerk_id", clerkId);
  if (error) throw new Error(`erase claims: ${error.message}`);
  return ((data ?? []) as { status: string }[]).some((c) => c.status === "submitted");
}

type Paid = { stripe_customer_id: string | null | undefined };

/** Their own plan, or the seat they hold as its student. */
async function ownPlan(db: UntypedAdmin, clerkId: string): Promise<boolean> {
  if (!process.env.STRIPE_SECRET_KEY) return false;
  const [subs, seats] = await Promise.all([
    db.from("subscriptions").select("stripe_customer_id").eq("user_id", clerkId),
    db.from("seat_reservations").select("stripe_customer_id").eq("clerk_user_id", clerkId),
  ]);
  if (subs.error ?? seats.error)
    throw new Error(`erase plans: ${(subs.error ?? seats.error)!.message}`);
  // the client refuses to start without a key
  const { findCustomer } = await import("@/lib/integrations/stripe/client");
  return stillCharging([
    ...(subs.data ?? []),
    ...(seats.data ?? []),
    { stripe_customer_id: (await findCustomer(clerkId))?.id },
  ]);
}

/** A seat that names them as a parent, by account or by email as erase_person finds it: its address goes with them, and
 *  a declined payment is written to that address. */
async function parentSeat(db: UntypedAdmin, clerkId: string, email: string): Promise<boolean> {
  if (!process.env.STRIPE_SECRET_KEY) return false;
  const seats = () => db.from("seat_reservations").select("stripe_customer_id");
  const [named, typed] = await Promise.all([
    seats().contains("parent_clerk_ids", [clerkId]),
    seats().ilike("parent_email", email.replace(/[\\%_]/g, "\\$&")),
  ]);
  const error = named.error ?? typed.error;
  if (error) throw new Error(`erase seats: ${error.message}`);
  return stillCharging([...(named.data ?? []), ...(typed.data ?? [])]);
}

/** Asks Stripe, not our copy of it: the Cohort's deposit plan charges from a schedule that only Stripe has. */
async function stillCharging(rows: Paid[]): Promise<boolean> {
  const customers = new Set(
    rows
      .map((r) => r.stripe_customer_id)
      .filter((c): c is string => typeof c === "string" && c.startsWith("cus_"))
  );
  if (customers.size === 0) return false;
  // the client refuses to start without a key
  const { stripe } = await import("@/lib/integrations/stripe/client");
  for (const customer of customers) {
    const [plans, schedules] = await Promise.all([
      stripe.subscriptions.list({ customer, limit: 100 }),
      stripe.subscriptionSchedules.list({ customer, limit: 100 }),
    ]);
    if (plans.data.some((p) => !p.cancel_at_period_end && !p.cancel_at)) return true;
    if (schedules.data.some((s) => s.status === "active" || s.status === "not_started"))
      return true;
  }
  return false;
}

/** Their session recordings, score reports, claim reports and chat photos. Throws if one could not be deleted. */
async function removeFiles(db: UntypedAdmin, userId: string, clerkId: string) {
  await removeRecordings(db, userId);
  await removeReports(db, clerkId);
  const claims = await db
    .from("scholarship_claims")
    .select("report_storage_driver, report_storage_key")
    .eq("user_id", userId);
  if (claims.error) throw new Error(`erase files: ${claims.error.message}`);
  for (const c of (claims.data ?? []) as {
    report_storage_driver: StorageDriver;
    report_storage_key: string;
  }[])
    await getPrivateFileStore(c.report_storage_driver).delete(c.report_storage_key);
  const photos = db.storage.from("chat-media");
  // a folder is listed a page at a time; each page is deleted before the next is read
  for (const folder of pictureFolders(clerkId))
    for (;;) {
      const { data, error } = await photos.list(folder, { limit: 100 });
      if (error) throw new Error(`erase photos: ${error.message}`);
      if (!data?.length) break;
      const gone = await photos.remove(data.map((f) => `${folder}/${f.name}`));
      if (gone.error) throw new Error(`erase photos: ${gone.error.message}`);
    }
}

/** Says whether the sign-in went too; when it did not, pressing again finishes it. */
export async function erasePerson(userId: string): Promise<{ signInGone: boolean }> {
  const db = untypedAdmin();
  const { data: who, error } = await db
    .from("users")
    .select("clerk_id, email")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(`erase: ${error.message}`);
  if (!who) throw new CannotErase(WHY.not_found);
  await erase(db, userId, true);
  if (await claimWaiting(db, who.clerk_id)) throw new CannotErase(WHY.claim);
  if (await onlySchoolAdmin(db, userId)) throw new CannotErase(WHY.school);
  if (await ownPlan(db, who.clerk_id)) throw new CannotErase(WHY.plan);
  if (await parentSeat(db, who.clerk_id, who.email)) throw new CannotErase(WHY.seat);
  // read while the rows are there; told once they are gone
  const told = await whoToTell(userId);
  // the decision on a claim stays; what was written about them goes. Before the files, which cannot come back
  const words = await db
    .from("guarantee_claims")
    .update(ERASED_CLAIM)
    .eq("student_clerk_id", who.clerk_id);
  if (words.error) throw new Error(`erase claims: ${words.error.message}`);
  await removeFiles(db, userId, who.clerk_id);
  await erase(db, userId, false);
  await tellDeleted(told, false);
  try {
    await (await clerkClient()).users.deleteUser(who.clerk_id);
  } catch (e) {
    if ((e as { status?: number })?.status !== 404) {
      console.error("[erase] sign-in not removed", e instanceof Error ? e.message : "");
      return { signInGone: false };
    }
  }
  return { signInGone: true };
}
