import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { closedAmong } from "@/lib/chat/refunded";
import { createAdminClient } from "@/lib/supabase/server";
import { allPages, needed } from "./paged";
import type { StudentName, UnreadChat } from "./types";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** The students still in a class of this tutor's that is closed. They may go on writing to the tutor, as may their
 *  parents, and the roster leaves them out, so what they write is looked for apart. */
export async function closedClassStudents(
  tutorUserId: string,
  rosterClerkIds: readonly string[]
): Promise<StudentName[]> {
  type Who = {
    id: string;
    clerk_id: string;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
  };
  const seats = await needed<{ student: Who | null }>(() =>
    db()
      .from("cohort_members")
      .select(
        "student:users!cohort_members_user_id_fkey(id, clerk_id, first_name, last_name, email), cohorts!cohort_members_cohort_id_fkey!inner(tutor_user_id, archived_at)"
      )
      .eq("cohorts.tutor_user_id", tutorUserId)
      .not("cohorts.archived_at", "is", null)
      .is("left_at", null)
  ).catch(
    (e: unknown) => (console.error("[tutor portal] closed classes could not be read:", e), [])
  );
  const found = new Map<string, StudentName>();
  for (const { student: p } of seats) {
    if (!p || rosterClerkIds.includes(p.clerk_id)) continue;
    // as on the roster (load.ts)
    const name =
      [p.first_name, p.last_name].filter(Boolean).join(" ") || p.email?.split("@")[0] || "Student";
    const first = p.first_name?.trim() || name.split(" ")[0];
    found.set(p.id, { id: p.id, clerkId: p.clerk_id, name, first });
  }
  return [...found.values()];
}

/** What these students have written that the tutor has not opened, one row a student. */
export async function unreadChats(
  userId: string,
  students: readonly { id: string }[]
): Promise<UnreadChat[]> {
  if (students.length === 0) return [];
  const mine = new Set(students.map((s) => s.id));
  // every one of them, so many from one student never hide another's
  const all = await allPages<{
    sender_id: string;
    content: string | null;
    question: unknown;
    created_at: string;
  }>((from, to) =>
    db()
      .from("direct_messages")
      .select("sender_id, content, question, created_at")
      .eq("recipient_id", userId)
      .is("read_at", null)
      .neq("moderation_status", "rejected")
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to)
  );
  const got = all.filter((m) => mine.has(m.sender_id));
  // a chat a refund has closed is not one to open; one where that cannot be read shows no words
  const checked = await closedAmong(userId, [...new Set(got.map((m) => m.sender_id))]).catch(
    (e: unknown) => (console.error("[tutor portal] closed chats could not be read:", e), null)
  );
  const by = new Map<string, UnreadChat>();
  for (const m of got) {
    if (checked?.closed.has(m.sender_id)) continue;
    const seen = by.get(m.sender_id);
    if (seen) seen.count++;
    else
      by.set(m.sender_id, {
        studentId: m.sender_id,
        count: 1,
        last:
          !checked || checked.unread.has(m.sender_id)
            ? "New message"
            : m.content?.trim() || (m.question ? "Sent a question" : "Sent a picture"),
        at: m.created_at,
      });
  }
  return [...by.values()];
}
