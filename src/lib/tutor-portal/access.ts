// Who is using the tutor portal, and whom they may see. Every read and every action goes through
// here: a Karman tutor reaches the students in their classes and their Private students (cohort
// members and tutor_assignments, fetchTutorScope); an affiliate tutor reaches the students on their
// own code; an admin reaches anyone. A submitted id is never trusted on its own.
import "server-only";
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchTutorScope } from "@/lib/supabase/queries/tutor";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import type { SupabaseClient } from "@supabase/supabase-js";
import { outcomesOf } from "@/lib/attendance/read";
import { shownStatus } from "@/lib/attendance/rules";
import { createAdminClient } from "@/lib/supabase/server";
import { readAccount } from "@/lib/auth/account-read";
import { affiliateDeps } from "@/lib/tutor-affiliate/server";
import { getAffiliateOverview, resolveAffiliateManagement } from "@/lib/tutor-affiliate/service";
import type { TutorKind } from "./types";

export interface TutorCaller {
  clerkId: string;
  /** users.id */
  userId: string;
  role: "tutor" | "affiliate_tutor" | "admin";
  kind: TutorKind;
  first: string;
  name: string;
  email: string | null;
  /** An admin viewing as someone else: reads only. */
  readOnly: boolean;
  zone: string;
  /** The one kept with the account, null until one is. */
  zoneKept?: string | null;
}

type Row = {
  id: string;
  role: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  time_zone: string | null;
};

/** The signed-in tutor (or the one an admin is viewing as), or null for anyone else. */
export async function tutorCaller(): Promise<TutorCaller | null> {
  const { userId: real } = await safeAuth();
  if (!real) return null;
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(real);
  const db = createAdminClient();
  // a read that fails twice throws (the error screen), never "not a tutor" (sent away to /portal)
  const row = (await readAccount(() =>
    db
      .from("users")
      .select("id, role, first_name, last_name, email, time_zone")
      .eq("clerk_id", clerkId)
      .maybeSingle()
  )) as Row | null;
  if (!row) return null;
  const role = row.role;
  if (role !== "tutor" && role !== "affiliate_tutor" && role !== "admin") return null;
  const first = row.first_name?.trim() || row.email?.split("@")[0] || "Tutor";
  return {
    clerkId,
    userId: row.id,
    role,
    kind: role === "affiliate_tutor" ? "affiliate" : "staff",
    first,
    name: [row.first_name, row.last_name].filter(Boolean).join(" ") || first,
    email: row.email,
    readOnly: isImpersonating,
    zone: row.time_zone || "America/Chicago",
    zoneKept: row.time_zone,
  };
}

/** The tutor by users.id, for work no one is signed in for (a Zoom transcript arriving): reads
 *  and writes as that tutor, never as an admin. Null for anyone who isn't a tutor. */
export async function tutorById(userId: string): Promise<TutorCaller | null> {
  const { data } = await createAdminClient()
    .from("users")
    .select("id, clerk_id, role, first_name, last_name, email, time_zone")
    .eq("id", userId)
    .maybeSingle();
  const row = data as (Row & { clerk_id: string | null }) | null;
  if (!row?.clerk_id) return null;
  if (row.role !== "tutor" && row.role !== "affiliate_tutor") return null;
  const first = row.first_name?.trim() || row.email?.split("@")[0] || "Tutor";
  return {
    clerkId: row.clerk_id,
    userId: row.id,
    role: row.role,
    kind: row.role === "affiliate_tutor" ? "affiliate" : "staff",
    first,
    name: [row.first_name, row.last_name].filter(Boolean).join(" ") || first,
    email: row.email,
    readOnly: false,
    zone: row.time_zone || "America/Chicago",
    zoneKept: row.time_zone,
  };
}

/** Whether this tutor may see and act for this student (by Clerk id). */
export async function mayTeach(caller: TutorCaller, studentClerkId: string): Promise<boolean> {
  if (caller.role === "admin") return true;
  if (caller.role === "tutor")
    return (await fetchTutorScope(caller.clerkId)).studentClerkIds.includes(studentClerkId);
  const rights = await resolveAffiliateManagement(affiliateDeps, {
    actorClerkId: caller.clerkId,
    studentClerkId,
  });
  // a tutor whose plan has ended keeps the names on their code, and no student's work
  return rights.allowed && rights.capabilities.has("view_progress");
}

/** Which of these students are on this outside tutor's code, when the plan lets them do this. The group is
 *  read once, not once a student: a full code of 35 asked the database over two hundred times. */
async function onCode(
  caller: TutorCaller,
  ids: readonly string[],
  right: "view_progress" | "assign"
): Promise<string[]> {
  const group = await getAffiliateOverview(affiliateDeps, caller.clerkId);
  if (!group?.capabilities.has(right)) return [];
  const mine = new Set(
    group.students.filter((x) => x.student.role === "student").map((x) => x.student.clerkId)
  );
  return ids.filter((id) => mine.has(id));
}

/** Which of these students this tutor may see, by the same rule as mayTeach, reading the tutor's students
 *  once instead of once a student. */
export async function teachable(caller: TutorCaller, ids: readonly string[]): Promise<string[]> {
  if (caller.role === "admin") return [...ids];
  if (caller.role === "tutor") {
    const mine = new Set((await fetchTutorScope(caller.clerkId)).studentClerkIds);
    return ids.filter((id) => mine.has(id));
  }
  return onCode(caller, ids, "view_progress");
}

/** Which of these students this tutor may set homework for now. An affiliate tutor's plan has to be running,
 *  and each student still on their code. */
export const assignable = (caller: TutorCaller, ids: readonly string[]): Promise<string[]> =>
  caller.kind === "affiliate" ? onCode(caller, ids, "assign") : teachable(caller, ids);

/** Whether this tutor leads this class (admins lead every class). */
export async function leadsClass(caller: TutorCaller, cohortId: string): Promise<boolean> {
  if (caller.role === "admin") return true;
  if (caller.role !== "tutor") return false;
  const { data } = await createAdminClient()
    .from("cohorts")
    .select("tutor_user_id")
    .eq("id", cohortId)
    .is("archived_at", null)
    .maybeSingle();
  return (data as { tutor_user_id: string | null } | null)?.tutor_user_id === caller.userId;
}

/** Whether this Private session is this tutor's (admins: every session). */
export async function ownsBooking(
  caller: TutorCaller,
  bookingId: string
): Promise<{
  studentId: string;
  start: string;
  end: string;
  minutes: number;
  status: string;
} | null> {
  const { data } = await createAdminClient()
    .from("bookings")
    .select("tutor_id, student_id, scheduled_start, scheduled_end, duration_minutes, status")
    .eq("id", bookingId)
    .maybeSingle();
  const b = data as {
    tutor_id: string;
    student_id: string;
    scheduled_start: string;
    scheduled_end: string;
    duration_minutes: number | null;
    status: string | null;
  } | null;
  if (!b) return null;
  if (caller.role !== "admin" && b.tutor_id !== caller.userId) return null;
  const db = createAdminClient() as unknown as SupabaseClient;
  const outcome = (await outcomesOf(db, [bookingId])).get(bookingId);
  return {
    studentId: b.student_id,
    start: b.scheduled_start,
    end: b.scheduled_end,
    minutes: b.duration_minutes ?? 60,
    status: shownStatus(b.status ?? "scheduled", outcome),
  };
}

/** The tutor who may change things: signed in, and not an admin only viewing as them. A string is
 *  the reason they may not. */
export async function tutorWriter(): Promise<TutorCaller | string> {
  const caller = await tutorCaller();
  if (!caller) return "Sign in as a tutor to do that.";
  if (caller.readOnly) return "You're viewing as this tutor, so nothing can be changed.";
  return caller;
}

/** users.id for a Clerk id, or null. */
export async function userIdOf(clerkId: string): Promise<string | null> {
  const { data } = await createAdminClient()
    .from("users")
    .select("id")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

/** The Clerk id of a users.id, or null. */
export async function clerkIdOf(userId: string): Promise<string | null> {
  const { data } = await createAdminClient()
    .from("users")
    .select("clerk_id")
    .eq("id", userId)
    .maybeSingle();
  return (data as { clerk_id: string | null } | null)?.clerk_id ?? null;
}

/** First and last name of a users.id, or null with neither. */
export async function fullNameOf(userId: string): Promise<string | null> {
  const { data } = await createAdminClient()
    .from("users")
    .select("first_name, last_name")
    .eq("id", userId)
    .maybeSingle();
  const row = data as Pick<Row, "first_name" | "last_name"> | null;
  return [row?.first_name, row?.last_name].filter(Boolean).join(" ") || null;
}
