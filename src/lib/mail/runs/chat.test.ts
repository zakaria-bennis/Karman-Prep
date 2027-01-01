// Who is emailed about chat (chat.ts), and what a reader turned off (../stops.ts).
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { drawMail } from "../mail";
import type { Run } from "./kit";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  closed: new Map<string, string>(),
  seats: new Set<string>(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", async () => {
  const { memorySupabase: db } = await import("@/test/memory-supabase");
  return { untypedAdmin: () => db(t.tables).client };
});
vi.mock("@/lib/chat/refunded", () => ({
  closedAmong: async () => ({ closed: t.closed, unread: new Set() }),
}));
vi.mock("@/lib/plans/class-seat", () => ({ closedClassSeats: async () => t.seats }));

import { chooseMail, isStopped, stopUpdates, stoppedBy } from "../stops";
import { announced, parentChat, studentChat, tutorChat } from "./chat";

// 2 PM Central
const now = new Date("2026-12-30T20:00:00Z");
const run = (at = now): Run => ({
  db: memorySupabase(t.tables).client as never,
  now: at,
  since: new Date(at.getTime() - 86_400_000).toISOString(),
});
const person = (id: string, first_name: string, role: string) => ({
  id,
  clerk_id: `c_${id}`,
  email: `${id}@example.com`,
  first_name,
  last_name: null,
  role,
  time_zone: "America/Chicago",
  goal_sat_score: null,
  created_at: "2026-01-01",
});
const dm = (from: string, to: string, created_at: string, more = {}) => ({
  id: `${from}${to}${created_at}`,
  sender_id: from,
  recipient_id: to,
  created_at,
  read_at: null,
  moderation_status: "approved",
  from_assistant: false,
  ...more,
});
beforeEach(() => {
  t.closed = new Map();
  t.seats = new Set();
  t.tables = {
    users: [
      person("maya", "Maya", "student"),
      person("ben", "Ben", "student"),
      person("elena", "Elena", "tutor"),
    ],
    direct_messages: [
      dm("elena", "maya", "2026-12-30T15:00:00Z"),
      dm("elena", "maya", "2026-12-30T16:00:00Z"),
      dm("maya", "elena", "2026-12-30T16:30:00Z"),
    ],
    mail_stops: [],
  };
});

it("tells each person of their unread messages, once a day, and never what they say", async () => {
  const [mine, ...rest] = await studentChat(run());
  expect(rest).toEqual([]);
  expect(mine).toMatchObject({ about: "day:2026-12-30", userId: "maya", to: "maya@example.com" });
  expect(mine.mail.subject).toBe("Elena wrote to you");
  expect(drawMail(mine.mail).text).toContain("2 messages are waiting in Chat.");
  const [theirs] = await tutorChat(run());
  expect(drawMail(theirs.mail).text).toContain("/tutor?page=chat&with=c_maya");
});

it("leaves out what was read, came just now, was refused, or came from the assistant", async () => {
  t.tables.direct_messages = [
    dm("elena", "maya", "2026-12-30T15:00:00Z", { read_at: "2026-12-30T15:05:00Z" }),
    dm("elena", "maya", "2026-12-30T19:00:00Z"),
    dm("elena", "maya", "2026-12-30T15:00:00Z", { moderation_status: "rejected" }),
    dm("elena", "maya", "2026-12-30T15:00:00Z", { from_assistant: true }),
  ];
  expect(await studentChat(run())).toEqual([]);
});

it("waits for the morning, and says nothing of a chat a refund closed", async () => {
  // 11 PM Central
  expect(await studentChat(run(new Date("2026-12-31T05:00:00Z")))).toEqual([]);
  t.closed = new Map([["elena", "maya"]]);
  expect(await studentChat(run())).toEqual([]);
});

it("sends an announcement to the class on its own, not to who read it or lost their seat", async () => {
  t.tables.chat_messages = [
    {
      id: "m1",
      channel_id: "ch",
      sender_id: "elena",
      content: "Bring your calculator.",
      created_at: "2026-12-30T19:50:00Z",
      message_type: "announcement",
      moderation_status: "approved",
    },
  ];
  t.tables.chat_channels = [{ id: "ch", cohort_id: "co" }];
  t.tables.cohort_members = [
    { cohort_id: "co", user_id: "maya", left_at: null },
    { cohort_id: "co", user_id: "ben", left_at: null },
  ];
  t.tables.chat_channel_reads = [
    { user_id: "ben", channel_id: "ch", scope: "announcements", read_at: "2026-12-30T19:55:00Z" },
  ];
  const due = await announced(run());
  expect(due).toMatchObject([{ about: "message:m1", userId: "maya" }]);
  expect(drawMail(due[0].mail).text).toContain("Bring your calculator.");
  t.seats = new Set(["c_maya"]);
  expect(await announced(run())).toEqual([]);
});

it("keeps one switch an email, beside the link that stops them all", async () => {
  expect(await stoppedBy("p1")).toEqual([]);
  await chooseMail("p1", "parent/week", false);
  await chooseMail("p1", "parent/sat-week", false);
  await chooseMail("p1", "parent/week", true);
  expect(await stoppedBy("p1")).toEqual(["parent/sat-week"]);
  await stopUpdates("p1");
  expect(await stoppedBy("p1")).toBe("all");
  // one turned on again after stopping all: the others stay off
  await chooseMail("p1", "parent/week", true);
  const left = await stoppedBy("p1");
  expect(isStopped(left, "parent/week")).toBe(false);
  expect(isStopped(left, "parent/exam-done")).toBe(true);
});

it("a parent hears of an answer they have not read, from the tutor or from support, in one email", async () => {
  const line = (id: string, author_role: string, created_at: string, more = {}) => ({
    id,
    parent_user_id: "rosa",
    student_user_id: "maya",
    author_role,
    author_user_id: "elena",
    read_at: null,
    created_at,
    ...more,
  });
  t.tables.users.push(person("rosa", "Rosa", "parent"));
  t.tables.parent_student_links = [{ parent_user_id: "rosa", student_user_id: "maya" }];
  t.tables.tutor_parent_messages = [
    line("1", "tutor", "2026-12-30T16:00:00Z"),
    // her own, one she read, and one too new
    line("2", "parent", "2026-12-30T15:00:00Z"),
    line("3", "tutor", "2026-12-30T15:30:00Z", { read_at: "2026-12-30T15:40:00Z" }),
    line("4", "tutor", "2026-12-30T19:00:00Z"),
  ];
  t.tables.family_messages = [line("5", "staff", "2026-12-30T14:00:00Z")];
  // a status has its own page, and about Leo, whom she is no longer connected to, she can read nothing
  t.tables.tutor_parent_messages.push(
    line("6", "tutor", "2026-12-30T15:00:00Z", { kind: "status" }),
    line("7", "tutor", "2026-12-30T15:10:00Z", { student_user_id: "leo" })
  );
  // not connected to Maya any more, or not yet
  t.tables.parent_student_links = [{ parent_user_id: "rosa", student_user_id: "ben" }];
  expect(await parentChat(run())).toEqual([]);
  t.tables.parent_student_links.push({ parent_user_id: "rosa", student_user_id: "maya" });
  const [due, ...more] = await parentChat(run());
  expect(more).toEqual([]);
  expect(due).toMatchObject({ userId: "rosa", about: "day:2026-12-30" });
  expect(due.mail.subject).toBe("Elena and Karman support wrote to you");
  expect(drawMail(due.mail).text).toMatch(/2 messages/);
  expect(drawMail(due.mail).text).toContain("child=maya&page=chat");
  // never at night
  expect(await parentChat(run(new Date("2026-12-31T08:00:00Z")))).toEqual([]);
});
