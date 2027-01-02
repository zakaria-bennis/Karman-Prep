import "server-only";
/*
 * The school's people: its admins and teachers (school_members), the invites still open
 * (school_invites) and how many classes each teaches. Read for the Teachers page and the class
 * hand-over; the writes are in src/app/school/admin-actions.ts, behind an admin check.
 */
import { exactly } from "@/lib/db/exact-email";
import { untypedAdmin } from "@/lib/school/db";

export interface Member {
  userId: string;
  name: string;
  email: string | null;
  role: "admin" | "teacher";
  classes: number;
  since: string;
}

export interface OpenInvite {
  id: string;
  email: string;
  role: "admin" | "teacher";
  sentAt: string;
}

type UserRow = { first_name: string | null; last_name: string | null; email: string | null };

export async function loadMembers(schoolId: string): Promise<Member[]> {
  const supabase = untypedAdmin();
  const [{ data, error }, { data: classes, error: cError }] = await Promise.all([
    supabase
      .from("school_members")
      .select(
        "user_id, role, created_at, user:users!school_members_user_id_fkey (first_name, last_name, email)"
      )
      .eq("school_id", schoolId)
      .order("created_at", { ascending: true }),
    supabase
      .from("school_classes")
      .select("teacher_user_id")
      .eq("school_id", schoolId)
      .is("archived_at", null),
  ]);
  if (error) throw error;
  if (cError) throw cError;
  const counts = new Map<string, number>();
  for (const c of (classes ?? []) as { teacher_user_id: string | null }[])
    if (c.teacher_user_id) counts.set(c.teacher_user_id, (counts.get(c.teacher_user_id) ?? 0) + 1);
  const members = (
    (data ?? []) as {
      user_id: string;
      role: "admin" | "teacher";
      created_at: string;
      user: UserRow | UserRow[] | null;
    }[]
  ).map((m) => {
    const u = Array.isArray(m.user) ? m.user[0] : m.user;
    return {
      userId: m.user_id,
      name: [u?.first_name, u?.last_name].filter(Boolean).join(" ") || u?.email || "Teacher",
      email: u?.email ?? null,
      role: m.role,
      classes: counts.get(m.user_id) ?? 0,
      since: m.created_at,
    };
  });
  // by name; the sort keeps the order they came in for two with the same one
  return members.sort((a, b) => a.name.localeCompare(b.name, "en"));
}

/** As a list to pick from names them: with the email where two share a name, which a closed list may cut short. */
export const toPickFrom = (
  members: readonly Pick<Member, "userId" | "name" | "email">[]
): { userId: string; name: string; email?: string }[] =>
  members.map((m) =>
    m.email && members.some((x) => x.userId !== m.userId && x.name === m.name)
      ? { userId: m.userId, name: `${m.name} (${m.email})`, email: m.email }
      : { userId: m.userId, name: m.name }
  );

/** Open invites, newest first; null when they could not be read (never shown as "no invites"). */
export async function loadInvites(schoolId: string): Promise<OpenInvite[] | null> {
  const { data, error } = await untypedAdmin()
    .from("school_invites")
    .select("id, email, role, created_at")
    .eq("school_id", schoolId)
    .is("accepted_at", null)
    .is("revoked_at", null)
    // an expired invite can no longer be taken up, so it is not listed as waiting
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  if (error) {
    console.warn("[school] invites could not be read", error.message);
    return null;
  }
  return (
    (data ?? []) as { id: string; email: string; role: "admin" | "teacher"; created_at: string }[]
  ).map((i) => ({ id: i.id, email: i.email, role: i.role, sentAt: i.created_at }));
}

/** Whether a user is a member of this school. */
export async function isMember(schoolId: string, userId: string): Promise<boolean> {
  const { data } = await untypedAdmin()
    .from("school_members")
    .select("user_id")
    .eq("school_id", schoolId)
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(data);
}

/** Takes someone off a school. Their classes stay, with no teacher, and an invite still open for them is closed, so
 *  it cannot bring them back. False when something could not be written. */
export async function takeOffSchool(schoolId: string, userId: string): Promise<boolean> {
  const supabase = untypedAdmin();
  const { error: classError } = await supabase
    .from("school_classes")
    .update({ teacher_user_id: null })
    .eq("school_id", schoolId)
    .eq("teacher_user_id", userId);
  if (classError) return false;
  const { error } = await supabase
    .from("school_members")
    .delete()
    .eq("school_id", schoolId)
    .eq("user_id", userId);
  if (error) return false;
  const { data: removed } = await supabase
    .from("users")
    .select("email")
    .eq("id", userId)
    .maybeSingle();
  const email = (removed?.email as string | null | undefined) ?? null;
  if (email) await closeInvites(schoolId, email);
  return true;
}

/** Closes the invites still open for an email: the person is in the school by another way, or off it. */
export async function closeInvites(schoolId: string, email: string): Promise<void> {
  await untypedAdmin()
    .from("school_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("school_id", schoolId)
    .ilike("email", exactly(email))
    .is("accepted_at", null)
    .is("revoked_at", null);
}
