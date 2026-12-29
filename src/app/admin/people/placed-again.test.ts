// A student whose Cohort was refunded is placed by an admin in the class they never left: the chat with its
// tutor opens again, both ways. The real action and the real chat routes, with invented people.
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  as: "",
  down: "",
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/server", async (real) => ({
  ...(await real<typeof import("next/server")>()),
  after: (run: () => unknown) => void run(),
}));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ clerkId: "c_admin", userId: "admin" }),
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: t.as }) }));
vi.mock("@clerk/nextjs/server", () => ({ currentUser: async () => null }));
vi.mock("@/lib/security/rate-limit", () => ({ withinLimit: async () => true }));
vi.mock("@/lib/chat-assistant/alert", () => ({ alertChatDanger: () => undefined }));
vi.mock("@/lib/chat-assistant/answer", () => ({
  answerInTutorChat: async () => {},
  assistantAnswersNow: () => false,
}));
vi.mock("@/lib/moderation/pipeline", () => ({
  moderateMessage: async () => ({ decision: "approved" }),
}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return {
    createAdminClient: () =>
      memorySupabase(t.tables, { fails: (table) => table === t.down }).client,
  };
});
import { GET as readDms, POST as sendDm } from "@/app/api/chat/dm/route";
import { placeInClass } from "./actions";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const [MAYA, TUTOR, CLASS] = [id(1), id(2), id(3)];
const JOINED = "2026-12-01T00:00:00.000Z";
const OFF = "2026-12-20T10:00:00.000Z";
const place = () => placeInClass({ userId: MAYA, cohortId: CLASS });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  t.down = "";
  t.tables = {
    users: [
      { id: MAYA, clerk_id: "c_maya", role: "student", first_name: "Maya", email: "m@example.com" },
      { id: TUTOR, clerk_id: "c_tutor", role: "tutor", first_name: "Tia", email: "t@example.com" },
    ],
    cohorts: [{ id: CLASS, name: "Tuesday", max_size: 6, archived_at: null, tutor_user_id: TUTOR }],
    cohort_members: [{ user_id: MAYA, cohort_id: CLASS, left_at: null, joined_at: JOINED }],
    tutor_assignments: [],
    direct_messages: [],
    chat_reactions: [],
    chat_standing: [],
    chat_presence: [],
    plan_grants: [
      {
        id: "g",
        user_id: "c_maya",
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_test_again",
        expires_at: null,
        revoked_at: OFF,
      },
    ],
    seat_reservations: [
      {
        id: "r",
        stripe_checkout_session_id: "cs_test_again",
        status: "cancelled",
        updated_at: OFF,
      },
    ],
  };
});

const both = async () => {
  const out: number[] = [];
  for (const [who, other] of [
    ["c_maya", "c_tutor"],
    ["c_tutor", "c_maya"],
  ]) {
    t.as = who;
    const body = JSON.stringify({ recipientId: other, content: "hello" });
    out.push(
      (await sendDm(new NextRequest("https://k.test/api", { method: "POST", body }))).status
    );
    out.push((await readDms(new NextRequest(`https://k.test/api?withUserId=${other}`))).status);
  }
  return out;
};

it("opens the chat for a refunded student placed again in the same class", async () => {
  expect(await both()).toEqual([403, 403, 403, 403]);
  expect(await place()).toEqual({
    ok: true,
    message: "Placed in Tuesday again. Their chat with its tutor is open.",
  });
  expect(await both()).toEqual([201, 200, 201, 200]);
  // the one seat, dated from now
  expect(t.tables.cohort_members).toHaveLength(1);
  // a second press changes nothing
  const seat = structuredClone(t.tables.cohort_members);
  expect(await place()).toEqual({ ok: true, message: "Already in Tuesday." });
  expect(t.tables.cohort_members).toEqual(seat);
});

it("leaves the seat of anyone else in the class as it was", async () => {
  t.tables.plan_grants = [];
  expect(await place()).toEqual({ ok: true, message: "Already in Tuesday." });
  expect(t.tables.cohort_members[0].joined_at).toBe(JOINED);
});

it("changes nothing when the refund cannot be read", async () => {
  t.down = "plan_grants";
  expect((await place()).ok).toBe(false);
  expect(t.tables.cohort_members[0].joined_at).toBe(JOINED);
});
