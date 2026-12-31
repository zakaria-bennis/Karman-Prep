import "server-only";
// Deletes a person for good: their files (a tutor's are those of their application to teach), then every row about them
// (erase_person, or erase_staff for a tutor or a school's staff; the newest migration that defines each), then their
// sign-in. Payments stay, with no name on them, as the privacy page says. Each step can be run again, so a press that
// stopped half way is finished by the next one.
import { clerkClient } from "@clerk/nextjs/server";
import { pictureFolders } from "@/lib/chat/own-picture";
import { BUCKET as REPORTS } from "@/lib/score-reports/store";
import { removeFilesOfTutor } from "@/lib/apply/store";
import { removeRecordings } from "@/lib/recordings/erase";
import { getPrivateFileStore, type StorageDriver } from "@/lib/scholarship/storage";
import { tellDeleted, whoToTell } from "./deleted-told";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";

/** Why it was not done, in words for the person who pressed. */
export class CannotErase extends Error {}

/** What is left of a guarantee claim's words and counts. A refused claim must keep a reason (the table's check). */
export const ERASED_CLAIM = { reason: "deleted", standing: {} };

const WHY: Record<string, string> = {
  not_found: "That person was not found.",
  role: "An admin cannot be deleted here.",
  plan: "They have a plan that still charges. End it in Stripe first, so nobody keeps paying.",
  session: "They have a session coming up. Cancel it first, so their tutor knows.",
  teaching:
    "They have a session or a class coming up. Move or cancel it first, so their students know.",
  students: "They still have students. Give each one another tutor first.",
  undecided:
    "A session of theirs waits on Today for you to say what became of it. Decide it first: their pay depends on it.",
  status:
    "A session of theirs is over and its status has not gone out, so its pay is not recorded yet. The status has to go out first.",
  missed:
    "Their student missed a session, and its pay is not recorded yet. That happens within the hour. Try again then.",
  pay: "They are still owed pay for a session, one that was held or one the student missed. Settle it in Money first.",
  school: "They are their school's only admin. Make someone else an admin first.",
  claim: "They have a guarantee claim waiting. Decide it first.",
};

const STAFF = new Set(["tutor", "affiliate_tutor"]);

async function erase(db: UntypedAdmin, userId: string, check: boolean, staff: boolean) {
  const { error } = await db.rpc(staff ? "erase_staff" : "erase_person", {
    p_user: userId,
    p_check: check,
  });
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

async function removeApplication(userId: string, email: string) {
  try {
    await removeFilesOfTutor(userId, email);
  } catch (e) {
    console.error("[erase] application", e instanceof Error ? e.message : "");
    throw new CannotErase(
      "The files of their application to teach could not all be deleted, so their account is still here. Try again."
    );
  }
}

/** Says whether the sign-in went too; when it did not, pressing again finishes it. */
export async function erasePerson(userId: string): Promise<{ signInGone: boolean }> {
  const db = untypedAdmin();
  const { data: who, error } = await db
    .from("users")
    .select("clerk_id, role, email")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(`erase: ${error.message}`);
  if (!who) throw new CannotErase(WHY.not_found);
  const staff = STAFF.has(who.role);
  await erase(db, userId, true, staff);
  if (await claimWaiting(db, who.clerk_id)) throw new CannotErase(WHY.claim);
  if (await stillCharging(db, who.clerk_id)) throw new CannotErase(WHY.plan);
  // read while the rows are there; told once they are gone
  const told = await whoToTell(userId);
  // the decision on a claim stays; what was written about them goes. Before the files, which cannot come back
  const words = await db
    .from("guarantee_claims")
    .update(ERASED_CLAIM)
    .eq("student_clerk_id", who.clerk_id);
  if (words.error) throw new Error(`erase claims: ${words.error.message}`);
  // what a tutor recorded or sent belongs to the student it was for; what they applied with is their own
  if (!staff) await removeFiles(db, userId, who.clerk_id);
  else await removeApplication(userId, who.email);
  await erase(db, userId, false, staff);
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
