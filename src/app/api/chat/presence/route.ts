// ============================================================
// POST /api/chat/presence
//
// The chat page calls this every few seconds while it is open. It notes that the caller is here and
// where they are typing, and answers with who is typing in the chat they have open, and with `news`:
// a text that changes when anything in the caller's chats did, so the page reads them only then
// (public.chat_beat, one question to the database).
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { safeAuth as auth } from "@/lib/auth/dev-auth";
import { getUserUuidByClerkId } from "@/lib/supabase/queries/bookings";
import {
  findChatChannelById,
  findSharedCohort,
  isStudentInCohort,
  isTutorOfChannel,
} from "@/lib/supabase/queries/chat";
import { chatBeat, pairOf } from "@/lib/chat/extras";
import { quietHere } from "@/lib/chat/pause";
import { typingPlace } from "@/lib/chat/shared";
import { presenceBodySchema } from "../schemas";

type Place = { channelId: string } | { withClerkId: string };
type Resolved = { mine: string; theirs: string; other: string | null; staff: boolean };

/** What was found out about a caller is kept this long in the server's memory: an open page asks every few
 *  seconds, and only who is typing hangs on it. */
const KEPT_MS = 60_000;
const MOST = 5000;
const kept = new Map<string, { until: number; value: unknown }>();
async function keep<T>(key: string, read: () => Promise<T>): Promise<T> {
  const has = kept.get(key);
  if (has && has.until > Date.now()) return has.value as T;
  const value = await read();
  if (kept.size > MOST) kept.clear();
  kept.set(key, { until: Date.now() + KEPT_MS, value });
  return value;
}
/** Tests only. */
export const forgetPresence = () => kept.clear();

/** A place the caller may be in, as the key others are looked up by; null when they may not. */
async function resolve(
  place: Place,
  callerUuid: string,
  clerkId: string
): Promise<Resolved | null> {
  if ("channelId" in place) {
    const channel = await findChatChannelById(place.channelId);
    if (!channel) return null;
    const [isMember, isTutor] = await Promise.all([
      isStudentInCohort(callerUuid, channel.cohort_id, clerkId),
      isTutorOfChannel(callerUuid, channel.id),
    ]);
    if (!isMember && !isTutor) return null;
    const key = typingPlace.channel(channel.id);
    return { mine: key, theirs: key, other: null, staff: isTutor };
  }
  const otherUuid = await getUserUuidByClerkId(place.withClerkId);
  if (!otherUuid || otherUuid === callerUuid) return null;
  // two people who may not write to each other have no chat to be typing in
  const pair = await pairOf(callerUuid, otherUuid, await findSharedCohort(callerUuid, otherUuid));
  if (!pair.ok) return null;
  // I type "to them"; they are typing here when they type "to me"
  return {
    mine: typingPlace.dm(otherUuid),
    theirs: typingPlace.dm(callerUuid),
    other: otherUuid,
    staff: false,
  };
}

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = presenceBodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  const callerUuid = await keep(`id ${userId}`, () => getUserUuidByClerkId(userId));
  if (!callerUuid) return NextResponse.json({ error: "User profile not found" }, { status: 404 });

  const where = (place: Place | null | undefined) =>
    place
      ? keep(`${userId} ${JSON.stringify(place)}`, () => resolve(place, callerUuid, userId))
      : null;
  const watch = await where(parsed.data.watch);
  const typing = await where(parsed.data.typing);
  // a paused student is not seen writing where nothing they write would arrive
  const seen = typing && (typing.staff || !(await quietHere(callerUuid, typing.other)));
  const { news, people } = await chatBeat(
    callerUuid,
    seen ? typing.mine : null,
    // in a private chat only the other person counts
    watch && { place: watch.theirs, only: watch.other }
  );
  return NextResponse.json({ typing: people, news });
}
