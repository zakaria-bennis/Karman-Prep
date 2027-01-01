// What the live chat's routes say, and how a message of theirs is shown (chatLive.ts).
import { steadyLinks } from "@/lib/chat/media";
import type { SharedQuestion } from "@/lib/chat/shared";
import type { Msg, Reaction, Thread } from "./chatStore";

export type Reactions = { mine: string | null; counts: Record<string, number> };
export type Status = "pending" | "approved" | "flagged" | "rejected";
export type Common = {
  id: string;
  content: string | null;
  media_urls: string[];
  moderation_status: Status;
  rejection_message: string | null;
  created_at: string;
  parent_message_id: string | null;
  reactions?: Reactions;
  question?: SharedQuestion | null;
};
export type ClassMessage = Common & {
  display_name: string;
  /** Their account; not said of an anonymous message, nor by an older server. */
  sender?: string | null;
  is_self: boolean;
  message_type: string;
  from_tutor?: boolean;
};
export type DirectMessage = Common & {
  sender_id: string;
  read_at?: string | null;
  from_assistant?: boolean;
};
export type ThreadEntry = {
  otherClerkId: string;
  displayName: string;
  lastMessagePreview: string | null;
  /** Absent from an older server: then the last line is taken as the other person's. */
  lastFromMe?: boolean;
  /** The assistant answered last, for the tutor. */
  lastFromAssistant?: boolean;
  lastMessageAt: string;
  unreadCount: number;
  notLoaded?: boolean;
};
export type Peer = { clerkId: string; displayName: string };
export type Me = {
  selfUuid?: string;
  classes?: { id: string; name: string }[];
  staff?: boolean;
  tutor?: { clerkId: string; name: string; here: boolean } | null;
  /** Their Private tutor, when the class has another. */
  privateTutor?: { clerkId: string; name: string; here: boolean };
  /** A refund has closed the chat with the class's tutor. */
  tutorClosed?: boolean;
  /** What is unread in each class. */
  marks?: Record<string, { chat: number; announcements: number }>;
  /** Changes when anything in this person's chats does (api/chat/presence). */
  news?: string;
  afterHours?: boolean;
  paused?: boolean;
  tutorReviews?: boolean;
};
/** Where a tutor is: after hours the assistant answers for any of them. */
export const presenceOf = (me: Me, tutor = me.tutor) =>
  me.afterHours ? ("after" as const) : tutor?.here ? ("online" as const) : ("offline" as const);
export type SendAnswer = {
  rejected?: boolean;
  message?: unknown;
  warning?: string;
  paused?: boolean;
  closed?: boolean;
  tutorReviews?: boolean;
  error?: string;
};

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const json = async <T>(
  url: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; body: T }> => {
  const res = await fetch(url, init);
  return { ok: res.ok, status: res.status, body: (await res.json().catch(() => ({}))) as T };
};
export const post = <T>(url: string, body: unknown) =>
  json<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
/** Sent without waiting: a lost connection is no error here, the next read puts it right. */
export const quietly = (going: Promise<unknown>) => void going.catch(() => undefined);

/** Reactions as the page keeps them: the student's own under "me", one entry for each other. */
const reacted = (r?: Reactions): Record<string, Reaction> => {
  const out: Record<string, Reaction> = {};
  if (!r) return out;
  if (r.mine) out.me = r.mine as Reaction;
  let n = 0;
  for (const [how, count] of Object.entries(r.counts))
    for (let i = 0; i < count; i++) out[`other${n++}`] = how as Reaction;
  return out;
};

const steady = steadyLinks();
/** A message from the live chat, as the page shows one. */
export const shown = (m: Common, from: string, read = false): Msg => ({
  id: m.id,
  from,
  at: new Date(m.created_at).getTime(),
  // held for review: the others see a placeholder until a person has looked
  text: m.content ?? (m.moderation_status === "flagged" ? "Waiting for review" : ""),
  photo: m.media_urls[0] && steady(m.media_urls[0]),
  question: m.question ?? undefined,
  replyTo: m.parent_message_id ?? undefined,
  reactions: reacted(m.reactions),
  ...(from === "me"
    ? m.moderation_status === "rejected"
      ? { state: "blocked" as const, note: m.rejection_message ?? undefined }
      : { state: read ? ("read" as const) : ("sent" as const) }
    : {}),
});

/** The address of a chat's messages: the newest, or those before a page. */
export const urlOf = (
  thread: Pick<Thread, "kind" | "channelId" | "peerId">,
  before?: string | null
) =>
  (thread.channelId
    ? `/api/chat/messages?channelId=${encodeURIComponent(thread.channelId)}&limit=80` +
      (thread.kind === "news" ? "&only=announcements" : "")
    : `/api/chat/dm?withUserId=${encodeURIComponent(thread.peerId ?? "")}&limit=60`) +
  (before ? `&before=${encodeURIComponent(before)}` : "");

/** Where a private chat stands: its newest message, and how many are unread. The count tells of a message let
 *  through after a review: it is older than the newest one, which stays the same. */
export const stampOf = (e?: ThreadEntry) => (e ? `${e.lastMessageAt} ${e.unreadCount}` : "");

/** What the page holds of a class: its announcements and its chat. By the class, not by the chat's id: a student
 *  moved to another class has the same two ids there. */
export const heldOf = (threads: Thread[], channelId: string) =>
  (["news", "class"] as const).map((kind) =>
    threads.find((t) => t.kind === kind && t.channelId === channelId)
  );
