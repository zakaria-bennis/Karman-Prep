import "server-only";
// A pause, from both sides (founder, 2026-12-29: "it should be quiet until reviewed, but they should be able
// to DM their tutor only"). For the paused student: who they can still reach, which is their own tutor and
// nobody else. For the tutor who teaches them: why it began, and the message that began it when the tutor
// could read that message anyway. When a pause begins and ends is in standing.ts.
import { createAdminClient } from "@/lib/supabase/server";
import { stillTeaches } from "@/lib/supabase/queries/chat";
import { pairOf, privateTutorOf, tutorOf } from "./extras";
import { getStanding, listPaused, type PausedStudent, type PauseReason } from "./standing";

/** Whether a pause keeps this person from being heard in a place: every class chat, and a private chat with
 *  anyone but a tutor of theirs, the class's or the Private one (`otherUuid`; null for a class chat). */
export async function quietHere(userUuid: string, otherUuid: string | null): Promise<boolean> {
  if (!(await getStanding(userUuid)).paused) return false;
  if (!otherUuid) return true;
  const pair = await pairOf(userUuid, otherUuid, null).catch(() => null);
  return pair?.tutorUuid !== otherUuid;
}

/** Whether a tutor sees this student on their Today now: the tutor of their open class, or their Private tutor.
 *  When that cannot be read, no tutor is promised. */
export async function tutorReviews(studentUuid: string): Promise<boolean> {
  try {
    const mine = await tutorOf(studentUuid, { strict: true });
    if (!mine || !(await stillTeaches(mine.tutorUuid))) return false;
    if (!mine.cohortId) return true;
    const { data, error } = await createAdminClient()
      .from("cohorts")
      .select("archived_at")
      .eq("id", mine.cohortId)
      .maybeSingle();
    if (error) throw error;
    if (data && !data.archived_at) return true;
    const own = await privateTutorOf(studentUuid);
    return !!own && (await stillTeaches(own));
  } catch (e) {
    console.error("[chat] a student's tutor could not be read:", e);
    return false;
  }
}

/** Everyone paused, and whether a tutor will review them: with none, only an admin can. */
export const pausedForAdmin = async (): Promise<(PausedStudent & { tutor: boolean })[]> =>
  Promise.all(
    (await listPaused()).map(async (s) => ({ ...s, tutor: await tutorReviews(s.userUuid) }))
  );

/** The message that began a pause: its words, or what it was when it had none. "private" is one written to
 *  a classmate, which their tutor cannot read. */
export type Began = { said: string } | { sent: "photo" | "question" } | "private" | null;
export interface PauseCard {
  first: string;
  reason: PauseReason;
  /** Which pause this is: ending it names it, so one that began since is not ended unread. */
  pausedAt: string;
  began: Began;
}

/** The message is kept just before the pause is; the two clocks may differ by a moment. */
const BEFORE_MS = 2 * 60_000;
const AFTER_MS = 5_000;

type Kept = { content: string | null; media_urls: string[] | null; question?: unknown };
const told = (m: Kept): Began =>
  m.content?.trim()
    ? { said: m.content.trim() }
    : m.question
      ? { sent: "question" }
      : m.media_urls?.length
        ? { sent: "photo" }
        : null;

async function beganWith(
  studentUuid: string,
  pausedAt: string,
  viewer: { userId: string; admin: boolean }
): Promise<Began> {
  const db = createAdminClient();
  const at = new Date(pausedAt).getTime();
  const stopped = (table: "chat_messages" | "direct_messages") =>
    db
      .from(table)
      .select("*")
      .eq("sender_id", studentUuid)
      .eq("moderation_status", "rejected")
      .gte("created_at", new Date(at - BEFORE_MS).toISOString())
      .lte("created_at", new Date(at + AFTER_MS).toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
  const [inClass, direct] = await Promise.all([
    stopped("chat_messages"),
    stopped("direct_messages"),
  ]);
  if (inClass.error) throw inClass.error;
  if (direct.error) throw direct.error;
  const [c, d] = [
    inClass.data as (Kept & { created_at: string; channel_id: string }) | null,
    direct.data as (Kept & { created_at: string; recipient_id: string }) | null,
  ];
  if (d && (!c || new Date(d.created_at) > new Date(c.created_at)))
    return viewer.admin || d.recipient_id === viewer.userId ? told(d) : "private";
  if (!c) return null;
  if (viewer.admin) return told(c);
  // a class chat is read by the class's own tutor
  const { data: channel, error } = await db
    .from("chat_channels")
    .select("cohort_id")
    .eq("id", c.channel_id)
    .maybeSingle();
  if (error) throw error;
  if (!channel?.cohort_id) return null;
  const { data: led, error: ledError } = await db
    .from("cohorts")
    .select("tutor_user_id")
    .eq("id", channel.cohort_id)
    .maybeSingle();
  if (ledError) throw ledError;
  return led?.tutor_user_id === viewer.userId ? told(c) : null;
}

/** What the tutor is shown of a student's pause; null while there is none. */
export async function pauseCard(
  studentClerkId: string,
  viewer: { userId: string; admin: boolean }
): Promise<PauseCard | null> {
  const db = createAdminClient();
  const { data: student, error } = await db
    .from("users")
    .select("id, first_name")
    .eq("clerk_id", studentClerkId)
    .maybeSingle();
  if (error) throw error;
  if (!student) return null;
  // most students have never been paused: one small read, and nothing more
  const standing = await getStanding(student.id);
  if (!standing.paused || !standing.pausedAt) return null;
  return {
    first: student.first_name?.trim() || "This student",
    reason: standing.reason ?? "integrity",
    pausedAt: standing.pausedAt,
    began: await beganWith(student.id, standing.pausedAt, viewer),
  };
}
