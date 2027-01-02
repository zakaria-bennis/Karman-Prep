import "server-only";
// Deletes a person for good: their files (a tutor's are those of their application to teach, and of the time they
// were a student, if they were one), then every row about them
// (erase_person, or erase_staff for a tutor or a school's staff; the newest migration that defines each), then their
// sign-in. Payments stay, with no name on them, as the privacy page says. Each step can be run again, so a press that
// stopped half way is finished by the next one.
import { clerkClient } from "@clerk/nextjs/server";
import { pictureFolders } from "@/lib/chat/own-picture";
import { removeFilesOfTutor } from "@/lib/apply/store";
import { readAll } from "@/lib/db/read-all";
import { removeRecordings } from "@/lib/recordings/erase";
import { getPrivateFileStore, type StorageDriver } from "@/lib/scholarship/storage";
import { tellDeleted, whoToTell } from "./deleted-told";
import { removeReports } from "./erase-reports";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { onlySchoolAdmin } from "@/lib/school/only-admin";
import { disconnectCalendar } from "@/lib/tutor-calendar/connection";
import { offeredCalendars } from "@/lib/tutor-calendar/sign-in";
import { syncTutorCalendar } from "@/lib/tutor-calendar/sync";

/** Why it was not done, in words for the person who pressed. */
export class CannotErase extends Error {}

/** What is left of a guarantee claim's words and counts. A refused claim must keep a reason (the table's check). */
export const ERASED_CLAIM = { reason: "deleted", standing: {} };

const WHY: Record<string, string> = {
  not_found: "That person was not found.",
  role: "An admin cannot be deleted here.",
  plan: "They have a plan that still charges. End it in Stripe first, so nobody keeps paying.",
  seat: "They are named as a parent on a seat with payments still to come. Wait for the last payment, or stop the payments in Stripe. Then delete them.",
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
  class:
    "A class of theirs is over and its pay is not recorded yet. Its attendance has to be taken, and they need an hourly rate. The pay is then recorded within the hour.",
  workshop:
    "A workshop they led is over and its pay is not recorded yet. They have to say on their Pay page that it was held, and they need an hourly rate. If it was not held, this stops 7 days after it.",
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

/** Their session recordings, score reports and claim reports, as a student. Throws if one could not be deleted. */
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
}

/** Their chat photos, but for the ones in `keep`. Throws if one could not be deleted. */
async function removePhotos(
  db: UntypedAdmin,
  clerkId: string,
  keep: ReadonlySet<string> = new Set()
) {
  const photos = db.storage.from("chat-media");
  // a folder is listed a page at a time; each page is deleted before the next is read, past the ones that stay
  for (const folder of pictureFolders(clerkId))
    for (let offset = 0; ; ) {
      const { data, error } = await photos.list(folder, { limit: 100, offset });
      if (error) throw new Error(`erase photos: ${error.message}`);
      if (!data?.length) break;
      const paths = data.map((f) => `${folder}/${f.name}`);
      const going = paths.filter((p) => !keep.has(p));
      offset += paths.length - going.length;
      if (!going.length) continue;
      const gone = await photos.remove(going);
      if (gone.error) throw new Error(`erase photos: ${gone.error.message}`);
    }
}

/** The photos in the messages a tutor's students keep. */
async function photosStillSent(db: UntypedAdmin, userId: string): Promise<Set<string>> {
  const of = (table: string) =>
    readAll<{ media_urls: string[] | null }>((from, to) =>
      db
        .from(table)
        .select("media_urls")
        .eq("sender_id", userId)
        .neq("media_urls", "{}")
        .order("id")
        .range(from, to)
    );
  const rows = await Promise.all([of("chat_messages"), of("direct_messages")]);
  return new Set(rows.flat().flatMap((r) => r.media_urls ?? []));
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

/** Their own calendar: our sessions come out of it and the permission goes back. Its row goes only once that is done, so
 *  while it is here the account stays too: the next press, or the two-minute job, tries again. */
async function letGoOfCalendar(db: UntypedAdmin, userId: string) {
  if (offeredCalendars().length === 0) return;
  await disconnectCalendar(userId);
  // one that failed before waits its turn: this press is its turn
  const due = await db
    .from("tutor_calendars")
    .update({ sync_at: new Date().toISOString() })
    .eq("tutor_user_id", userId);
  if (due.error) throw new Error(`erase calendar: ${due.error.message}`);
  await syncTutorCalendar(userId).catch((e: unknown) =>
    console.error("[erase] calendar", e instanceof Error ? e.message : "")
  );
  const left = await db.from("tutor_calendars").select("id").eq("tutor_user_id", userId);
  if (left.error) throw new Error(`erase calendar: ${left.error.message}`);
  if (left.data?.length)
    throw new CannotErase(
      "Their own calendar did not let go of Karman yet, so their account is still here. Try again in a few minutes."
    );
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
  if (await onlySchoolAdmin(db, userId)) throw new CannotErase(WHY.school);
  if (await ownPlan(db, who.clerk_id)) throw new CannotErase(WHY.plan);
  if (await parentSeat(db, who.clerk_id, who.email)) throw new CannotErase(WHY.seat);
  // read while the rows are there; told once they are gone
  const told = await whoToTell(userId);
  // first: while it has not let go, nothing of theirs is deleted yet
  if (staff) await letGoOfCalendar(db, userId);
  // the decision on a claim stays; what was written about them goes. Before the files, which cannot come back
  const words = await db
    .from("guarantee_claims")
    .update(ERASED_CLAIM)
    .eq("student_clerk_id", who.clerk_id);
  if (words.error) throw new Error(`erase claims: ${words.error.message}`);
  // what a tutor recorded or sent belongs to the student it was for; what they applied with is their own, and so is
  // what they had as a student before
  if (staff) await removeApplication(userId, who.email);
  await removeFiles(db, userId, who.clerk_id);
  if (!staff) await removePhotos(db, who.clerk_id);
  await erase(db, userId, false, staff);
  await tellDeleted(told, false);
  // which of a tutor's messages stay is known only now
  if (staff) await removePhotos(db, who.clerk_id, await photosStillSent(db, userId));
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
