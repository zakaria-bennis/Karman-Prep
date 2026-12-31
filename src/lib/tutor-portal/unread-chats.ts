import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { closedAmong } from "@/lib/chat/refunded";
import { createAdminClient } from "@/lib/supabase/server";
import { rows } from "./paged";
import type { RosterStudent, UnreadChat } from "./types";

/** What students have written that the tutor has not opened, one row a student. */
export async function unreadChats(userId: string, roster: RosterStudent[]): Promise<UnreadChat[]> {
  if (roster.length === 0) return [];
  const got = await rows<{
    sender_id: string;
    content: string | null;
    question: unknown;
    created_at: string;
  }>(
    (createAdminClient() as unknown as SupabaseClient)
      .from("direct_messages")
      .select("sender_id, content, question, created_at")
      .eq("recipient_id", userId)
      .in(
        "sender_id",
        roster.map((s) => s.id)
      )
      .is("read_at", null)
      .neq("moderation_status", "rejected")
      .order("created_at", { ascending: false })
      .limit(200)
  );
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
