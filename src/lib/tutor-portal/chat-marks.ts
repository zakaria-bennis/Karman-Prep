import "server-only";
// Which of a tutor's students were warned in chat or have their chats paused, for Today. A pause is there for as
// long as it lasts; a warning until a tutor has pressed Got it (chat_standing.reviewed_at). When either
// begins is in src/lib/chat/standing.ts.
import { noTableYet, type PauseReason } from "@/lib/chat/standing";
import { createAdminClient } from "@/lib/supabase/server";
import { chunks } from "./paged";
import type { ChatMark, RosterStudent } from "./types";

type Row = {
  user_id: string;
  integrity_strikes: number;
  paused_at: string | null;
  paused_reason: PauseReason | null;
  reviewed_at: string | null;
  updated_at: string;
};

const markOf = (r: Row): ChatMark[] =>
  r.paused_at
    ? [
        {
          studentId: r.user_id,
          kind: "paused",
          at: r.paused_at,
          reason: r.paused_reason === "content" ? "content" : "integrity",
        },
      ]
    : r.integrity_strikes > 0 &&
        (!r.reviewed_at || Date.parse(r.updated_at) > Date.parse(r.reviewed_at))
      ? [{ studentId: r.user_id, kind: "warned", at: r.updated_at }]
      : [];

export async function chatMarksOf(roster: readonly RosterStudent[]): Promise<ChatMark[]> {
  if (roster.length === 0) return [];
  try {
    const parts = await Promise.all(
      chunks(roster.map((s) => s.id)).map(async (some) => {
        const { data, error } = await createAdminClient()
          .from("chat_standing")
          .select("user_id, integrity_strikes, paused_at, paused_reason, reviewed_at, updated_at")
          .in("user_id", some);
        if (noTableYet(error)) return [];
        if (error) throw error;
        return (data ?? []) as Row[];
      })
    );
    return parts
      .flat()
      .sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at))
      .flatMap(markOf);
  } catch (e) {
    console.error("[tutor portal] the chat warnings and pauses could not be read:", e);
    return [];
  }
}
