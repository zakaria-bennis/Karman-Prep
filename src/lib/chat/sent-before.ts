import "server-only";
// The same press sent again (its answer was lost): the chat answers as it did the first time. The words are not
// checked again, and a stopped message is not counted a second time.
import { NextResponse } from "next/server";
import type { ChatMessageRow, DirectMessageRow } from "@/lib/supabase/queries/chat";
import { INTEGRITY_REJECTION_MESSAGE } from "@/lib/moderation/unchecked";
import { tutorReviews } from "./pause";
import { sentRow } from "./shared";
import { getStanding, GOOD_STANDING } from "./standing";
import { warningWords } from "./standing-words";

/** The answer, or null when the message has still to be sent on. */
export async function answerAgain(
  row: ChatMessageRow | DirectMessageRow | null,
  isStudent: boolean
): Promise<NextResponse | null> {
  if (!row) return null;
  if (row.moderation_status === "rejected") {
    const standing = isStudent ? await getStanding(row.sender_id) : GOOD_STANDING;
    const { paused } = standing;
    const warned =
      !paused && standing.strikes > 0 && row.rejection_message === INTEGRITY_REJECTION_MESSAGE;
    const tutor = (paused || warned) && (await tutorReviews(row.sender_id));
    return NextResponse.json(
      {
        rejected: true,
        message: row.rejection_message,
        ...(paused ? { paused, tutorReviews: tutor } : {}),
        ...(warned ? { warning: warningWords(tutor), tutorReviews: tutor } : {}),
      },
      { status: 400 }
    );
  }
  // kept, and its copy never reached Slack: the send goes on from there
  if (
    row.moderation_status === "approved" &&
    "channel_id" in row &&
    row.slack_message_ts?.startsWith("pending-")
  )
    return null;
  return NextResponse.json(
    {
      message: sentRow(row),
      ...(row.moderation_status === "flagged" ? { pendingReview: true } : {}),
    },
    { status: 201 }
  );
}
