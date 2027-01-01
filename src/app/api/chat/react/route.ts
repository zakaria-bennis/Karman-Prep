// ============================================================
// POST /api/chat/react
//
// Sets, changes or takes back the caller's reaction to one message. A class message may be reacted
// to by the class, its tutor and admins; a private message by the two people in that chat.
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { unlessAccountUnread } from "@/lib/auth/account-read-route";
import { safeAuth as auth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { getUserUuidByClerkId } from "@/lib/supabase/queries/bookings";
import {
  findChatChannelById,
  findChatMessageById,
  findDirectMessageById,
  findSharedCohort,
  isStudentInCohort,
  isTutorOfChannel,
} from "@/lib/supabase/queries/chat";
import { pairOf, setReaction } from "@/lib/chat/extras";
import { closedChats } from "@/lib/chat/refunded";
import { CHAT_CLOSED } from "@/lib/chat/shared";
import { quietHere, tutorReviews } from "@/lib/chat/pause";
import { pausedWords } from "@/lib/chat/standing-words";
import { reactBodySchema } from "../schemas";

async function handle(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = reactBodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  const body = parsed.data;
  const callerUuid = await getUserUuidByClerkId(userId);
  if (!callerUuid) return NextResponse.json({ error: "User profile not found" }, { status: 404 });

  /** The other person in a private chat, or null for a class chat. */
  let other: string | null = null;
  let staff = false;
  if (body.kind === "dm") {
    const message = await findDirectMessageById(body.messageId);
    if (!message || message.moderation_status !== "approved")
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    if (message.sender_id !== callerUuid && message.recipient_id !== callerUuid)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    other = message.sender_id === callerUuid ? message.recipient_id : message.sender_id;
    const closed = await closedChats(callerUuid, [other]).catch(() => null);
    if (!closed) return NextResponse.json({ error: "The reaction was not saved" }, { status: 503 });
    if (closed.size > 0)
      return NextResponse.json({ closed: true, error: CHAT_CLOSED }, { status: 403 });
    // who may no longer write to the other may not react anew either; what is there may be taken back
    if (body.reaction !== null) {
      const pair = await findSharedCohort(callerUuid, other)
        .then((cohortId) => pairOf(callerUuid, other!, cohortId))
        .catch(() => null);
      if (!pair) return NextResponse.json({ error: "The reaction was not saved" }, { status: 503 });
      if (!pair.ok) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else {
    const message = await findChatMessageById(body.messageId);
    if (!message || message.moderation_status !== "approved")
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    const channel = await findChatChannelById(message.channel_id);
    if (!channel) return NextResponse.json({ error: "Message not found" }, { status: 404 });
    const [role, isMember, isTutor] = await Promise.all([
      fetchUserRole(userId),
      isStudentInCohort(callerUuid, channel.cohort_id, userId),
      isTutorOfChannel(callerUuid, channel.id),
    ]);
    staff = isTutor || role === "admin";
    if (!isMember && !staff) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  // a reaction is seen by whoever reads the chat, so a pause stops a new one; one already there may be
  // taken back
  if (body.reaction !== null && !staff && (await quietHere(callerUuid, other)))
    return NextResponse.json(
      { paused: true, message: pausedWords(await tutorReviews(callerUuid)) },
      { status: 403 }
    );

  try {
    await setReaction({
      kind: body.kind,
      messageId: body.messageId,
      userUuid: callerUuid,
      reaction: body.reaction,
    });
  } catch (error) {
    console.error("[api/chat/react] failed:", error);
    return NextResponse.json({ error: "The reaction was not saved" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

/** An account that could not be read answers 503 with the words this screen already shows. */
export async function POST(req: NextRequest) {
  return unlessAccountUnread(() => handle(req), { error: "The reaction was not saved" });
}
