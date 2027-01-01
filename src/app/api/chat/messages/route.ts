// ============================================================
// GET /api/chat/messages?channelId=...&before=...&limit=...&only=announcements
//
// Paginated read of cohort-channel or Q&A messages. Cursor is
// the prior page's `nextBefore`.
//
// Display redaction:
//   · Students see display_name_override only (never the real
//     sender).
//   · A rejected or 'flagged' (hold-until-approval) message is
//     returned only to its sender, the channel's tutor and admins
//     (mayKnowOf). The sender sees rejection_message with it.
//   · Tutors and admins see both display_name_override AND a
//     real_name field (firstName + lastName).
//   · Parents see real_name only for messages sent BY their
//     linked child.
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { safeAuth as auth } from "@/lib/auth/dev-auth";
import { fetchUserIdAndRole } from "@/lib/supabase/queries/admin";
import { fullNameOr } from "@/lib/tutor-portal/person-name";
import { createAdminClient } from "@/lib/supabase/server";
import {
  classTutorOf,
  findChatChannelById,
  isStudentInCohort,
  isTutorOfChannel,
  listChatMessages,
  nextPage,
  pageEnd,
  type ChatMessageRow,
} from "@/lib/supabase/queries/chat";
import { questionOf, reactionsFor, type ReactionSummary } from "@/lib/chat/extras";
import { openPictures } from "@/lib/chat/pictures";
import { mayKnowOf, type SharedQuestion } from "@/lib/chat/shared";

const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 100;

interface PublicMessage {
  id: string;
  channel_id: string;
  message_type: ChatMessageRow["message_type"];
  parent_message_id: string | null;
  display_name: string;
  /** The sender, as the list of people to write to names them (cohort-members); null for an anonymous message. */
  sender: string | null;
  /** Only present for tutors / admins / parent-of-sender. */
  real_name?: string;
  /** This class's tutor wrote it, by their account and not by the name they go by. Anyone else on
   *  Karman's team (an earlier tutor, an admin) keeps their own name. */
  from_tutor: boolean;
  content: string | null;
  media_urls: string[];
  is_anonymous: boolean;
  is_pinned: boolean;
  is_highlighted: boolean;
  /** True when the caller is the sender — drives iMessage-style
   *  right-aligned bubble. */
  is_self: boolean;
  moderation_status: ChatMessageRow["moderation_status"];
  /** Replaces content for the viewer when the message is rejected. */
  rejection_message: string | null;
  created_at: string;
  ai_flagged: boolean;
  /** The caller's own reaction, and how many of each from everyone else. */
  reactions: ReactionSummary;
  /** A question sent with the message. */
  question: SharedQuestion | null;
}

export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const channelId = sp.get("channelId");
  const from = sp.get("before");
  const before = from === null ? undefined : pageEnd(from);
  if (before === null) return NextResponse.json({ error: "Invalid before" }, { status: 400 });
  const limitRaw = parseInt(sp.get("limit") ?? "", 10);
  const limit = Math.min(
    MAX_LIMIT,
    Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : DEFAULT_LIMIT
  );
  if (!channelId || !z.string().uuid().safeParse(channelId).success) {
    return NextResponse.json({ error: "Invalid channelId" }, { status: 400 });
  }

  // Wave 1: the caller's id and role (one read of their row) + the channel, in parallel.
  const [caller, channel] = await Promise.all([
    fetchUserIdAndRole(userId),
    findChatChannelById(channelId),
  ]);
  if (!caller) return NextResponse.json({ error: "User profile not found" }, { status: 404 });
  if (!channel) return NextResponse.json({ error: "Channel not found" }, { status: 404 });
  const { id: callerUuid, role } = caller;

  // Wave 2: membership + tutor check depend only on callerUuid + channel.
  const [isMember, isTutor, classTutor] = await Promise.all([
    isStudentInCohort(callerUuid, channel.cohort_id, userId),
    isTutorOfChannel(callerUuid, channelId),
    classTutorOf(channel.cohort_id),
  ]);
  const isAdmin = role === "admin";
  const isParent = role === "parent";

  // Members + tutors + admins read the channel. Parents read only
  // messages where their linked child is the sender; we filter
  // post-fetch since cohort membership for parents is indirect.
  if (!isMember && !isTutor && !isAdmin && !isParent) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const only = sp.get("only") === "announcements" ? ("announcements" as const) : undefined;
  const rows = await listChatMessages({ channelId, limit, before, only });

  // Build the parent-allowed-sender set if needed.
  let parentAllowedSenders = new Set<string>();
  if (isParent && !isAdmin && !isTutor) {
    const supa = createAdminClient();
    const { data: links } = await supa
      .from("parent_student_links")
      .select("student_user_id")
      .eq("parent_user_id", callerUuid);
    parentAllowedSenders = new Set(
      ((links ?? []) as Array<{ student_user_id: string }>).map((l) => l.student_user_id)
    );
  }

  // Who wrote them, in one batch. Real names are for tutors, admins and parents.
  const seesRealNames = isTutor || isAdmin || isParent;
  const senders = new Map<string, { clerkId: string | null; name: string }>();
  const senderIds = [...new Set(rows.map((r) => r.sender_id))];
  if (senderIds.length > 0) {
    const { data: users, error } = await createAdminClient()
      .from("users")
      .select("id, clerk_id, first_name, last_name, role")
      .in("id", senderIds);
    if (error) return NextResponse.json({ error: "Messages query failed" }, { status: 500 });
    for (const u of users ?? [])
      senders.set(u.id, {
        clerkId: u.clerk_id,
        name: fullNameOr(u, u.role === "student" ? "Student" : "Tutor"),
      });
  }

  const visible = rows.filter((r) => {
    // A message that was stopped, or is waiting for review, exists only for its sender and for the
    // tutor and admin who review it. A classmate (or a parent) is not told that a named student
    // tried to post something, or why it was stopped (found 2026-12-27).
    if (!mayKnowOf(r, { viewerId: callerUuid, reviews: isTutor || isAdmin })) return false;
    if (isParent && !isAdmin && !isTutor) {
      return parentAllowedSenders.has(r.sender_id);
    }
    return true;
  });

  const [reactions, open] = await Promise.all([
    reactionsFor(
      "channel",
      visible.map((r) => r.id),
      callerUuid
    ),
    openPictures(visible),
  ]);

  const messages: PublicMessage[] = visible.map((r) => {
    const showRealName =
      seesRealNames && (isTutor || isAdmin || parentAllowedSenders.has(r.sender_id));
    return {
      id: r.id,
      channel_id: r.channel_id,
      message_type: r.message_type,
      parent_message_id: r.parent_message_id,
      display_name: r.display_name_override ?? "Karman",
      // two students can go by one name. Nobody is told who an anonymous message is from
      sender: r.is_anonymous ? null : (senders.get(r.sender_id)?.clerkId ?? null),
      real_name: showRealName ? senders.get(r.sender_id)?.name : undefined,
      from_tutor: r.sender_id === classTutor,
      content: r.content,
      media_urls: open(r.media_urls),
      is_anonymous: r.is_anonymous,
      is_pinned: r.is_pinned,
      is_highlighted: r.is_highlighted,
      is_self: r.sender_id === callerUuid,
      moderation_status: r.moderation_status,
      rejection_message: r.moderation_status === "rejected" ? r.rejection_message : null,
      created_at: r.created_at,
      ai_flagged: r.ai_flagged,
      reactions: reactions.get(r.id) ?? { mine: null, counts: {} },
      question: questionOf(r.question),
    };
  });

  return NextResponse.json({
    messages,
    // from the page as read, not as shown: hidden rows must not end the paging early
    nextBefore: nextPage(rows, limit),
  });
}
