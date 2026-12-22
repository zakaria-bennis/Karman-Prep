import "server-only";
/*
 * Who may use the school portal: a user with a school_members row (admin or teacher).
 * Admins see every class of their school; teachers see the classes they teach.
 * Karman admins (users.role 'admin') may open any school for support.
 */
import { clerkClient } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { AccountReadError, readAccount } from "@/lib/auth/account-read";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { exactly } from "@/lib/db/exact-email";
import { untypedAdmin } from "@/lib/school/db";

export interface SchoolViewer {
  userId: string;
  clerkId: string;
  firstName: string | null;
  email: string | null;
}

export interface SchoolRecord {
  id: string;
  name: string;
  freeUntil: string;
  billingStatus: "free_year" | "renewal_set" | "active" | "past_due" | "canceled";
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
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
  teacherUserId: string | null;
  /** The teacher's first and last name, or null for a class with no teacher. */
  teacherName: string | null;
  createdAt: string;
}

/** The signed-in school member and their school, or null when they are not one. */
export async function loadSchoolContext(): Promise<SchoolContext | null> {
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
  if (!user) return null;
  const { data: membership, error: membershipError } = await supabase
    .from("school_members")
    .select(
      "role, school:schools!school_members_school_id_fkey (id, name, free_until, billing_status, stripe_customer_id, stripe_subscription_id)"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (membershipError) throw new AccountReadError(membershipError);
  if (!membership) {
    // an open invite to this person's verified email becomes a membership the first time they open
    // the portal; never while an admin is only viewing as them
    if (isImpersonating) return null;
    if (await acceptInvite(user.id as string, await verifiedEmailOf(clerkId)))
      return loadSchoolContext();
    return null;
  }
  type SchoolRow = {
    id: string;
    name: string;
    free_until: string;
    billing_status: SchoolRecord["billingStatus"];
    stripe_customer_id: string | null;
    stripe_subscription_id: string | null;
  };
  const raw = (membership as { school: SchoolRow | SchoolRow[] | null }).school;
  const s = Array.isArray(raw) ? raw[0] : raw;
  if (!s) return null;
  return {
    viewer: {
      userId: user.id as string,
      clerkId: user.clerk_id as string,
      firstName: (user.first_name as string | null) ?? null,
      email: (user.email as string | null) ?? null,
    },
    school: {
      id: s.id,
      name: s.name,
      freeUntil: s.free_until,
      billingStatus: s.billing_status,
      stripeCustomerId: s.stripe_customer_id,
      stripeSubscriptionId: s.stripe_subscription_id,
    },
    role: (membership as { role: "admin" | "teacher" }).role,
    readOnly: isImpersonating,
  };
}

type ClerkEmailOwner = {
  primaryEmailAddressId: string | null;
  emailAddresses: { id: string; emailAddress: string; verification: { status: string } | null }[];
};

/** The account's primary email, only once Clerk has verified it; otherwise null. */
export function verifiedPrimaryEmail(user: ClerkEmailOwner | null | undefined): string | null {
  const primary = user?.emailAddresses.find((e) => e.id === user.primaryEmailAddressId);
  return primary?.verification?.status === "verified" ? primary.emailAddress : null;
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
  if (!email) return false;
  const supabase = untypedAdmin();
  const at = now.toISOString();
  const { data: invite, error } = await supabase
    .from("school_invites")
    .select("id, school_id, role")
    .ilike("email", exactly(email))
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", at)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error || !invite) return false;
  const { data: claimed, error: claimError } = await supabase
    .from("school_invites")
    .update({ accepted_at: at, accepted_user_id: userId })
    .eq("id", invite.id)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", at)
    .select("id");
  if (claimError || claimed?.length !== 1) return false;
  const { error: memberError } = await supabase
    .from("school_members")
    .upsert(
      { school_id: invite.school_id, user_id: userId, role: invite.role },
      { onConflict: "school_id,user_id", ignoreDuplicates: true }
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
  if (!ctx) redirect("/dashboard/student");
  return ctx;
}

/** A school admin's context; anyone else is sent to Today. */
export async function requireSchoolAdmin(): Promise<SchoolContext> {
  const ctx = await requireSchoolContext();
  if (ctx.role !== "admin") redirect("/school");
  return ctx;
}

/** The classes this member may see: all of the school's for an admin, their own for a teacher. */
export async function visibleClasses(ctx: SchoolContext): Promise<ClassRecord[]> {
  const supabase = untypedAdmin();
  let query = supabase
    .from("school_classes")
    .select(
      "id, name, join_code, teacher_user_id, created_at, teacher:users!school_classes_teacher_user_id_fkey (first_name, last_name)"
    )
    .eq("school_id", ctx.school.id)
    .is("archived_at", null)
    .order("created_at", { ascending: true });
  if (ctx.role === "teacher") query = query.eq("teacher_user_id", ctx.viewer.userId);
  const { data, error } = await query;
  if (error) throw error;
  type Teacher = { first_name: string | null; last_name: string | null };
  const classes = (
    (data ?? []) as {
      id: string;
      name: string;
      join_code: string;
      teacher_user_id: string | null;
      created_at: string;
      teacher: Teacher | Teacher[] | null;
    }[]
  ).map((c) => {
    const t = Array.isArray(c.teacher) ? c.teacher[0] : c.teacher;
    const teacherName = t ? [t.first_name, t.last_name].filter(Boolean).join(" ") || null : null;
    return {
      id: c.id,
      name: c.name,
      joinCode: c.join_code,
      teacherUserId: c.teacher_user_id,
      teacherName: c.teacher_user_id ? (teacherName ?? "A teacher") : null,
      createdAt: c.created_at,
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
