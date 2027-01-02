// ============================================================
// GET /api/chat/cohort-members
//
// Returns the active student roster of the caller's primary
// cohort, EXCLUDING the caller themselves. Powers the "+ New
// DM" picker dropdown in the chat shell — DMs are restricted
// to cohort-mates by spec.
//
// If the caller belongs to multiple cohorts, the most recently
// joined active cohort wins (matches the chat page's lookup
// rule).
// ============================================================

import { NextResponse } from "next/server";
import { safeAuth as auth } from "@/lib/auth/dev-auth";
import { peerNames } from "@/lib/chat/extras";
import { hasClassSeat } from "@/lib/plans/class-seat";
import { createAdminClient } from "@/lib/supabase/server";
import { stillTeaches } from "@/lib/supabase/queries/chat";
import { getUserUuidByClerkId } from "@/lib/supabase/queries/bookings";

interface PeerEntry {
  /** Clerk id — matches what the DM send route expects as recipientId. */
  clerkId: string;
  /** First-name + last-initial display preview. */
  displayName: string;
  /** Real name (first + last) — caller is a peer, so visible. */
  realName: string;
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const callerUuid = await getUserUuidByClerkId(userId);
  if (!callerUuid) return NextResponse.json({ error: "User profile not found" }, { status: 404 });

  const supa = createAdminClient();

  // Caller's most recent active cohort.
  const [{ data: member }, seat] = await Promise.all([
    supa
      .from("cohort_members")
      .select("cohort_id")
      .eq("user_id", callerUuid)
      .is("left_at", null)
      .order("joined_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    hasClassSeat(userId).catch(() => false),
  ]);
  const membership = seat ? member : null;

  // A tutor is in no class of their own: the students of the classes they teach are who they
  // may write to. One who has left is still named on them, and has nobody here.
  let cohortIds: string[] = membership?.cohort_id ? [membership.cohort_id] : [];
  // ...and so are their Private students, who are in no class (the send route allows the pair).
  let ownStudents: unknown[] = [];
  if (cohortIds.length === 0 && (await stillTeaches(callerUuid))) {
    const [{ data: taught }, { data: assigned }] = await Promise.all([
      supa.from("cohorts").select("id").eq("tutor_user_id", callerUuid),
      supa
        .from("tutor_assignments")
        .select(
          "student_user_id, users!tutor_assignments_student_user_id_fkey(id, clerk_id, first_name, last_name, role)"
        )
        .eq("tutor_user_id", callerUuid)
        .is("ended_at", null),
    ]);
    cohortIds = (taught ?? []).map((c) => c.id);
    ownStudents = assigned ?? [];
  }
  if (cohortIds.length === 0 && ownStudents.length === 0) {
    return NextResponse.json({ peers: [] satisfies PeerEntry[] });
  }

  const { data: rows, error } =
    cohortIds.length === 0
      ? { data: [], error: null }
      : await supa
          .from("cohort_members")
          .select("user_id, users!inner(id, clerk_id, first_name, last_name, role)")
          .in("cohort_id", cohortIds)
          .is("left_at", null);

  if (error) {
    console.error("[api/chat/cohort-members] roster query failed:", error);
    return NextResponse.json({ error: "Roster lookup failed" }, { status: 500 });
  }

  type UserRow = {
    id: string;
    clerk_id: string | null;
    first_name: string | null;
    last_name: string | null;
    role: string;
  };
  type Row = { user_id: string; users: UserRow | UserRow[] | null };

  const seen = new Set<string>();
  const peers: PeerEntry[] = [
    ...((rows as unknown as Row[] | null) ?? []),
    ...(ownStudents as Row[]),
  ]
    .map((r) => (Array.isArray(r.users) ? (r.users[0] ?? null) : r.users))
    .filter((u): u is UserRow => !!u && u.id !== callerUuid && u.role === "student" && !!u.clerk_id)
    // a student can be in a class and privately tutored: once
    .filter((u) => !seen.has(u.id) && !!seen.add(u.id))
    .map((u) => ({ clerkId: u.clerk_id!, ...peerNames(u, membership ? "Classmate" : "Student") }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  return NextResponse.json({ peers });
}
