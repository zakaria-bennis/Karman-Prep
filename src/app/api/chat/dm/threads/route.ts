// ============================================================
// GET /api/chat/dm/threads
//
// Returns the caller's distinct DM threads — one entry per
// other-party — sorted by most-recent activity. Each entry
// carries the last message preview, the timestamp, and the
// caller's unread count.
//
// Powers the chat shell's left sidebar (engaged conversations)
// and lets the UI pull threads with new messages to the top
// without a full reload.
// ============================================================

import { NextResponse } from "next/server";
import { safeAuth as auth } from "@/lib/auth/dev-auth";
import { peerNames } from "@/lib/chat/extras";
import { closedAmong } from "@/lib/chat/refunded";
import { untypedAdmin } from "@/lib/school/db";
import { fetchUserIdAndRole } from "@/lib/supabase/queries/admin";

interface ThreadEntry {
  /** Other party's Clerk id (used by /api/chat/dm send + read). */
  otherClerkId: string;
  /** First-name + last-initial preview. */
  displayName: string;
  /** Real name. */
  realName: string;
  /** Last message text (truncated to 140 chars; null if image-only). */
  lastMessagePreview: string | null;
  /** The last message is the caller's own (the list shows it as theirs, not the other person's). */
  lastFromMe: boolean;
  /** It is the assistant's, which writes under the tutor's account. */
  lastFromAssistant?: true;
  lastMessageAt: string;
  /** Unread = messages from other → me, read_at IS NULL. */
  unreadCount: number;
  /** Whether a refund closed this one could not be read: its words are not here. */
  notLoaded?: true;
}

type Row = {
  other_id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
  role: string;
  content: string | null;
  has_photo: boolean;
  from_me: boolean;
  from_assistant: boolean;
  moderation_status: string;
  created_at: string;
  unread: number;
};

const previewOf = (r: Row): string | null => {
  // held for review: the other person's words are not shown until someone has looked
  if (r.moderation_status === "flagged" && !r.from_me) return null;
  if (!r.content) return r.has_photo ? "📷 Photo" : null;
  const trimmed = r.content.replace(/\s+/g, " ").trim();
  return trimmed.length > 140 ? trimmed.slice(0, 137) + "…" : trimmed;
};

/** The chats and their counts come from the database (public.chat_threads), one row for each person, which
 *  leaves out what the caller may not know of. */
export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const caller = await fetchUserIdAndRole(userId);
  if (!caller) return NextResponse.json({ error: "User profile not found" }, { status: 404 });

  const { data, error } = await untypedAdmin().rpc("chat_threads", { p_user: caller.id });
  if (error) {
    console.error("[api/chat/dm/threads] query failed:", error);
    return NextResponse.json({ error: "Thread query failed" }, { status: 500 });
  }
  const rows = (data ?? []) as Row[];
  const staff = caller.role === "tutor" || caller.role === "admin";

  // a chat a refund has closed is not listed (refunded.ts)
  const checked = await closedAmong(
    caller.id,
    rows.map((r) => r.other_id)
  ).catch((e: unknown) => (console.error("[api/chat/dm/threads] not checked:", e), null));
  if (!checked) return NextResponse.json({ error: "Thread query failed" }, { status: 503 });

  const threads: ThreadEntry[] = rows
    .filter((r) => !checked.closed.has(r.other_id))
    .map((r) => {
      const notLoaded = checked.unread.has(r.other_id);
      return {
        otherClerkId: r.clerk_id,
        ...peerNames(r, staff ? "Student" : undefined),
        lastMessagePreview: notLoaded ? null : previewOf(r),
        lastFromMe: r.from_me && !r.from_assistant,
        ...(r.from_assistant ? { lastFromAssistant: true } : {}),
        lastMessageAt: r.created_at,
        unreadCount: Number(r.unread),
        ...(notLoaded ? { notLoaded } : {}),
      };
    });
  return NextResponse.json({ threads });
}
