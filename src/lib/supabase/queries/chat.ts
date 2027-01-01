// ============================================================
// Chat queries — used by every /api/chat/* route. Service-role
// access; route handlers do their own auth + ownership checks
// before calling these.
// ============================================================

import { UNCHECKED } from "@/lib/moderation/unchecked";
import { closedClassSeats, hasClassSeat } from "@/lib/plans/class-seat";
import { untypedAdmin } from "@/lib/school/db";
import { createAdminClient } from "@/lib/supabase/server";
import type { SharedQuestion } from "@/lib/chat/shared";

export * from "./chat-moderation";

export type ChatMessageType = "cohort_message" | "qa_question" | "qa_answer" | "announcement";
export type ModerationStatus = "pending" | "approved" | "flagged" | "rejected";
export type HumanReviewAction = "approved" | "removed" | "warned";

export interface ChatChannelRow {
  id: string;
  slack_channel_id: string;
  cohort_id: string;
  channel_type: "cohort_chat" | "qa";
  display_name: string;
  created_at: string;
}

export interface ChatMessageRow {
  id: string;
  slack_message_ts: string;
  channel_id: string;
  sender_id: string;
  is_anonymous: boolean;
  display_name_override: string | null;
  message_type: ChatMessageType;
  content: string | null;
  media_urls: string[];
  parent_message_id: string | null;
  is_pinned: boolean;
  is_highlighted: boolean;
  moderation_status: ModerationStatus;
  keyword_flagged: boolean;
  ai_flagged: boolean;
  ai_flag_reason: string | null;
  human_reviewed: boolean;
  human_review_action: HumanReviewAction | null;
  human_reviewed_by: string | null;
  human_reviewed_at: string | null;
  rejection_message: string | null;
  cohort_label: string | null;
  created_at: string;
  updated_at: string;
  /** A question sent with the message (migration 20261117050000). */
  question?: unknown;
}

export interface DirectMessageRow {
  id: string;
  slack_dm_channel_id: string | null;
  slack_message_ts: string | null;
  sender_id: string;
  recipient_id: string;
  /** Null for a privately tutored student and their tutor. */
  cohort_id: string | null;
  content: string | null;
  media_urls: string[];
  read_at?: string | null;
  /** Migration 20261117050000: a question sent with it, the message it answers, and whether the
   *  after-hours assistant wrote it. */
  question?: unknown;
  parent_message_id?: string | null;
  from_assistant?: boolean;
  moderation_status: ModerationStatus;
  keyword_flagged: boolean;
  ai_flagged: boolean;
  ai_flag_reason: string | null;
  human_reviewed: boolean;
  human_review_action: HumanReviewAction | null;
  human_reviewed_by: string | null;
  human_reviewed_at: string | null;
  rejection_message: string | null;
  created_at: string;
}

// ─────────────────────────────────────────────────────────────
// Channel lookups
// ─────────────────────────────────────────────────────────────

export async function findChatChannelById(channelId: string): Promise<ChatChannelRow | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("chat_channels")
    .select("*")
    .eq("id", channelId)
    .maybeSingle();
  if (error) throw error;
  return (data as ChatChannelRow | null) ?? null;
}

/** All channels (cohort_chat + qa) for a given cohort. Returns 0, 1, or 2 rows. */
export async function findChannelsByCohort(cohortId: string): Promise<ChatChannelRow[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("chat_channels")
    .select("*")
    .eq("cohort_id", cohortId);
  if (error) throw error;
  return (data as ChatChannelRow[] | null) ?? [];
}

export interface InsertChatChannelInput {
  slack_channel_id: string;
  cohort_id: string;
  channel_type: "cohort_chat" | "qa";
  display_name: string;
}

export async function insertChatChannel(input: InsertChatChannelInput): Promise<ChatChannelRow> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("chat_channels").insert(input).select("*").single();
  if (error) throw error;
  return data as ChatChannelRow;
}

/** Is the user (UUID, and the same person's Clerk id) an active member of the given cohort, with the
 *  class open to them (plans/class-seat.ts)? A seat that cannot be read answers no.
 *
 *  Callers in chat routes typically already have the `channel` object
 *  (and therefore `channel.cohort_id`) from `findChatChannelById`, so
 *  this function takes the cohort id directly instead of doing its own
 *  channel lookup. Net effect: one DB round-trip per call (down from
 *  two), which is real wall-clock latency on every chat send / message
 *  fetch since this check sits on the hot path. */
export async function isStudentInCohort(
  studentUuid: string,
  cohortId: string,
  clerkId: string
): Promise<boolean> {
  const supabase = createAdminClient();
  const [{ count }, seat] = await Promise.all([
    supabase
      .from("cohort_members")
      .select("user_id", { count: "exact", head: true })
      .eq("cohort_id", cohortId)
      .eq("user_id", studentUuid)
      .is("left_at", null),
    hasClassSeat(clerkId).catch((error: unknown) => {
      console.error("[chat] the class seat could not be read:", error);
      return false;
    }),
  ]);
  return seat && (count ?? 0) > 0;
}

/** Is the user the tutor of the channel's cohort? */
export async function isTutorOfChannel(tutorUuid: string, channelId: string): Promise<boolean> {
  const supabase = createAdminClient();
  const { data: channel } = await supabase
    .from("chat_channels")
    .select("cohort_id, cohorts!inner(tutor_user_id, archived_at)")
    .eq("id", channelId)
    .maybeSingle();
  type ChannelTutorJoin = {
    cohort_id: string;
    cohorts: { tutor_user_id: string; archived_at: string | null } | null;
  } | null;
  const tj = channel as ChannelTutorJoin;
  // a class that was closed has no chat any more
  if (tj?.cohorts?.tutor_user_id !== tutorUuid || tj.cohorts.archived_at) return false;
  return stillTeaches(tutorUuid);
}

/** The class's tutor now, or null (none yet, or the class could not be read). */
export async function classTutorOf(cohortId: string): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from("cohorts")
    .select("tutor_user_id")
    .eq("id", cohortId)
    .maybeSingle();
  if (error) console.error("[chat] the class's tutor could not be read:", error.message);
  return data?.tutor_user_id ?? null;
}

/** Whether this person is a tutor (or admin) today. A class or a student can still name a tutor who has
 *  left: they lose the students' chats the moment their role changes. */
export async function stillTeaches(userUuid: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("users")
    .select("role")
    .eq("id", userUuid)
    .maybeSingle();
  if (error) throw error;
  return data?.role === "tutor" || data?.role === "admin";
}

/** Active mute on (student, channel)? */
export async function isStudentMuted(studentUuid: string, channelId: string): Promise<boolean> {
  const supabase = createAdminClient();
  const nowIso = new Date().toISOString();
  const { count, error } = await supabase
    .from("channel_mutes")
    .select("id", { count: "exact", head: true })
    .eq("student_id", studentUuid)
    .eq("channel_id", channelId)
    .or(`muted_until.is.null,muted_until.gt.${nowIso}`);
  if (error) throw error;
  return (count ?? 0) > 0;
}

/** Both users in the same active cohort, and is the class open to both? Returns the cohort id if yes. */
export async function findSharedCohort(
  userUuidA: string,
  userUuidB: string
): Promise<string | null> {
  const supabase = createAdminClient();
  const { data: aMemberships } = await supabase
    .from("cohort_members")
    .select("cohort_id")
    .eq("user_id", userUuidA)
    .is("left_at", null);
  if (!aMemberships || aMemberships.length === 0) return null;
  const aCohorts = aMemberships.map((m) => m.cohort_id);

  const { data: shared } = await supabase
    .from("cohort_members")
    .select("cohort_id")
    .eq("user_id", userUuidB)
    .in("cohort_id", aCohorts)
    .is("left_at", null)
    .limit(1);
  if (!shared || shared.length === 0) return null;
  const { data: people, error } = await supabase
    .from("users")
    .select("clerk_id")
    .in("id", [userUuidA, userUuidB]);
  try {
    if (error) throw error;
    const closed = await closedClassSeats((people ?? []).map((p) => p.clerk_id as string));
    return closed.size === 0 ? (shared[0].cohort_id as string) : null;
  } catch (e) {
    console.error("[chat] the class seats could not be read:", e);
    return null;
  }
}

// ─────────────────────────────────────────────────────────────
// Inserts (called by send route after moderation passes)
// ─────────────────────────────────────────────────────────────

export interface InsertChatMessageInput {
  slack_message_ts: string;
  channel_id: string;
  sender_id: string;
  is_anonymous: boolean;
  display_name_override: string | null;
  message_type: ChatMessageType;
  content: string;
  media_urls: string[];
  parent_message_id: string | null;
  moderation_status: ModerationStatus;
  keyword_flagged: boolean;
  ai_flagged: boolean;
  ai_flag_reason: string | null;
  rejection_message: string | null;
  cohort_label: string | null;
  /** A question sent with the message. */
  question?: SharedQuestion;
  /** Deterministic dedupe key — see src/lib/chat/idempotency.ts.
   *  When present, a partial unique index on (channel_id, client_msg_id)
   *  rejects a second insert (Postgres error code 23505) so the route
   *  can treat the duplicate as a no-op + return the existing row. */
  client_msg_id?: string | null;
}

/** Postgres error code returned by a unique-index violation. */
export const PG_UNIQUE_VIOLATION = "23505";

export async function insertChatMessage(input: InsertChatMessageInput): Promise<ChatMessageRow> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("chat_messages").insert(input).select("*").single();
  if (error) throw error;
  return data as ChatMessageRow;
}

/** Lookup the row that a 23505 collision refers to. The unique index
 *  is (channel_id, client_msg_id) so the (channel, key) pair is the
 *  natural lookup. */
export async function findChatMessageByClientMsgId(args: {
  channelId: string;
  clientMsgId: string;
}): Promise<ChatMessageRow | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("channel_id", args.channelId)
    .eq("client_msg_id", args.clientMsgId)
    .neq("moderation_status", "rejected")
    .maybeSingle();
  if (error) throw error;
  return (data as ChatMessageRow | null) ?? null;
}

/** Patch the row's slack_message_ts after a successful Slack post.
 *  Called by chat/send after the insert + Slack post both succeed. */
export async function updateChatMessageSlackTs(
  messageId: string,
  slackTs: string
): Promise<ChatMessageRow> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .update({ slack_message_ts: slackTs })
    .eq("id", messageId)
    .select("*")
    .single();
  if (error) throw error;
  return data as ChatMessageRow;
}

export interface InsertDirectMessageInput {
  sender_id: string;
  recipient_id: string;
  cohort_id: string | null;
  content: string;
  media_urls: string[];
  moderation_status: ModerationStatus;
  keyword_flagged: boolean;
  ai_flagged: boolean;
  ai_flag_reason: string | null;
  rejection_message: string | null;
  client_msg_id?: string | null;
  question?: SharedQuestion;
  parent_message_id?: string;
  from_assistant?: boolean;
}

/** Mirror of findChatMessageByClientMsgId for DMs. The unique index is
 *  (sender_id, recipient_id, client_msg_id). */
export async function findDirectMessageByClientMsgId(args: {
  senderUuid: string;
  recipientUuid: string;
  clientMsgId: string;
}): Promise<DirectMessageRow | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("direct_messages")
    .select("*")
    .eq("sender_id", args.senderUuid)
    .eq("recipient_id", args.recipientUuid)
    .eq("client_msg_id", args.clientMsgId)
    .neq("moderation_status", "rejected")
    .maybeSingle();
  if (error) throw error;
  return (data as DirectMessageRow | null) ?? null;
}

export async function insertDirectMessage(
  input: InsertDirectMessageInput
): Promise<DirectMessageRow> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("direct_messages").insert(input).select("*").single();
  if (error) throw error;
  return data as DirectMessageRow;
}

// ─────────────────────────────────────────────────────────────
// Reads (paginated)
// ─────────────────────────────────────────────────────────────

/** The same message sent before (the same key, lib/chat/idempotency.ts), stopped ones included: what the check
 *  said then is said again, and is not counted a second time. One the check could not be reached for is no
 *  answer, and is not given back. */
export async function findSentBefore<T extends "chat_messages" | "direct_messages">(
  table: T,
  senderUuid: string,
  clientMsgId: string
): Promise<(T extends "chat_messages" ? ChatMessageRow : DirectMessageRow) | null> {
  const { data, error } = await untypedAdmin()
    .from(table)
    .select("*")
    .eq("sender_id", senderUuid)
    .eq("client_msg_id", clientMsgId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  type Found = T extends "chat_messages" ? ChatMessageRow : DirectMessageRow;
  const rows = (data ?? []) as Found[];
  return (
    rows.find((r) => r.moderation_status !== "rejected") ??
    rows.find((r) => r.rejection_message !== UNCHECKED) ??
    null
  );
}

/** The oldest message of a page. Its id too: two messages can be of the same instant, and a page may end
 *  between them. */
export type PageEnd = { at: string; id: string };
const PAGE_END = /^(\d{4}-\d\d-\d\dT[\d:.]+(?:Z|[+-]\d\d:\d\d))~([0-9a-f-]{36})$/i;
/** As it stands in an address; null for anything else. */
export function pageEnd(text: string): PageEnd | null {
  const [, at, id] = PAGE_END.exec(text) ?? [];
  return at && id && !Number.isNaN(Date.parse(at)) ? { at, id } : null;
}
/** What to ask the next, older page with; null when this one was the last. */
export const nextPage = (rows: { created_at: string; id: string }[], limit: number) => {
  const last = rows.length === limit ? rows.at(-1) : undefined;
  return last ? `${last.created_at}~${last.id}` : null;
};
const olderThan = ({ at, id }: PageEnd) =>
  `created_at.lt."${at}",and(created_at.eq."${at}",id.lt.${id})`;

export async function listChatMessages(args: {
  channelId: string;
  limit: number;
  /** Where the page before this one ended (nextPage). Omit for the most recent page. */
  before?: PageEnd;
  /** Announcements alone. */
  only?: "announcements";
}): Promise<ChatMessageRow[]> {
  const supabase = createAdminClient();
  let q = supabase
    .from("chat_messages")
    .select("*")
    .eq("channel_id", args.channelId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(args.limit);
  if (args.only) q = q.eq("message_type", "announcement");
  if (args.before) q = q.or(olderThan(args.before));
  const { data, error } = await q;
  if (error) throw error;
  return (data as ChatMessageRow[] | null) ?? [];
}

export async function listDirectMessages(args: {
  userUuidA: string;
  userUuidB: string;
  limit: number;
  before?: PageEnd;
}): Promise<DirectMessageRow[]> {
  const supabase = createAdminClient();
  // Two OR'd legs cover both directions of the conversation.
  let q = supabase
    .from("direct_messages")
    .select("*")
    .or(
      `and(sender_id.eq.${args.userUuidA},recipient_id.eq.${args.userUuidB}),` +
        `and(sender_id.eq.${args.userUuidB},recipient_id.eq.${args.userUuidA})`
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(args.limit);
  if (args.before) q = q.or(olderThan(args.before));
  const { data, error } = await q;
  if (error) throw error;
  return (data as DirectMessageRow[] | null) ?? [];
}

// ─────────────────────────────────────────────────────────────
// Updates (pin / highlight)
// ─────────────────────────────────────────────────────────────

export async function setMessagePinned(messageId: string, pinned: boolean): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("chat_messages")
    .update({ is_pinned: pinned })
    .eq("id", messageId);
  if (error) throw error;
}

export async function setMessageHighlighted(
  messageId: string,
  highlighted: boolean
): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("chat_messages")
    .update({ is_highlighted: highlighted })
    .eq("id", messageId);
  if (error) throw error;
}

export async function findChatMessageById(messageId: string): Promise<ChatMessageRow | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("id", messageId)
    .maybeSingle();
  if (error) throw error;
  return (data as ChatMessageRow | null) ?? null;
}

export async function findDirectMessageById(messageId: string): Promise<DirectMessageRow | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("direct_messages")
    .select("*")
    .eq("id", messageId)
    .maybeSingle();
  if (error) throw error;
  return (data as DirectMessageRow | null) ?? null;
}
