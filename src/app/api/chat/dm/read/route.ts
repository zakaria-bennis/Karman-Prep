// ============================================================
// POST /api/chat/dm/read
//
// Body: { withClerkId: string }
//
// Marks all unread DMs sent FROM that user TO the caller as
// read (sets read_at = now()). Called by the chat shell when
// the user opens a DM thread or scrolls into focus.
//
// Idempotent — a no-op if there's nothing unread.
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { safeAuth as auth } from "@/lib/auth/dev-auth";
import { reviewedBy } from "@/lib/chat/extras";
import { closedChats } from "@/lib/chat/refunded";
import { CHAT_CLOSED } from "@/lib/chat/shared";
import { createAdminClient } from "@/lib/supabase/server";
import { fetchUserIdAndRole } from "@/lib/supabase/queries/admin";
import { getUserUuidByClerkId } from "@/lib/supabase/queries/bookings";
import type { ModerationStatus } from "@/lib/supabase/queries/chat";
import { readDmBodySchema } from "../../schemas";

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = readDmBodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      { status: 400 }
    );
  }
  const body = parsed.data;

  const [caller, otherUuid] = await Promise.all([
    fetchUserIdAndRole(userId),
    getUserUuidByClerkId(body.withClerkId),
  ]);
  if (!caller || !otherUuid) {
    return NextResponse.json({ error: "User profile not found" }, { status: 404 });
  }

  const closed = await closedChats(caller.id, [otherUuid]).catch(() => null);
  if (!closed) return NextResponse.json({ error: "Mark-read failed" }, { status: 503 });
  if (closed.size > 0)
    return NextResponse.json({ closed: true, error: CHAT_CLOSED }, { status: 403 });

  // one held for review has not been shown to them: it stays unread, and arrives as new once let through
  const shown: ModerationStatus[] = (await reviewedBy(caller, [otherUuid])).has(otherUuid)
    ? ["approved", "pending", "flagged", "rejected"]
    : ["approved", "pending"];
  const supa = createAdminClient();
  const { error, count } = await supa
    .from("direct_messages")
    .update({ read_at: new Date().toISOString() }, { count: "exact" })
    .eq("sender_id", otherUuid)
    .eq("recipient_id", caller.id)
    .in("moderation_status", shown)
    .is("read_at", null);

  if (error) {
    console.error("[api/chat/dm/read] update failed:", error);
    return NextResponse.json({ error: "Mark-read failed" }, { status: 500 });
  }

  return NextResponse.json({ marked: count ?? 0 });
}
