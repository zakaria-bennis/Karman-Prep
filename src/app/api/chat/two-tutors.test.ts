// A student in one tutor's class who has Private sessions with another tutor: the chat names both as tutors, and a
// pause shuts them off from neither.
import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  down: "",
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "c_maya" }) }));
vi.mock("@/lib/plans/class-seat", () => ({ hasClassSeat: async () => true }));
vi.mock("@/lib/chat/refunded", () => ({ classTutorChatClosed: async () => false }));
vi.mock("@/lib/chat/provisioning", () => ({ ensureClassChats: async () => false }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return {
    createAdminClient: () =>
      memorySupabase(t.tables, { fails: (table) => table === t.down }).client,
  };
});
import { quietHere, tutorReviews } from "@/lib/chat/pause";
import { GET as me } from "./me/route";
import { POST as presence } from "./presence/route";

const person = (id: string, role: string) => ({
  id,
  clerk_id: `c_${id}`,
  role,
  first_name: id,
  last_name: "Lee",
});

beforeEach(() => {
  t.down = "";
  t.tables = {
    users: [
      person("maya", "student"),
      person("ana", "student"),
      person("tutor", "tutor"),
      person("own", "tutor"),
    ],
    cohorts: [{ id: "class", tutor_user_id: "tutor", archived_at: null }],
    cohort_members: ["maya", "ana"].map((user_id) => ({
      user_id,
      cohort_id: "class",
      left_at: null,
      joined_at: "2026-12-01",
      cohorts: { tutor_user_id: "tutor" },
    })),
    tutor_assignments: [
      { id: "a1", tutor_user_id: "own", student_user_id: "maya", ended_at: null },
    ],
    chat_channels: [
      { id: "room", cohort_id: "class", channel_type: "cohort_chat", display_name: "C" },
    ],
    chat_standing: [
      {
        user_id: "maya",
        integrity_strikes: 2,
        paused_at: "2026-12-20T00:00:00Z",
        paused_reason: "integrity",
      },
    ],
    chat_presence: [],
    chat_messages: [],
    chat_channel_reads: [],
  };
});

it("names the class's tutor and the Private one, each by themselves", async () => {
  expect(await (await me()).json()).toMatchObject({
    tutor: { clerkId: "c_tutor", name: "tutor L." },
    privateTutor: { clerkId: "c_own", name: "own L." },
  });
});

it("names one tutor once: the same for both, the Private sessions ended, or a tutor who has left", async () => {
  const named = async () => (await (await me()).json()).privateTutor;
  const [given] = t.tables.tutor_assignments;
  given.tutor_user_id = "tutor";
  expect(await named()).toBeUndefined();
  Object.assign(given, { tutor_user_id: "own", ended_at: "2026-12-20T00:00:00Z" });
  expect(await named()).toBeUndefined();
  given.ended_at = null;
  t.tables.users[3].role = "student";
  expect(await named()).toBeUndefined();
});

it("a Private tutor who could not be read is a failure, never left out", async () => {
  t.down = "tutor_assignments";
  expect((await me()).status).toBe(500);
});

it("a paused student is heard by both tutors, and by no classmate", async () => {
  expect(await quietHere("maya", "tutor")).toBe(false);
  expect(await quietHere("maya", "own")).toBe(false);
  expect(await quietHere("maya", "ana")).toBe(true);
  expect(await quietHere("maya", null)).toBe(true);
  await presence(
    new NextRequest("https://k.test/api", {
      method: "POST",
      body: JSON.stringify({ typing: { withClerkId: "c_own" } }),
    })
  );
  expect(t.tables.chat_presence[0]?.typing_in ?? null).not.toBeNull();
});

it("the Private tutor reviews a pause once the class is over", async () => {
  t.tables.cohorts[0].archived_at = "2026-12-28T00:00:00Z";
  expect(await tutorReviews("maya")).toBe(true);
  t.tables.tutor_assignments = [];
  expect(await tutorReviews("maya")).toBe(false);
});
