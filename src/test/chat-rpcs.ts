// The chat's database functions (supabase/migrations/20270101030000_chat_news.sql) over in-memory tables. The
// real ones are tested on Postgres in src/lib/chat/chat-news.pg.test.ts.
type Row = Record<string, unknown>;
type Tables = Record<string, Row[] | undefined>;
type Args = Record<string, unknown>;

const has = (rows: Row[] | undefined, match: Row) =>
  (rows ?? []).some((r) => Object.entries(match).every(([k, v]) => (r[k] ?? null) === v));
const time = (v: unknown) => Date.parse(String(v));

export const chatRpcs = (tables: Tables): Record<string, (args: Args) => unknown> => ({
  chat_beat: ({ p_user, p_typing, p_watch, p_only }) => {
    const all = (tables.chat_presence ??= []);
    const now = new Date().toISOString();
    const row = { user_id: p_user, seen_at: now, typing_in: p_typing, typing_at: p_typing && now };
    const at = all.findIndex((r) => r.user_id === p_user);
    if (at < 0) all.push(row);
    else all[at] = row;
    const writing = all.filter(
      (r) =>
        p_watch &&
        r.typing_in === p_watch &&
        time(r.typing_at) > Date.now() - 7000 &&
        r.user_id !== p_user &&
        (!p_only || r.user_id === p_only)
    );
    const people = (tables.users ?? []).filter((u) => writing.some((r) => r.user_id === u.id));
    return { typing: structuredClone(people), news: "" };
  },
  chat_threads: ({ p_user: me }) => {
    const role = (tables.users ?? []).find((u) => u.id === me)?.role;
    const staff = role === "tutor" || role === "admin";
    const teaches = (other: unknown, now: Row) =>
      has(tables.tutor_assignments, { tutor_user_id: me, student_user_id: other, ...now });
    const inClassOf = (other: unknown) =>
      (tables.cohort_members ?? []).some(
        (c) =>
          c.user_id === other &&
          !c.left_at &&
          has(tables.cohorts, { id: c.cohort_id, tutor_user_id: me })
      );
    const known = (tables.direct_messages ?? [])
      .filter((m) => m.sender_id === me || m.recipient_id === me)
      .filter((m) => m.moderation_status !== "rejected")
      .map((m) => ({ ...m, other: m.sender_id === me ? m.recipient_id : m.sender_id }) as Row)
      .filter((m) =>
        staff || m.cohort_id
          ? staff || has(tables.cohort_members, { user_id: me, cohort_id: m.cohort_id })
          : !teaches(m.other, {})
      )
      .filter(
        (m) =>
          m.moderation_status !== "flagged" ||
          m.sender_id === me ||
          role === "admin" ||
          (role === "tutor" && (teaches(m.other, { ended_at: null }) || inClassOf(m.other)))
      )
      .sort((a, b) => time(b.created_at) - time(a.created_at));
    return [...new Set(known.map((m) => m.other))].flatMap((other) => {
      const person = (tables.users ?? []).find((u) => u.id === other && u.clerk_id);
      const last = known.find((m) => m.other === other)!;
      if (!person) return [];
      return [
        {
          ...person,
          other_id: other,
          content: last.content,
          has_photo: !!(last.media_urls as unknown[] | null)?.length,
          from_me: last.sender_id === me,
          from_assistant: last.from_assistant === true,
          moderation_status: last.moderation_status,
          created_at: last.created_at,
          unread: known.filter((m) => m.other === other && m.sender_id === other && !m.read_at)
            .length,
        },
      ];
    });
  },
  chat_class_unread: ({ p_user, p_channels }) =>
    (p_channels as string[]).map((channel_id) => {
      const count = (scope: string) => {
        const read = (tables.chat_channel_reads ?? []).find(
          (r) => r.user_id === p_user && r.channel_id === channel_id && r.scope === scope
        );
        const from = read ? time(read.read_at) : Date.now() - 7 * 86_400_000;
        return (tables.chat_messages ?? []).filter(
          (m) =>
            m.channel_id === channel_id &&
            m.moderation_status === "approved" &&
            m.sender_id !== p_user &&
            (m.message_type === "announcement") === (scope === "announcements") &&
            Math.max(time(m.created_at), time(m.human_reviewed_at) || 0) > from
        ).length;
      };
      return { channel_id, chat: count("chat"), announcements: count("announcements") };
    }),
});
