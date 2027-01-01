import "server-only";
// What the Chat page keeps beside the words of a message (founder, 2026-11-16): reactions, a
// question sent with a message, who is typing, who is here, and what has been read. Every table
// here arrives with migration 20261117050000; until it has run, reads come back empty and nothing
// breaks.
import { readAll, readByIds } from "@/lib/db/read-all";
import { stillTeaches } from "@/lib/supabase/queries/chat";
import { createAdminClient } from "@/lib/supabase/server";
import { fullNameOr } from "@/lib/tutor-portal/person-name";
import { classTutorChatClosed } from "./refunded";
import type { SharedQuestion } from "./shared";

export type MessageKind = "channel" | "dm";

/** How a message was reacted to, as one person sees it: their own, and how many of each. */
export interface ReactionSummary {
  mine: string | null;
  counts: Record<string, number>;
}

export async function reactionsFor(
  kind: MessageKind,
  messageIds: string[],
  viewerUuid: string
): Promise<Map<string, ReactionSummary>> {
  const out = new Map<string, ReactionSummary>();
  if (messageIds.length === 0) return out;
  const supa = createAdminClient();
  // a full class reacts more than the thousand times one read gives back
  const given = await readAll((from, to) =>
    supa
      .from("chat_reactions")
      .select("message_id, user_id, reaction")
      .eq("message_kind", kind)
      .in("message_id", messageIds)
      .order("message_id")
      .order("user_id")
      .range(from, to)
  ).catch(() => []);
  for (const row of given) {
    const entry = out.get(row.message_id) ?? { mine: null, counts: {} };
    if (row.user_id === viewerUuid) entry.mine = row.reaction;
    else entry.counts[row.reaction] = (entry.counts[row.reaction] ?? 0) + 1;
    out.set(row.message_id, entry);
  }
  return out;
}

/** Sets, changes or (with null) takes back one person's reaction to one message. */
export async function setReaction(args: {
  kind: MessageKind;
  messageId: string;
  userUuid: string;
  reaction: string | null;
}): Promise<void> {
  const supa = createAdminClient();
  if (args.reaction === null) {
    const { error } = await supa
      .from("chat_reactions")
      .delete()
      .eq("message_kind", args.kind)
      .eq("message_id", args.messageId)
      .eq("user_id", args.userUuid);
    if (error) throw error;
    return;
  }
  const { error } = await supa.from("chat_reactions").upsert(
    {
      message_kind: args.kind,
      message_id: args.messageId,
      user_id: args.userUuid,
      reaction: args.reaction,
      created_at: new Date().toISOString(),
    },
    { onConflict: "message_kind,message_id,user_id" }
  );
  if (error) throw error;
}

/** The question kept on a message, when it has one and it is well formed. */
export function questionOf(value: unknown): SharedQuestion | null {
  if (!value || typeof value !== "object") return null;
  const q = value as Partial<SharedQuestion>;
  if (typeof q.prompt !== "string" || !Array.isArray(q.choices)) return null;
  return q as SharedQuestion;
}

/** A student's tutor: the tutor of their class, or their private tutor. A class's tutor is not theirs once
 *  their Cohort was refunded (refunded.ts); throws when that cannot be read. */
export async function tutorOf(
  studentUuid: string,
  /** The parent's page says when this didn't load, so there a failed read throws. */
  { strict = false }: { strict?: boolean } = {}
): Promise<{ tutorUuid: string; cohortId: string | null } | null> {
  const supa = createAdminClient();
  const { data: memberships, error: classError } = await supa
    .from("cohort_members")
    .select("cohort_id, cohorts(tutor_user_id)")
    .eq("user_id", studentUuid)
    .is("left_at", null)
    .order("joined_at", { ascending: false })
    .limit(1);
  if (strict && classError) throw classError;
  const first = (memberships ?? [])[0] as
    | { cohort_id: string; cohorts: { tutor_user_id: string | null } | null }
    | undefined;
  let unread: { cause: unknown } | null = null;
  if (first?.cohorts?.tutor_user_id) {
    const closed = await classTutorChatClosed(studentUuid).catch((cause: unknown) => {
      // the class could not be checked: their own tutor, when they have one, is still theirs
      if (!strict) throw cause;
      unread = { cause };
      return true;
    });
    if (!closed) return { tutorUuid: first.cohorts.tutor_user_id, cohortId: first.cohort_id };
  }
  const { data: own, error: ownError } = await supa
    .from("tutor_assignments")
    .select("tutor_user_id")
    .eq("student_user_id", studentUuid)
    .is("ended_at", null)
    .maybeSingle();
  if (strict && ownError) throw ownError;
  if (own?.tutor_user_id) return { tutorUuid: own.tutor_user_id, cohortId: null };
  if (unread) throw (unread as { cause: unknown }).cause;
  return null;
}

/** Whether two people may have a private chat, and the class it belongs to. Classmates may; so may
 *  a student and their own tutor (`cohortId` is null for a privately tutored student). */
export async function pairOf(
  aUuid: string,
  bUuid: string,
  sharedCohortId: string | null
): Promise<{ ok: boolean; cohortId: string | null; tutorUuid: string | null }> {
  if (sharedCohortId) return { ok: true, cohortId: sharedCohortId, tutorUuid: null };
  // strict: a tutor who could not be read is "try again", never "not your tutor"
  const [aTutor, bTutor] = await Promise.all([
    tutorOf(aUuid, { strict: true }),
    tutorOf(bUuid, { strict: true }),
  ]);
  const taught = aTutor?.tutorUuid === bUuid ? aTutor : bTutor?.tutorUuid === aUuid ? bTutor : null;
  // a tutor who has left is still named on the student's record, and has no chat with them
  if (!taught || !(await stillTeaches(taught.tutorUuid)))
    return { ok: false, cohortId: null, tutorUuid: null };
  return { ok: true, ...taught };
}

/** Which of these people this person reviews in chat, and so is shown a message of theirs that was
 *  stopped or is held: a tutor their own students, in a class or in Private; an admin everyone; anyone
 *  else nobody. A tutor who has left has no tutor's role, and reviews nobody. */
export async function reviewedBy(
  caller: { id: string; role: string | null },
  others: string[]
): Promise<Set<string>> {
  if (caller.role === "admin") return new Set(others);
  if (caller.role !== "tutor" || others.length === 0) return new Set();
  const supa = createAdminClient();
  const [own, taught] = await Promise.all([
    readByIds(others, async (some) => {
      const { data, error } = await supa
        .from("tutor_assignments")
        .select("student_user_id")
        .eq("tutor_user_id", caller.id)
        .is("ended_at", null)
        .in("student_user_id", some);
      if (error) throw error;
      return data;
    }),
    supa.from("cohorts").select("id").eq("tutor_user_id", caller.id),
  ]);
  if (taught.error) throw taught.error;
  const classes = new Set((taught.data ?? []).map((c) => c.id));
  const members = classes.size
    ? await readByIds(others, async (some) => {
        const { data, error } = await supa
          .from("cohort_members")
          .select("user_id, cohort_id")
          .is("left_at", null)
          .in("user_id", some);
        if (error) throw error;
        return data;
      })
    : [];
  return new Set([
    ...own.map((r) => r.student_user_id),
    ...members.filter((m) => classes.has(m.cohort_id)).map((r) => r.user_id),
  ]);
}

/** Which private messages are this person's to read. A tutor reads their students' while they are a tutor;
 *  anyone else reads what they wrote and were sent as a classmate or as the student. */
export async function chatsKept(caller: {
  id: string;
  role: string | null;
}): Promise<(m: { sender_id: string; recipient_id: string; cohort_id: string | null }) => boolean> {
  if (caller.role === "tutor" || caller.role === "admin") return () => true;
  const supa = createAdminClient();
  const [classes, taught] = await Promise.all([
    supa.from("cohort_members").select("cohort_id").eq("user_id", caller.id),
    supa.from("tutor_assignments").select("student_user_id").eq("tutor_user_id", caller.id),
  ]);
  if (classes.error) throw classes.error;
  if (taught.error) throw taught.error;
  const mine = new Set((classes.data ?? []).map((c) => c.cohort_id));
  const students = new Set((taught.data ?? []).map((a) => a.student_user_id));
  return (m) =>
    m.cohort_id
      ? mine.has(m.cohort_id)
      : !students.has(m.sender_id === caller.id ? m.recipient_id : m.sender_id);
}

/** Whether this person has anyone to write to: Karman's team, a class now, or a private tutor. */
export async function hasChat(caller: { id: string; role: string | null }): Promise<boolean> {
  if (caller.role === "tutor" || caller.role === "admin") return true;
  const supa = createAdminClient();
  const [classes, own] = await Promise.all([
    supa
      .from("cohort_members")
      .select("cohort_id")
      .eq("user_id", caller.id)
      .is("left_at", null)
      .limit(1),
    supa
      .from("tutor_assignments")
      .select("tutor_user_id")
      .eq("student_user_id", caller.id)
      .is("ended_at", null)
      .limit(1),
  ]);
  if (classes.error) throw classes.error;
  if (own.error) throw own.error;
  if (own.data?.length) return true;
  return !!classes.data?.length && !(await classTutorChatClosed(caller.id));
}

/** How long after the last sign of someone they still count as here, and as typing. */
export const HERE_MS = 90_000;
export const TYPING_MS = 7_000;

/** Notes that a person is here, and where they are typing (null when they are not). */
export async function markPresence(userUuid: string, typingIn: string | null): Promise<void> {
  const now = new Date().toISOString();
  await createAdminClient()
    .from("chat_presence")
    .upsert(
      { user_id: userUuid, seen_at: now, typing_in: typingIn, typing_at: typingIn ? now : null },
      { onConflict: "user_id" }
    );
}

/** Who is typing in a place right now, other than the person asking. */
export async function typingIn(place: string, exceptUuid: string): Promise<string[]> {
  const { data, error } = await createAdminClient()
    .from("chat_presence")
    .select("user_id")
    .eq("typing_in", place)
    .gt("typing_at", new Date(Date.now() - TYPING_MS).toISOString())
    .neq("user_id", exceptUuid);
  return error ? [] : (data ?? []).map((row) => row.user_id);
}

export async function isHere(userUuid: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("chat_presence")
    .select("seen_at")
    .eq("user_id", userUuid)
    .maybeSingle();
  if (error || !data) return false;
  return Date.now() - new Date(data.seen_at).getTime() < HERE_MS;
}

export type ReadScope = "chat" | "announcements";

export async function markChannelRead(
  userUuid: string,
  channelId: string,
  scope: ReadScope
): Promise<void> {
  await createAdminClient()
    .from("chat_channel_reads")
    .upsert(
      { user_id: userUuid, channel_id: channelId, scope, read_at: new Date().toISOString() },
      { onConflict: "user_id,channel_id,scope" }
    );
}

/** Never read: only the last week counts, so an old class chat does not arrive as a wall of red. */
const WEEK_MS = 7 * 86_400_000;
/** A message held for review is counted when it is let through this long after it was written, at most. It
 *  keeps the count to the newest part of the chat, which the database finds at once (the page asks each
 *  minute, for everyone in the class). */
const HELD_MS = 2 * WEEK_MS;

/** How many approved messages from other people have come since each was last read: written since, or held
 *  for review and let through since. */
export async function channelUnread(
  userUuid: string,
  channelId: string
): Promise<Record<ReadScope, number>> {
  const supa = createAdminClient();
  const { data: reads, error } = await supa
    .from("chat_channel_reads")
    .select("scope, read_at")
    .eq("user_id", userUuid)
    .eq("channel_id", channelId);
  if (error) return { chat: 0, announcements: 0 };
  const count = async (scope: ReadScope) => {
    const from =
      (reads ?? []).find((row) => row.scope === scope)?.read_at ??
      new Date(Date.now() - WEEK_MS).toISOString();
    const q = supa
      .from("chat_messages")
      .select("id", { count: "exact", head: true })
      .eq("channel_id", channelId)
      .eq("moderation_status", "approved")
      .neq("sender_id", userUuid)
      .gt("created_at", new Date(Date.parse(from) - HELD_MS).toISOString())
      .or(`created_at.gt.${from},human_reviewed_at.gt.${from}`);
    const { count: n } = await (scope === "announcements"
      ? q.eq("message_type", "announcement")
      : q.neq("message_type", "announcement"));
    return n ?? 0;
  };
  const [chat, announcements] = await Promise.all([count("chat"), count("announcements")]);
  return { chat, announcements };
}

/** The two names a list of people to write to shows for one of them (`none` is as for shortName). */
export function peerNames(
  user: Parameters<typeof shortName>[0],
  none?: string
): { displayName: string; realName: string } {
  const displayName = shortName(user, none);
  return { displayName, realName: fullNameOr(user, displayName) };
}

/** A name as classmates see it: first name and last initial. With no first name on file it is `none`, or what
 *  they are to a classmate: a tutor reading it passes "Student". */
export function shortName(
  user: {
    first_name: string | null;
    last_name: string | null;
    email?: string | null;
    role?: string | null;
  },
  none = calledAs(user.role)
): string {
  const first = user.first_name?.trim() || none;
  const last = (user.last_name ?? "").trim();
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

const calledAs = (role: string | null | undefined) =>
  role === "student" ? "Classmate" : role ? "Tutor" : "Someone";
