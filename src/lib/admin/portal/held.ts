import "server-only";
/*
 * Chat messages held for a look, and the ones kept out: who sent each, to whom, and why it was held.
 * Deciding on one is src/app/admin/moderation/actions.ts.
 */
import {
  listFlaggedChatMessages,
  listFlaggedDirectMessages,
  searchFlaggedMessages,
  type ModerationStatus,
} from "@/lib/supabase/queries/chat";
import { questionOf } from "@/lib/chat/extras";
import { questionText } from "@/lib/chat/shared";
import { openPictures } from "@/lib/chat/pictures";
import { adb, count, fullName, rows } from "./db";

export interface HeldMessage {
  kind: "chat" | "dm";
  id: string;
  said: string;
  /** The question sent with it, in full: letting the message through shows it to the others. */
  question: string | null;
  pictures: string[];
  why: string | null;
  at: string;
  sender: { id: string; name: string; warnings: number };
  /** The class chat it was for, or the person. */
  to: string;
}

export const MOST = 50;
type Name = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
};

/** How many there are in all; null when it cannot be counted. */
export async function heldInAll(kept: boolean): Promise<number | null> {
  const of = (table: "chat_messages" | "direct_messages") =>
    count(
      adb()
        .from(table)
        .select("*", { count: "exact", head: true })
        .eq("moderation_status", kept ? "rejected" : "flagged")
    );
  const [chat, dm] = await Promise.all([of("chat_messages"), of("direct_messages")]);
  return chat === null || dm === null ? null : chat + dm;
}

export async function loadHeld(kept: boolean, q?: string): Promise<HeldMessage[]> {
  const statuses: ModerationStatus[] = kept ? ["rejected"] : ["flagged"];
  const { chat, dm } = q
    ? await searchFlaggedMessages({ query: q, statuses, limit: MOST })
    : await Promise.all([
        listFlaggedChatMessages({ statuses, limit: MOST }),
        listFlaggedDirectMessages({ statuses, limit: MOST }),
      ]).then(([c, d]) => ({ chat: c, dm: d }));
  const db = adb();
  const people = [
    ...new Set([
      ...chat.map((m) => m.sender_id),
      ...dm.flatMap((m) => [m.sender_id, m.recipient_id]),
    ]),
  ];
  const rooms = [...new Set(chat.map((m) => m.channel_id))];
  const [users, channels, warned, open] = await Promise.all([
    people.length
      ? rows<Name>(db.from("users").select("id, first_name, last_name, email").in("id", people))
      : [],
    rooms.length
      ? rows<{ id: string; display_name: string | null }>(
          db.from("chat_channels").select("id, display_name").in("id", rooms)
        )
      : [],
    people.length
      ? rows<{ target_student_id: string }>(
          db
            .from("moderation_actions")
            .select("target_student_id")
            .eq("action_type", "warn")
            .in("target_student_id", people)
        )
      : [],
    openPictures([...chat, ...dm]),
  ]);
  const name = new Map(users.map((u) => [u.id, fullName(u)]));
  const sender = (id: string) => ({
    id,
    name: name.get(id) ?? "Someone",
    warnings: warned.filter((w) => w.target_student_id === id).length,
  });
  const asked = (m: object) => {
    const q = questionOf((m as { question?: unknown }).question);
    return q && questionText(q);
  };
  const why = (m: { ai_flag_reason: string | null; keyword_flagged: boolean }) =>
    m.ai_flag_reason ?? (m.keyword_flagged ? "A word on the list" : null);
  return [
    ...chat.map((m) => ({
      kind: "chat" as const,
      id: m.id,
      said: m.content ?? "",
      question: asked(m),
      pictures: open(m.media_urls),
      why: why(m),
      at: m.created_at,
      sender: sender(m.sender_id),
      to: channels.find((c) => c.id === m.channel_id)?.display_name ?? "A class chat",
    })),
    ...dm.map((m) => ({
      kind: "dm" as const,
      id: m.id,
      said: m.content ?? "",
      question: asked(m),
      pictures: open(m.media_urls),
      why: why(m),
      at: m.created_at,
      sender: sender(m.sender_id),
      to: name.get(m.recipient_id) ?? "Someone",
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, MOST);
}
