import "server-only";
/* Who is due an email about chat (founder, 2026-12-30): private messages that sat unread for some hours, one email a
 * day at most, and a class announcement, always its own. */
import { closedAmong } from "@/lib/chat/refunded";
import { closedClassSeats } from "@/lib/plans/class-seat";
import { SUPPORT } from "@/lib/tutor-parent/model";
import { announcement, chatWaiting } from "../chat";
import {
  HOUR,
  ago,
  between,
  links,
  nameOf,
  pages,
  parentsOf,
  people,
  rowsOf,
  today,
  type Due,
  type Reader,
  type Run,
} from "./kit";

/** A message is left this long first: most are read in Karman by then. */
const UNREAD_HOURS = 3;

/** For the readers with this role, in their own daytime. */
async function waiting(run: Run, role: "student" | "tutor"): Promise<Due[]> {
  const left = await pages<{ sender_id: string; recipient_id: string; created_at: string }>(
    (from, to) =>
      run.db
        .from("direct_messages")
        .select("sender_id, recipient_id, created_at")
        .is("read_at", null)
        .eq("moderation_status", "approved")
        // the assistant answers someone who is there
        .eq("from_assistant", false)
        .gte("created_at", run.since)
        .lte("created_at", ago(run.now, UNREAD_HOURS * HOUR))
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to)
  );
  const who = await people(
    run.db,
    left.flatMap((m) => [m.sender_id, m.recipient_id])
  );
  const out: Due[] = [];
  for (const id of new Set(left.map((m) => m.recipient_id))) {
    const p = who.get(id);
    if (!p?.email || p.role !== role || !between(run.now, p.time_zone, 9, 21)) continue;
    const mine = left.filter((m) => m.recipient_id === id);
    // a chat a refund closed is not opened any more; one that could not be checked waits for the next run
    const { closed, unread } = await closedAmong(id, [...new Set(mine.map((m) => m.sender_id))]);
    const open = mine.filter((m) => !closed.has(m.sender_id) && !unread.has(m.sender_id));
    if (!open.length) continue;
    const from = [...new Set(open.map((m) => m.sender_id))].flatMap((s) => who.get(s) ?? []);
    out.push({
      about: `day:${today(run.now, p.time_zone)}`,
      userId: id,
      to: p.email,
      mail: chatWaiting({
        from: from.map((s) => nameOf(s, "Someone")),
        count: open.length,
        url:
          role === "student"
            ? links.student("chat")
            : links.tutor(
                `?page=chat${from.length === 1 ? `&with=${encodeURIComponent(from[0].clerk_id)}` : ""}`
              ),
      }),
    });
  }
  return out;
}
export const studentChat: Reader = (run) => waiting(run, "student");
export const tutorChat: Reader = (run) => waiting(run, "tutor");

/** A parent's answers, from their student's tutor and from Karman support, by the same rule. */
export const parentChat: Reader = async (run) => {
  const left = <T>(table: string, author: string, columns: string) =>
    pages<T>((from, to) =>
      run.db
        .from(table)
        .select(columns)
        .eq("author_role", author)
        // a new status is no message, and shows on its own page
        .neq("kind", "status")
        .is("read_at", null)
        .gte("created_at", run.since)
        .lte("created_at", ago(run.now, UNREAD_HOURS * HOUR))
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to)
    );
  type Line = { parent_user_id: string; student_user_id: string; created_at: string };
  const [fromTutor, fromSupport] = await Promise.all([
    left<Line & { author_user_id: string | null }>(
      "tutor_parent_messages",
      "tutor",
      "parent_user_id, student_user_id, created_at, author_user_id"
    ),
    left<Line>("family_messages", "staff", "parent_user_id, student_user_id, created_at"),
  ]);
  const families = await parentsOf(
    run.db,
    [...fromTutor, ...fromSupport].map((m) => m.student_user_id)
  );
  const all = [
    ...fromTutor.map((m) => ({ ...m, by: m.author_user_id })),
    ...fromSupport.map((m) => ({ ...m, by: null })),
  ]
    // one no longer connected can't open the chat
    .filter((m) => families.get(m.student_user_id)?.some((p) => p.id === m.parent_user_id))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const who = await people(
    run.db,
    all.flatMap((m) => [m.parent_user_id, m.by ?? m.parent_user_id])
  );
  return [...new Set(all.map((m) => m.parent_user_id))].flatMap((id): Due[] => {
    const p = who.get(id);
    if (!p?.email || p.role !== "parent" || !between(run.now, p.time_zone, 9, 21)) return [];
    const mine = all.filter((m) => m.parent_user_id === id);
    const from = [
      ...new Set(mine.map((m) => (m.by ? nameOf(who.get(m.by), "The tutor") : SUPPORT))),
    ];
    return [
      {
        about: `day:${today(run.now, p.time_zone)}`,
        userId: id,
        to: p.email,
        mail: chatWaiting({
          from,
          count: mine.length,
          url: links.parent(mine[0].student_user_id, "chat"),
        }),
      },
    ];
  });
};

export const announced: Reader = async ({ db, since }) => {
  const posted = await pages<{
    id: string;
    channel_id: string;
    sender_id: string;
    content: string | null;
    created_at: string;
    channel: { cohort_id: string } | null;
  }>((from, to) =>
    db
      .from("chat_messages")
      .select("id, channel_id, sender_id, content, created_at, channel:chat_channels (cohort_id)")
      .eq("message_type", "announcement")
      .eq("moderation_status", "approved")
      .gte("created_at", since)
      .order("created_at")
      .order("id")
      .range(from, to)
  );
  const cohorts = [...new Set(posted.flatMap((m) => m.channel?.cohort_id ?? []))];
  if (!cohorts.length) return [];
  const [members, reads] = await Promise.all([
    rowsOf<{ cohort_id: string; user_id: string }>(cohorts, (part, from, to) =>
      db
        .from("cohort_members")
        .select("cohort_id, user_id")
        .in("cohort_id", part)
        .is("left_at", null)
        .order("cohort_id")
        .order("user_id")
        .range(from, to)
    ),
    rowsOf<{ user_id: string; channel_id: string; read_at: string }>(
      [...new Set(posted.map((m) => m.channel_id))],
      (part, from, to) =>
        db
          .from("chat_channel_reads")
          .select("user_id, channel_id, read_at")
          .in("channel_id", part)
          .eq("scope", "announcements")
          .order("user_id")
          .order("channel_id")
          .range(from, to)
    ),
  ]);
  const who = await people(db, [
    ...members.map((m) => m.user_id),
    ...posted.map((m) => m.sender_id),
  ]);
  const closed = await closedClassSeats([...who.values()].map((p) => p.clerk_id));
  return posted.flatMap((m) => {
    const words = m.content?.trim();
    if (!words) return [];
    const mail = announcement({
      tutor: nameOf(who.get(m.sender_id), "Your tutor"),
      words,
      url: links.student("chat"),
    });
    return members
      .filter((x) => x.cohort_id === m.channel?.cohort_id && x.user_id !== m.sender_id)
      .flatMap((x) => {
        const p = who.get(x.user_id);
        const read = reads.find((r) => r.user_id === x.user_id && r.channel_id === m.channel_id);
        if (!p || closed.has(p.clerk_id)) return [];
        // read in Karman already
        if (read && Date.parse(read.read_at) >= Date.parse(m.created_at)) return [];
        return [{ about: `message:${m.id}`, userId: p.id, to: p.email, mail }];
      });
  });
};
