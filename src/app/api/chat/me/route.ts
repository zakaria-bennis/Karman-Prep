// ============================================================
// GET /api/chat/me
//
// What the chat page needs to begin, and to keep its marks right: who the caller is, the chat
// channel of their class (or of every class they teach), their tutor (and a Private one beside the class's), what is unread, and whether their chats are paused.
// 401 when signed out.
// ============================================================

import { NextResponse } from "next/server";
import { safeAuth as auth } from "@/lib/auth/dev-auth";
import {
  chatBeat,
  classUnread,
  isHere,
  privateTutorOf,
  shortName,
  tutorOf,
} from "@/lib/chat/extras";
import { classTutorChatClosed } from "@/lib/chat/refunded";
import { ensureClassChats } from "@/lib/chat/provisioning";
import { hasClassSeat } from "@/lib/plans/class-seat";
import { tutorReviews } from "@/lib/chat/pause";
import { getStanding } from "@/lib/chat/standing";
import { isAfterHours } from "@/lib/chat-assistant/model";
import { getUserUuidByClerkId } from "@/lib/supabase/queries/bookings";
import { stillTeaches } from "@/lib/supabase/queries/chat";
import { createAdminClient } from "@/lib/supabase/server";

const notRead = () =>
  NextResponse.json({ error: "Your chats could not be read." }, { status: 500 });

/** A tutor as the chat names them; null for none, and for one who has left. */
async function asTutor(
  tutorUuid: string | null
): Promise<{ clerkId: string; name: string; here: boolean } | null> {
  if (!tutorUuid || !(await stillTeaches(tutorUuid))) return null;
  const [{ data: person, error }, here] = await Promise.all([
    createAdminClient()
      .from("users")
      .select("clerk_id, first_name, last_name")
      .eq("id", tutorUuid)
      .maybeSingle(),
    isHere(tutorUuid),
  ]);
  if (error) throw error;
  return person?.clerk_id
    ? { clerkId: person.clerk_id, name: shortName(person, "Your tutor"), here }
    : null;
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const selfUuid = await getUserUuidByClerkId(userId);
  if (!selfUuid) return NextResponse.json({ error: "User profile not found" }, { status: 404 });

  const supa = createAdminClient();
  const [{ data: member, error: membershipError }, standing, mine, own, seat, beat] =
    await Promise.all([
      supa
        .from("cohort_members")
        .select("cohort_id")
        .eq("user_id", selfUuid)
        .is("left_at", null)
        .order("joined_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      getStanding(selfUuid),
      tutorOf(selfUuid, { strict: true }).catch(() => "unread" as const),
      privateTutorOf(selfUuid).catch(() => "unread" as const),
      hasClassSeat(userId).catch(() => "unread" as const),
      chatBeat(selfUuid, null, null).catch(() => null),
    ]);

  // a class or a tutor that could not be read is a failure, never "no class" (the page then says it
  // didn't load rather than "No chats yet"; sweep, 2026-12-09)
  if (membershipError || mine === "unread" || own === "unread" || seat === "unread")
    return notRead();
  // their class, while it is open to them
  const membership = seat ? member : null;
  // A student has their one class; a tutor has every class they teach. A tutor who has left is still
  // named on their old classes and students: they have neither.
  const teaches = !membership?.cohort_id && (await stillTeaches(selfUuid));
  const { data: taught, error: taughtError } = teaches
    ? await supa.from("cohorts").select("id").eq("tutor_user_id", selfUuid).is("archived_at", null)
    : { data: null, error: null };
  if (taughtError) return notRead();
  // a tutor: one who teaches a class, or one with Private students of their own (tutor portal,
  // 2026-11-30: a tutor with only Private students has their students' chats too)
  const { count: privateStudents, error: privateError } = teaches
    ? await supa
        .from("tutor_assignments")
        .select("id", { count: "exact", head: true })
        .eq("tutor_user_id", selfUuid)
        .is("ended_at", null)
    : { count: 0, error: null };
  if (privateError) return notRead();
  const staff = (taught ?? []).length > 0 || (privateStudents ?? 0) > 0;
  const cohortIds = membership?.cohort_id
    ? [membership.cohort_id]
    : (taught ?? []).map((c) => c.id);
  let classes: { id: string; name: string }[] = [];
  let marks: Awaited<ReturnType<typeof classUnread>> = {};
  if (cohortIds.length > 0) {
    const read = () =>
      supa
        .from("chat_channels")
        .select("id, cohort_id, display_name")
        .in("cohort_id", cohortIds)
        .eq("channel_type", "cohort_chat")
        .order("display_name");
    let { data: channels, error } = await read();
    // before any chat is made: a failed read is not a class without one
    if (error) return notRead();
    // a class without its chat yet gets it now, then is read again
    if (
      await ensureClassChats(
        cohortIds,
        (channels ?? []).map((c) => c.cohort_id)
      )
    )
      ({ data: channels, error } = await read());
    if (error) return notRead();
    classes = (channels ?? []).map((c) => ({ id: c.id, name: c.display_name }));
    marks = await classUnread(
      selfUuid,
      classes.map((c) => c.id)
    );
  }

  // the Private tutor is named by themselves when the class has another
  const beside = own && own !== mine?.tutorUuid ? own : null;
  const named = await Promise.all([asTutor(mine?.tutorUuid ?? null), asTutor(beside)]).catch(
    () => null
  );
  if (!named) return notRead();
  const [tutor, privateTutor] = named;

  // their Cohort was refunded, and they have no tutor of their own: the page says who to email
  const tutorClosed =
    !tutor && !staff && (await classTutorChatClosed(selfUuid).catch(() => "unread" as const));
  if (tutorClosed === "unread") return notRead();

  return NextResponse.json({
    selfUuid,
    // read before the chats are: what comes after it is news
    news: beat?.news,
    classes,
    // a tutor: may post announcements, and writes to their students
    staff,
    tutor,
    ...(privateTutor ? { privateTutor } : {}),
    ...(tutorClosed ? { tutorClosed } : {}),
    // what is unread in each class; `unread` is the first class's, for a page opened before this
    marks,
    unread: marks[classes[0]?.id ?? ""] ?? { chat: 0, announcements: 0 },
    afterHours: isAfterHours(),
    paused: standing.paused,
    // who the pause waits for: their tutor, or with none Karman's team
    ...(standing.paused ? { tutorReviews: await tutorReviews(selfUuid) } : {}),
  });
}
