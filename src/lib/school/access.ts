import "server-only";
/*
 * Who may use the school portal: a user with a school_members row (admin or teacher).
 * Admins see every class of their school; teachers see the classes they teach.
 * Karman admins (users.role 'admin') may open any school for support.
 */
import { clerkClient } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { cache } from "react";
import { verifiedPrimaryEmail } from "@/lib/auth/account-email";
import { safeAuth } from "@/lib/auth/dev-auth";
import { AccountReadError, readAccount } from "@/lib/auth/account-read";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { exactly } from "@/lib/db/exact-email";
import { untypedAdmin } from "@/lib/school/db";
import { meetingOf } from "@/lib/school/meeting";
import type { Meeting } from "@/lib/school/meeting-times";

export interface SchoolViewer {
  userId: string;
  clerkId: string;
  firstName: string | null;
  email: string | null;
}

export interface SchoolRecord {
  id: string;
  name: string;
  /** The school's last day, YYYY-MM-DD, free or paid. */
  until: string;
  /** Whether that time is paid for, or still the free time a school starts with. */
  paid: boolean;
}

export interface SchoolContext {
  viewer: SchoolViewer;
  school: SchoolRecord;
  role: "admin" | "teacher";
  /** A Karman admin viewing as this member: they may look, never change anything. */
  readOnly: boolean;
}

/** What every school write answers while a Karman admin is only viewing as someone. */
export const VIEWING_AS = "You're viewing as someone else, so nothing can be changed.";

export interface ClassRecord {
  id: string;
  name: string;
  joinCode: string;
  /** Its Zoom link and times, or null. */
  meeting: Meeting | null;
  teacherUserId: string | null;
  /** The teacher's first and last name, or null for a class with no teacher. */
  teacherName: string | null;
  createdAt: string;
  /** When it was closed; only closedClasses gives one. */
  closedAt?: string;
}

/** The signed-in school member and their school, or null when they are not one. Read once for a page, its frame
 *  and its title. */
export const loadSchoolContext = cache(readContext);

async function readContext(): Promise<SchoolContext | null> {
  const { userId: realUserId } = await safeAuth();
  if (!realUserId) return null;
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(realUserId);
  const supabase = untypedAdmin();
  // a read that fails twice throws (the error screen): "not a school member" would send them away
  const user = await readAccount<{
    id: string;
    clerk_id: string;
    first_name: string | null;
    email: string | null;
  }>(() =>
    supabase
      .from("users")
      .select("id, clerk_id, first_name, email")
      .eq("clerk_id", clerkId)
      .maybeSingle()
  );
  if (!user) {
    // someone invited who has never had an account: this is the first page they open
    // (only them: anyone else who opens it is asked first whether they are a student or a parent)
    if (
      !isImpersonating &&
      (await openInvite(await verifiedEmailOf(clerkId))) &&
      (await ensureUserRow(clerkId))
    )
      return readContext();
    return null;
  }
  const { data: memberships, error: membershipError } = await supabase
    .from("school_members")
    .select(
      "role, school:schools!school_members_school_id_fkey (id, name, free_until, paid_at, closed_at)"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });
  if (membershipError) throw new AccountReadError(membershipError);
  type School = {
    id: string;
    name: string;
    free_until: string;
    paid_at: string | null;
    closed_at: string | null;
  };
  const mine = (
    (memberships ?? []) as { role: "admin" | "teacher"; school: School | School[] | null }[]
  ).flatMap((m) => {
    const school = Array.isArray(m.school) ? m.school[0] : m.school;
    return school ? [{ role: m.role, school }] : [];
  });
  const open = mine.find((m) => !m.school.closed_at);
  if (!open) {
    // an open invite to this person's verified email becomes a membership the first time they open
    // the portal; never while an admin is only viewing as them
    if (!isImpersonating && (await acceptInvite(user.id as string, await verifiedEmailOf(clerkId))))
      return readContext();
    return null;
  }
  const s = open.school;
  return {
    viewer: {
      userId: user.id as string,
      clerkId: user.clerk_id as string,
      firstName: (user.first_name as string | null) ?? null,
      email: (user.email as string | null) ?? null,
    },
    school: { id: s.id, name: s.name, until: s.free_until, paid: !!s.paid_at },
    role: open.role,
    readOnly: isImpersonating,
  };
}

/** The verified primary email of a Clerk account, read from Clerk itself. Null if unreadable. */
async function verifiedEmailOf(clerkId: string): Promise<string | null> {
  try {
    const clerk = await clerkClient();
    return verifiedPrimaryEmail(await clerk.users.getUser(clerkId));
  } catch {
    return null;
  }
}

/** The oldest open, unexpired invite for this (verified) email. */
async function openInvite(email: string | null, now: Date = new Date()) {
  if (!email) return null;
  const { data, error } = await untypedAdmin()
    .from("school_invites")
    .select("id, school_id, role")
    .ilike("email", exactly(email))
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", now.toISOString())
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  return error ? null : data;
}

/**
 * Takes up the oldest open, unexpired invite for this (verified) email: claims the invite first, so
 * only one request can take it and never once it is revoked or expired, then adds the member. Returns
 * whether a membership was added. A missing invites table (migration not applied) reads as none.
 */
export async function acceptInvite(
  userId: string,
  email: string | null,
  now: Date = new Date()
): Promise<boolean> {
  const supabase = untypedAdmin();
  const at = now.toISOString();
  const invite = await openInvite(email, now);
  if (!invite) return false;
  const { data: claimed, error: claimError } = await supabase
    .from("school_invites")
    .update({ accepted_at: at, accepted_user_id: userId })
    .eq("id", invite.id)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", at)
    .select("id");
  if (claimError || claimed?.length !== 1) return false;
  const { error: memberError } = await supabase.from("school_members").upsert(
    { school_id: invite.school_id, user_id: userId, role: invite.role },
    // one who teaches there already becomes the admin they were asked to be; a teacher's invite takes no
    // admin's place away
    { onConflict: "school_id,user_id", ignoreDuplicates: invite.role !== "admin" }
  );
  if (memberError) {
    console.error("[school] invite could not be taken up", memberError.message);
    // give the invite back, so the next visit can try again
    await supabase
      .from("school_invites")
      .update({ accepted_at: null, accepted_user_id: null })
      .eq("id", invite.id)
      .eq("accepted_user_id", userId);
    return false;
  }
  return true;
}

export async function requireSchoolContext(): Promise<SchoolContext> {
  const ctx = await loadSchoolContext();
  if (!ctx) redirect("/school/no-school");
  return ctx;
}

/** For someone the school portal did not open for: who they are here, and the school that was closed, if one was. */
export async function loadNoSchool(): Promise<{
  email: string | null;
  role: string | null;
  closed: { name: string; admin: boolean } | null;
  /** A Karman admin looking as them: never offered their sign out. */
  viewing: boolean;
} | null> {
  const { userId: realUserId } = await safeAuth();
  if (!realUserId) return null;
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(realUserId);
  const supabase = untypedAdmin();
  const user = await readAccount<{ id: string; email: string | null; role: string | null }>(() =>
    supabase.from("users").select("id, email, role").eq("clerk_id", clerkId).maybeSingle()
  );
  const { data } = user
    ? await supabase
        .from("school_members")
        .select("role, school:schools!school_members_school_id_fkey (name)")
        .eq("user_id", user.id)
        .limit(1)
        .maybeSingle()
    : { data: null };
  const read = data?.school as { name: string } | { name: string }[] | null | undefined;
  const school = Array.isArray(read) ? read[0] : read;
  return {
    // the address an invite is checked against
    email: (await verifiedEmailOf(clerkId)) ?? user?.email ?? null,
    role: user?.role ?? null,
    closed: school ? { name: school.name, admin: data?.role === "admin" } : null,
    viewing: isImpersonating,
  };
}

/** A school admin's context; anyone else is sent to Today. */
export async function requireSchoolAdmin(): Promise<SchoolContext> {
  const ctx = await requireSchoolContext();
  if (ctx.role !== "admin") redirect("/school");
  return ctx;
}

/** The classes this member may see: all of the school's for an admin, their own for a teacher. */
export const visibleClasses = cache(
  (ctx: SchoolContext): Promise<ClassRecord[]> => classesOf(ctx, false)
);

/** The closed ones among them, the last to close first: their results can be read, and they can be opened again. */
export const closedClasses = async (ctx: SchoolContext): Promise<ClassRecord[]> =>
  (await classesOf(ctx, true)).sort((a, b) => b.closedAt!.localeCompare(a.closedAt!));

async function classesOf(ctx: SchoolContext, closed: boolean): Promise<ClassRecord[]> {
  const supabase = untypedAdmin();
  const all = supabase
    .from("school_classes")
    .select(
      "id, name, join_code, meeting, teacher_user_id, created_at, archived_at, teacher:users!school_classes_teacher_user_id_fkey (first_name, last_name)"
    )
    .eq("school_id", ctx.school.id);
  let query = (closed ? all.not("archived_at", "is", null) : all.is("archived_at", null)).order(
    "created_at",
    { ascending: true }
  );
  if (ctx.role === "teacher") query = query.eq("teacher_user_id", ctx.viewer.userId);
  const { data, error } = await query;
  if (error) throw error;
  type Teacher = { first_name: string | null; last_name: string | null };
  const classes = (
    (data ?? []) as {
      id: string;
      name: string;
      join_code: string;
      meeting: unknown;
      teacher_user_id: string | null;
      created_at: string;
      archived_at: string | null;
      teacher: Teacher | Teacher[] | null;
    }[]
  ).map((c) => {
    const t = Array.isArray(c.teacher) ? c.teacher[0] : c.teacher;
    const teacherName = t ? [t.first_name, t.last_name].filter(Boolean).join(" ") || null : null;
    return {
      id: c.id,
      name: c.name,
      joinCode: c.join_code,
      meeting: meetingOf(c.meeting),
      teacherUserId: c.teacher_user_id,
      teacherName: c.teacher_user_id ? (teacherName ?? "A teacher") : null,
      createdAt: c.created_at,
      ...(c.archived_at ? { closedAt: c.archived_at } : {}),
    };
  });
  // by name, as a teacher keeps them: Period 2 before Period 10
  return classes.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
}

/** The class if this member may manage it, else null. */
export async function classForMember(
  ctx: SchoolContext,
  classId: string
): Promise<ClassRecord | null> {
  const classes = await visibleClasses(ctx);
  return classes.find((c) => c.id === classId) ?? null;
}
