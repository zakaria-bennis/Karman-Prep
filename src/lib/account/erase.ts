import "server-only";
// Deletes a student or a parent for good: their files, then every row about them (erase_person, the newest
// migration that defines it), then their sign-in. Payments stay, with no name on them, as the privacy page says. Each
// step can be run again, so a press that stopped half way is finished by the next one.
import { clerkClient } from "@clerk/nextjs/server";
import { pictureFolders } from "@/lib/chat/own-picture";
import { BUCKET as REPORTS } from "@/lib/score-reports/store";
import { removeRecordings } from "@/lib/recordings/erase";
import { getPrivateFileStore, type StorageDriver } from "@/lib/scholarship/storage";
import { tellDeleted, whoToTell } from "./deleted-told";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";

/** Why it was not done, in words for the person who pressed. */
export class CannotErase extends Error {}

const WHY: Record<string, string> = {
  not_found: "That person was not found.",
  role: "Only a student or a parent can be deleted here.",
  plan: "They have a plan that still charges. End it in Stripe first, so nobody keeps paying.",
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

/** Whether a school would be left with nobody to run it. */
async function onlySchoolAdmin(db: UntypedAdmin, userId: string): Promise<boolean> {
  const mine = await db.from("school_members").select("school_id, role").eq("user_id", userId);
  if (mine.error) throw new Error(`erase school: ${mine.error.message}`);
  for (const { school_id, role } of (mine.data ?? []) as { school_id: string; role: string }[]) {
    if (role !== "admin") continue;
    const others = await db
      .from("school_members")
      .select("role")
      .eq("school_id", school_id)
      .neq("user_id", userId);
    if (others.error) throw new Error(`erase school: ${others.error.message}`);
    const left = (others.data ?? []) as { role: string }[];
    if (left.some((m) => m.role === "admin")) continue;
    if (left.length > 0) return true;
    // alone there: only its students still count on them
    const seats = await db
      .from("school_seats")
      .select("id")
      .eq("school_id", school_id)
      .is("removed_at", null)
      .limit(1);
    if (seats.error) throw new Error(`erase school: ${seats.error.message}`);
    if (seats.data?.length) return true;
  }
  return false;
}

/** Asks Stripe, not our copy of it: the Cohort's deposit plan charges from a schedule that only Stripe has. */
async function stillCharging(db: UntypedAdmin, clerkId: string): Promise<boolean> {
  if (!process.env.STRIPE_SECRET_KEY) return false;
  const [subs, seats] = await Promise.all([
    db.from("subscriptions").select("stripe_customer_id").eq("user_id", clerkId),
    db.from("seat_reservations").select("stripe_customer_id").eq("clerk_user_id", clerkId),
  ]);
  if (subs.error ?? seats.error)
    throw new Error(`erase plans: ${(subs.error ?? seats.error)!.message}`);
  // the client refuses to start without a key
  const { findCustomer, stripe } = await import("@/lib/integrations/stripe/client");
  const customers = new Set(
    [
      ...(subs.data ?? []),
      ...(seats.data ?? []),
      { stripe_customer_id: (await findCustomer(clerkId))?.id },
    ]
      .map((r) => r.stripe_customer_id)
      .filter((c): c is string => typeof c === "string" && c.startsWith("cus_"))
  );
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
  const [reports, claims] = await Promise.all([
    db.from("score_reports").select("storage_path").eq("student_clerk_id", clerkId),
    db
      .from("scholarship_claims")
      .select("report_storage_driver, report_storage_key")
      .eq("user_id", userId),
  ]);
  if (reports.error ?? claims.error)
    throw new Error(`erase files: ${(reports.error ?? claims.error)!.message}`);
  const paths = ((reports.data ?? []) as { storage_path: string }[])
    .map((r) => r.storage_path)
    .filter((p) => p !== "deleted");
  if (paths.length) {
    const { error } = await db.storage.from(REPORTS).remove(paths);
    if (error) throw new Error(`erase reports: ${error.message}`);
  }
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
    .select("clerk_id")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(`erase: ${error.message}`);
  if (!who) throw new CannotErase(WHY.not_found);
  await erase(db, userId, true);
  if (await onlySchoolAdmin(db, userId)) throw new CannotErase(WHY.school);
  if (await stillCharging(db, who.clerk_id)) throw new CannotErase(WHY.plan);
  // read while the rows are there; told once they are gone
  const told = await whoToTell(userId);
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
