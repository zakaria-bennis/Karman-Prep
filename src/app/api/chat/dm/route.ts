// ============================================================
// /api/chat/dm
//
//   POST: send a DM. Validates both users share an active cohort,
//         runs moderation, writes to direct_messages.
//   GET ?withUserId=...: paginated DM history with that user.
//
// In single-bot mode DMs are Supabase-only — no Slack involvement.
// Same moderation pipeline as cohort messages.
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { safeAuth as auth } from "@/lib/auth/dev-auth";
import { fetchUserIdAndRole } from "@/lib/supabase/queries/admin";
import { getUserUuidByClerkId } from "@/lib/supabase/queries/bookings";
import {
  findDirectMessageByClientMsgId,
  findDirectMessageById,
  findSentBefore,
  findSharedCohort,
  insertDirectMessage,
  listDirectMessages,
  nextPage,
  pageEnd,
  PG_UNIQUE_VIOLATION,
  type DirectMessageRow,
  type InsertDirectMessageInput,
} from "@/lib/supabase/queries/chat";
import { DANGER_STOPPED } from "@/lib/moderation/danger";
import { moderateMessage } from "@/lib/moderation/pipeline";
import { applyConsequence, consequenceOf, getStanding } from "@/lib/chat/standing";
import { tutorReviews } from "@/lib/chat/pause";
import { pausedWords, warningWords } from "@/lib/chat/standing-words";
import { deriveClientMsgId } from "@/lib/chat/idempotency";
import { answerAgain } from "@/lib/chat/sent-before";
import { sendDmBodySchema } from "../schemas";
import { after } from "next/server";
import {
  chatsKept,
  pairOf,
  questionOf,
  reactionsFor,
  reviewedBy,
  type ReactionSummary,
} from "@/lib/chat/extras";
import { isOwnPicture } from "@/lib/chat/own-picture";
import { mustOpen, openPictures } from "@/lib/chat/pictures";
import { closedChats } from "@/lib/chat/refunded";
import {
  CHAT_CLOSED,
  mayKnowOf,
  questionText,
  type SharedQuestion,
  sentRow,
} from "@/lib/chat/shared";
import { alertChatDanger } from "@/lib/chat-assistant/alert";
import { answerInTutorChat, assistantAnswersNow } from "@/lib/chat-assistant/answer";
import { withinLimit } from "@/lib/security/rate-limit";

/** DM equivalent of chat-send's insertOrFindExisting — collapses a
 *  rapid double-click into a single DM row via the partial unique
 *  index on (sender_id, recipient_id, client_msg_id). */
async function insertOrFindExistingDm(
  input: InsertDirectMessageInput
): Promise<{ row: DirectMessageRow; isNew: boolean }> {
  try {
    return { row: await insertDirectMessage(input), isNew: true };
  } catch (err) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code: string }).code === PG_UNIQUE_VIOLATION &&
      input.client_msg_id
    ) {
      const existing = await findDirectMessageByClientMsgId({
        senderUuid: input.sender_id,
        recipientUuid: input.recipient_id,
        clientMsgId: input.client_msg_id,
      });
      if (existing) return { row: existing, isNew: false };
    }
    throw err;
  }
}

const NOT_SENT = "That didn't send. Try again in a minute.";

interface PublicDirectMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string | null;
  media_urls: string[];
  moderation_status: DirectMessageRow["moderation_status"];
  rejection_message: string | null;
  created_at: string;
  read_at: string | null;
  parent_message_id: string | null;
  /** Written by the after-hours assistant, not by the person it is filed under. */
  from_assistant: boolean;
  reactions: ReactionSummary;
  question: SharedQuestion | null;
}

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // every message is checked by a moderation model: one account cannot send a flood of them
  if (!(await withinLimit("ai", userId)))
    return NextResponse.json({ error: "Too many messages. Wait a minute." }, { status: 429 });

  const parsed = sendDmBodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      { status: 400 }
    );
  }
  const body = parsed.data;
  const pictures = body.mediaUrls ?? [];
  if (!pictures.every((p) => isOwnPicture(p, userId)))
    return NextResponse.json({ error: "Send that photo again." }, { status: 400 });

  // ── Wave 1: sender/recipient UUID lookups in parallel ────────
  const [senderUuid, recipientUuid, answered, links] = await Promise.all([
    getUserUuidByClerkId(userId),
    getUserUuidByClerkId(body.recipientId),
    body.parentMessageId ? findDirectMessageById(body.parentMessageId) : null,
    mustOpen(pictures).catch((e: unknown) => (console.error("[api/chat/dm]", e), null)),
  ]);
  if (!senderUuid || !recipientUuid) {
    return NextResponse.json({ error: "User profile not found" }, { status: 404 });
  }
  if (senderUuid === recipientUuid) {
    return NextResponse.json({ error: "Cannot DM yourself" }, { status: 400 });
  }
  if (!links)
    return NextResponse.json({ error: "The photo didn't send. Try again." }, { status: 503 });
  // a reply answers a message of this same chat
  const between = [senderUuid, recipientUuid];
  if (
    body.parentMessageId &&
    !(answered && between.includes(answered.sender_id) && between.includes(answered.recipient_id))
  )
    return NextResponse.json(
      { error: "The message you answered is not in this chat." },
      { status: 400 }
    );

  const checkedText = [body.content ?? "", body.question ? questionText(body.question) : ""]
    .filter(Boolean)
    .join("\n");
  // kept only when there are any, so a send still works before the columns exist
  const extras = {
    ...(body.question ? { question: body.question } : {}),
    ...(body.parentMessageId ? { parent_message_id: body.parentMessageId } : {}),
  };

  // ── Wave 2: may these two write to each other ─────────────────
  // Per locked spec: DMs only within the same cohort.
  // Classmates may write to each other, and a student and their own tutor may.
  // Asked first: the check of the words is paid for, and two people who never had a chat get none.
  const pair = await findSharedCohort(senderUuid, recipientUuid)
    .then((cohortId) => pairOf(senderUuid, recipientUuid, cohortId))
    .catch((e: unknown) => (console.error("[api/chat/dm] not checked:", e), null));
  if (!pair) return NextResponse.json({ error: NOT_SENT }, { status: 503 });
  const closed = pair.ok ? null : await closedChats(senderUuid, [recipientUuid]).catch(() => null);
  if (!pair.ok && !closed) return NextResponse.json({ error: NOT_SENT }, { status: 503 });
  if (!pair.ok && closed?.size === 0)
    return NextResponse.json({ error: "You can only DM students in your cohort" }, { status: 403 });

  // Deterministic dedupe key — collapses double-clicks within a
  // ~60s window into the same logical send.
  const clientMsgId = deriveClientMsgId({
    senderUuid,
    channelId: null,
    recipientUuid,
    content: checkedText,
    mediaUrls: pictures,
    sendKey: body.sendKey,
  });

  const before =
    pair.ok && body.sendKey
      ? await findSentBefore("direct_messages", senderUuid, clientMsgId).catch(() => null)
      : null;
  const again = await answerAgain(before, pair.tutorUuid !== senderUuid);
  if (again) return again;

  // ── Wave 3: the words, and whether the sender is paused ───────
  const read = await Promise.all([
    getStanding(senderUuid),
    moderateMessage({
      // a question sent with the message is read by the check along with it
      content: checkedText,
      mediaUrls: links,
      senderId: userId,
      senderUuid,
      channelId: null,
      messageType: "direct_message",
      staff: Promise.resolve(pair.tutorUuid === senderUuid),
    }),
  ]).catch((e: unknown) => (console.error("[api/chat/dm] not checked:", e), null));
  if (!read) return NextResponse.json({ error: NOT_SENT }, { status: 503 });
  const [standing, outcome] = read;
  if (!pair.ok) {
    // the chat is closed: the message is not kept, but a student who may be in danger is still told of
    const danger = outcome.danger === true && closed?.get(recipientUuid) === senderUuid;
    if (danger) after(() => alertChatDanger(userId, "not kept"));
    return NextResponse.json(
      { closed: true, error: danger ? DANGER_STOPPED : CHAT_CLOSED },
      { status: 403 }
    );
  }
  const sharedCohortId = pair.cohortId;
  // A pause stops messages to other students until a tutor or admin has reviewed the chats. A chat between
  // a student and their own tutor stays open to both (founder, 2026-12-29).
  const paused = standing.paused && pair.tutorUuid === null;
  // told whatever becomes of the message, and to a paused student's words too
  const danger = outcome.danger === true && pair.tutorUuid !== senderUuid;
  if (danger)
    after(() =>
      alertChatDanger(
        userId,
        paused ? "not kept" : outcome.decision === "rejected" ? "stopped" : "sent"
      )
    );
  if (paused) {
    const tutor = await tutorReviews(senderUuid);
    return NextResponse.json(
      {
        paused: true,
        tutorReviews: tutor,
        message: danger ? DANGER_STOPPED : pausedWords(tutor),
      },
      { status: 403 }
    );
  }

  if (outcome.decision === "rejected") {
    await insertDirectMessage({
      sender_id: senderUuid,
      recipient_id: recipientUuid,
      cohort_id: sharedCohortId,
      content: body.content ?? "",
      media_urls: pictures,
      ...extras,
      moderation_status: "rejected",
      keyword_flagged: outcome.layer === "keyword",
      // Karman classifier rejections are AI-driven too — record them
      // as ai_flagged with the layer source visible in the reason
      // string so the moderation queue can group them.
      ai_flagged: outcome.layer !== "keyword",
      ai_flag_reason: outcome.layer !== "keyword" ? outcome.reason : null,
      rejection_message: outcome.rejection_message,
      client_msg_id: clientMsgId,
    });
    // Answer-sharing is counted (a warning, then a pause); sexual content pauses at once.
    const cost = await applyConsequence(senderUuid, consequenceOf(outcome));
    // who is told, and who will look
    const tutor = !!(cost?.warned || cost?.paused) && (await tutorReviews(senderUuid));
    return NextResponse.json(
      {
        rejected: true,
        // the pause is told when it begins; after that, why this message to the tutor was not sent
        message:
          cost?.paused && !standing.paused && !outcome.danger
            ? pausedWords(tutor)
            : outcome.rejection_message,
        ...(cost?.warned ? { warning: warningWords(tutor), tutorReviews: tutor } : {}),
        ...(cost?.paused ? { paused: true, tutorReviews: tutor } : {}),
      },
      { status: 400 }
    );
  }

  // ── Approved with flag: HOLD until admin reviews. ─────────
  // DM rendering masks pending content for the recipient; the
  // sender still sees their own message.
  if (outcome.decision === "approved_with_flag") {
    const { row } = await insertOrFindExistingDm({
      sender_id: senderUuid,
      recipient_id: recipientUuid,
      cohort_id: sharedCohortId,
      content: body.content ?? "",
      media_urls: pictures,
      ...extras,
      moderation_status: "flagged",
      keyword_flagged: false,
      ai_flagged: true,
      ai_flag_reason: outcome.reason,
      rejection_message: null,
      client_msg_id: clientMsgId,
    });
    return NextResponse.json({ message: sentRow(row), pendingReview: true }, { status: 201 });
  }

  const { row, isNew } = await insertOrFindExistingDm({
    sender_id: senderUuid,
    recipient_id: recipientUuid,
    cohort_id: sharedCohortId,
    content: body.content ?? "",
    media_urls: pictures,
    ...extras,
    moderation_status: "approved",
    keyword_flagged: false,
    ai_flagged: false,
    ai_flag_reason: null,
    rejection_message: null,
    client_msg_id: clientMsgId,
  });

  // A student writing to their tutor after hours is answered at once by the assistant, after this
  // response has gone, so sending is never held up by it. A double press is one message and one answer.
  if (isNew && pair.tutorUuid === recipientUuid && assistantAnswersNow()) {
    after(() =>
      answerInTutorChat({
        studentUuid: senderUuid,
        studentClerkId: userId,
        tutorUuid: recipientUuid,
        cohortId: sharedCohortId,
        messageId: row.id,
        message: body.content ?? "",
        question: body.question ?? null,
        told: danger,
      }).catch((error: unknown) =>
        console.error("[api/chat/dm] the after-hours answer failed:", error)
      )
    );
  }

  return NextResponse.json({ message: sentRow(row) }, { status: 201 });
}

const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 100;

export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const withClerkId = sp.get("withUserId");
  const from = sp.get("before");
  const before = from === null ? undefined : pageEnd(from);
  if (before === null) return NextResponse.json({ error: "Invalid before" }, { status: 400 });
  const limitRaw = parseInt(sp.get("limit") ?? "", 10);
  const limit = Math.min(
    MAX_LIMIT,
    Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : DEFAULT_LIMIT
  );
  if (!withClerkId) return NextResponse.json({ error: "Missing withUserId" }, { status: 400 });

  // the caller's id and role in one read of their row, beside the other person's id
  const [caller, otherUuid] = await Promise.all([
    fetchUserIdAndRole(userId),
    getUserUuidByClerkId(withClerkId),
  ]);
  if (!caller || !otherUuid)
    return NextResponse.json({ error: "User profile not found" }, { status: 404 });
  const callerUuid = caller.id;

  const closed = await closedChats(caller.id, [otherUuid]).catch(
    (e: unknown) => (console.error("[api/chat/dm] the chat could not be opened:", e), null)
  );
  if (!closed) return NextResponse.json({ error: "This chat could not be read." }, { status: 503 });
  if (closed.size > 0)
    return NextResponse.json({ closed: true, error: CHAT_CLOSED }, { status: 403 });

  // only ever the caller's own chat with this person
  const [rows, reviewed, isKept] = await Promise.all([
    listDirectMessages({ userUuidA: caller.id, userUuidB: otherUuid, limit, before }),
    reviewedBy(caller, [otherUuid]),
    chatsKept(caller),
  ]);

  // A stopped or held message is for its sender and its reviewers only: the other person is not told
  // that one was tried, or why it was stopped (src/lib/chat/shared.ts mayKnowOf).
  const visible = rows.filter(
    (r) => isKept(r) && mayKnowOf(r, { viewerId: callerUuid, reviews: reviewed.has(otherUuid) })
  );

  const [reactions, open] = await Promise.all([
    reactionsFor(
      "dm",
      visible.map((r) => r.id),
      callerUuid
    ),
    openPictures(visible),
  ]);

  const messages: PublicDirectMessage[] = visible.map((r) => {
    return {
      id: r.id,
      sender_id: r.sender_id,
      recipient_id: r.recipient_id,
      content: r.content,
      media_urls: open(r.media_urls),
      moderation_status: r.moderation_status,
      rejection_message: r.moderation_status === "rejected" ? r.rejection_message : null,
      created_at: r.created_at,
      read_at: r.read_at ?? null,
      parent_message_id: r.parent_message_id ?? null,
      from_assistant: r.from_assistant === true,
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
