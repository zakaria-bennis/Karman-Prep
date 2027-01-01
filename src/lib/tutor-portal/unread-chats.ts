import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { classUnread } from "@/lib/chat/extras";
import { closedAmong } from "@/lib/chat/refunded";
import { createAdminClient } from "@/lib/supabase/server";
import { allPages, needed } from "./paged";
import { firstNameOr, fullNameOr } from "./person-name";
import { familiesOf } from "@/lib/tutor-parent/server";
import type { TutorFamily } from "@/lib/tutor-parent/model";
import type { StudentName, UnreadChat, UnreadClass } from "./types";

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
  };
  const seats = await needed<{ student: Who | null }>(() =>
    db()
      .from("cohort_members")
      .select(
        "student:users!cohort_members_user_id_fkey(id, clerk_id, first_name, last_name), cohorts!cohort_members_cohort_id_fkey!inner(tutor_user_id, archived_at)"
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
    found.set(p.id, {
      id: p.id,
      clerkId: p.clerk_id,
      // as on the roster (load.ts)
      name: fullNameOr(p, "Student"),
      first: firstNameOr(p, "Student"),
    });
  }
  return [...found.values()];
}

/** The parents listed in the tutor's Chat: every one of their students', and a closed class's once they have written. */
export async function listedFamilies(
  userId: string,
  students: readonly StudentLike[],
  closed: readonly StudentLike[]
): Promise<TutorFamily[]> {
  const all = await familiesOf(userId, [...students, ...closed]);
  return all.filter((f) => f.at !== null || !closed.some((s) => s.id === f.studentId));
}
type StudentLike = Pick<StudentName, "id" | "first" | "name">;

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

/** What is new to the tutor in the chats of their classes, counted as Chat counts it. */
export async function unreadClasses(
  userId: string,
  cohortIds: readonly string[]
): Promise<UnreadClass[]> {
  if (cohortIds.length === 0) return [];
  const channels = await needed<{ id: string }>(() =>
    db()
      .from("chat_channels")
      .select("id")
      .in("cohort_id", cohortIds)
      .eq("channel_type", "cohort_chat")
  );
  const marks = await classUnread(
    userId,
    channels.map((c) => c.id)
  );
  const found = Object.entries(marks).flatMap(([channelId, n]) => [
    { channelId, kind: "class" as const, count: n.chat },
    { channelId, kind: "news" as const, count: n.announcements },
  ]);
  return Promise.all(
    found
      .filter((c) => c.count > 0)
      .map(async (c) => {
        const from = db()
          .from("chat_messages")
          .select("created_at")
          .eq("channel_id", c.channelId)
          .eq("moderation_status", "approved")
          .neq("sender_id", userId);
        const [last] = await needed<{ created_at: string }>(() =>
          (c.kind === "news"
            ? from.eq("message_type", "announcement")
            : from.neq("message_type", "announcement")
          )
            .order("created_at", { ascending: false })
            .limit(1)
        );
        return { ...c, at: last?.created_at ?? new Date(0).toISOString() };
      })
  );
}
