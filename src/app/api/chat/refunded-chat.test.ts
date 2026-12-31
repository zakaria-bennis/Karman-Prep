// The chat with a class's tutor closes, both ways, when the student's Cohort is refunded (founder,
// 2026-12-29), and stays as it was for everyone else. Asked of the real routes, with invented people.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  as: "",
  down: "",
  outcome: {} as Record<string, unknown>,
  told: vi.fn(),
  /** What Stripe says of a checkout: refunded in full, or not. */
  checkout: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", async (real) => ({
  ...(await real<typeof import("next/server")>()),
  after: (run: () => unknown) => void run(),
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: t.as }) }));
vi.mock("@clerk/nextjs/server", () => ({ currentUser: async () => null }));
vi.mock("@/lib/security/rate-limit", () => ({ withinLimit: async () => true }));
vi.mock("@/lib/chat/provisioning", () => ({ ensureClassChats: async () => false }));
vi.mock("@/lib/chat-assistant/alert", () => ({ alertChatDanger: t.told }));
vi.mock("@/lib/chat-assistant/answer", () => ({
  answerInTutorChat: async () => {},
  assistantAnswersNow: () => false,
}));
vi.mock("@/lib/moderation/pipeline", () => ({ moderateMessage: async () => t.outcome }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: { checkout: { sessions: { retrieve: t.checkout } } },
}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return {
    createAdminClient: () =>
      memorySupabase(t.tables, { fails: (table) => table === t.down }).client,
  };
});
import { GET as readDms, POST as sendDm } from "./dm/route";
import { POST as markRead } from "./dm/read/route";
import { GET as threads } from "./dm/threads/route";
import { GET as me } from "./me/route";
import { POST as react } from "./react/route";
import { POST as upload } from "./upload/route";
import { tutorChat } from "@/lib/parent/view-server";
import { CHAT_CLOSED } from "@/lib/chat/shared";
import { CONTACT } from "@/lib/marketing/offer";
import { DANGER_STOPPED } from "@/lib/moderation/danger";

const M = (n: number) => `00000000-0000-4000-8000-00000000abc${n}`;
const OFF = "2026-12-20T10:00:00.000Z";
const person = (id: string, role: string) => ({
  id,
  clerk_id: `c_${id}`,
  role,
  first_name: id,
  last_name: "Lee",
  email: `${id}@example.com`,
});
let n = 0;
/** A Cohort Maya bought. `refunded`: her seat's reservation was cancelled with it, at `refundedAt`. */
const bought = (revoked_at: string | null, refunded = false, refundedAt = revoked_at) => {
  const ref = `cs_test_${n++}`;
  t.tables.seat_reservations.push({
    id: ref,
    stripe_checkout_session_id: ref,
    status: refunded ? "cancelled" : "placed",
    updated_at: refunded ? refundedAt : "2026-11-01T00:00:00.000Z",
  });
  t.tables.plan_grants.push({
    id: `g_${ref}`,
    sponsor_user_id: null,
    starts_at: "2026-11-01T00:00:00.000Z",
    created_at: "2026-11-01T00:00:00.000Z",
    user_id: "c_maya",
    plan_id: "cohort",
    source: "purchase",
    source_ref: ref,
    expires_at: null,
    revoked_at,
  });
};
const taughtBy = (tutor_user_id: string) =>
  t.tables.tutor_assignments.push({
    id: `a_${tutor_user_id}`,
    student_user_id: "maya",
    tutor_user_id,
    ended_at: null,
  });
const message = (k: number, sender_id: string, recipient_id: string, cohort_id: string | null) => ({
  id: M(k),
  sender_id,
  recipient_id,
  cohort_id,
  content: `message ${k}`,
  media_urls: [],
  moderation_status: "approved",
  rejection_message: null,
  read_at: null,
  created_at: `2026-12-1${k}T10:00:00Z`,
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  t.down = "";
  t.outcome = { decision: "approved" };
  t.told.mockReset();
  t.checkout.mockReset().mockResolvedValue({
    payment_intent: { latest_charge: { refunded: false, amount: 9500, amount_refunded: 0 } },
  });
  t.tables = {
    users: [
      person("maya", "student"),
      person("ana", "student"),
      person("tutor", "tutor"),
      person("own", "tutor"),
    ],
    cohorts: [{ id: "class", tutor_user_id: "tutor" }],
    cohort_members: ["maya", "ana"].map((user_id) => ({
      user_id,
      cohort_id: "class",
      left_at: null,
      joined_at: "2026-12-01T00:00:00.000Z",
    })),
    tutor_assignments: [],
    seat_reservations: [],
    plan_grants: [],
    direct_messages: [message(1, "maya", "tutor", "class"), message(2, "tutor", "maya", "class")],
    chat_channels: [],
    chat_reactions: [],
    chat_standing: [],
    chat_presence: [],
    chat_messages: [],
    chat_channel_reads: [],
  };
});

const post = (body: unknown) =>
  new NextRequest("https://k.test/api", { method: "POST", body: JSON.stringify(body) });
const ask = {
  send: (to: string) => sendDm(post({ recipientId: `c_${to}`, content: "hello" })),
  read: (to: string) => readDms(new NextRequest(`https://k.test/api?withUserId=c_${to}`)),
  mark: (to: string) => markRead(post({ withClerkId: `c_${to}` })),
  react: () => react(post({ kind: "dm", messageId: M(1), reaction: "up" })),
};
const listed = async (who: string) => {
  t.as = `c_${who}`;
  const body = (await (await threads()).json()) as { threads: { otherClerkId: string }[] };
  return body.threads.map((x) => x.otherClerkId);
};
const meOf = async (who: string) => {
  t.as = `c_${who}`;
  return (await me()).json();
};
const photoFrom = (who: string) => {
  t.as = `c_${who}`;
  return upload(new NextRequest("https://k.test/api", { method: "POST" }));
};

/** Every way in, from both sides, answers as `closed` says. */
async function chatIs(closed: boolean, tutor = "tutor") {
  for (const [who, other] of [
    ["maya", tutor],
    [tutor, "maya"],
  ]) {
    t.as = `c_${who}`;
    for (const way of ["send", "read", "mark"] as const) {
      const res = await ask[way](other);
      if (closed) {
        expect([who, way, res.status]).toEqual([who, way, 403]);
        expect(await res.json()).toEqual({ closed: true, error: CHAT_CLOSED });
      } else expect([who, way, res.ok]).toEqual([who, way, true]);
    }
    if (tutor === "tutor") expect((await ask.react()).status).toBe(closed ? 403 : 200);
    expect((await listed(who)).includes(`c_${other}`)).toBe(!closed);
  }
}

describe("a refunded Cohort", () => {
  it("closes the tutor's chat both ways, keeps its messages and points to the support email", async () => {
    bought(OFF, true);
    const before = structuredClone(t.tables.direct_messages);
    await chatIs(true);
    expect(t.tables.direct_messages).toEqual(before);
    expect(t.tables.chat_reactions).toEqual([]);
    expect(CHAT_CLOSED).toContain(CONTACT.support);
    expect(await meOf("maya")).toMatchObject({ tutor: null, tutorClosed: true, classes: [] });
    const photo = await photoFrom("maya");
    expect([photo.status, await photo.json()]).toEqual([403, { error: CHAT_CLOSED }]);
    // and to the parent, who could read it while the plan was on (founder, 2026-12-30)
    const { createAdminClient } = await import("@/lib/supabase/server");
    const kept = await tutorChat(createAdminClient() as never, "maya");
    expect(kept).toEqual({ tutor: null, lines: [] });
  });

  it("a parent reads a Private chat until every package is taken back", async () => {
    const { createAdminClient } = await import("@/lib/supabase/server");
    const read = () => tutorChat(createAdminClient() as never, "maya");
    t.tables.cohort_members = [];
    t.tables.tutor_assignments = [
      { student_user_id: "maya", tutor_user_id: "own", ended_at: null, started_at: OFF },
    ];
    t.tables.direct_messages = [message(1, "maya", "own", null), message(2, "own", "maya", null)];
    // a tutor of their own, with no package: nothing to take back
    expect((await read()).lines).toHaveLength(2);
    const pack = { user_id: "c_maya", plan_id: "private-20", source: "purchase" };
    t.tables.plan_grants = [
      { ...pack, id: "g1", revoked_at: OFF },
      { ...pack, id: "g2", revoked_at: null },
    ];
    expect((await read()).lines).toHaveLength(2);
    t.tables.plan_grants[1].revoked_at = OFF;
    expect((await read()).lines).toEqual([]);
  });

  it("is known from its charge when it had no reservation", async () => {
    bought(OFF);
    t.tables.seat_reservations = [];
    t.checkout.mockResolvedValue({
      payment_intent: { latest_charge: { refunded: true, amount: 9500, amount_refunded: 9500 } },
    });
    await chatIs(true);
    // asked once, not on every read
    expect(t.checkout).toHaveBeenCalledTimes(1);
  });

  // a pause (a failed installment, a dispute) turns the plan off first, and the refund keeps that date
  const PLACED = "2026-12-22T10:00:00.000Z";
  const REFUND = "2026-12-24T10:00:00.000Z";
  it("closes it for one paused, then moved to a class, then refunded", async () => {
    bought(OFF, true, REFUND);
    t.tables.cohort_members[0].joined_at = PLACED;
    await chatIs(true);
    // placed again after the refund itself, it opens
    t.tables.cohort_members[0].joined_at = "2026-12-25T10:00:00.000Z";
    await chatIs(false);
  });

  it("does the same by its charge when it had no reservation, counting only a refund that went through", async () => {
    const on = (iso: string, status: string) => ({ created: Date.parse(iso) / 1000, status });
    const charge = (refunds: unknown[]) => ({
      payment_intent: {
        latest_charge: {
          ...{ refunded: true, amount: 9500, amount_refunded: 9500 },
          refunds: { data: refunds },
        },
      },
    });
    t.tables.cohort_members[0].joined_at = PLACED;
    bought(OFF);
    t.tables.seat_reservations = [];
    t.checkout.mockResolvedValue(charge([on(REFUND, "succeeded"), on(OFF, "succeeded")]));
    await chatIs(true);

    t.tables.plan_grants = [];
    bought(OFF);
    t.tables.seat_reservations = [];
    t.checkout.mockResolvedValue(charge([on(REFUND, "failed"), on(OFF, "succeeded")]));
    await chatIs(false);
  });

  it("stays closed once they are out of the class, and with a tutor the class had before", async () => {
    bought(OFF, true);
    t.tables.cohort_members[0].left_at = "2026-12-21T10:00:00.000Z";
    await chatIs(true);
    t.tables.cohorts[0].tutor_user_id = "own";
    await chatIs(true);
  });

  it("still tells the team of a student who may be in danger, and gives them the help line", async () => {
    bought(OFF, true);
    t.outcome = { decision: "rejected", layer: "openai", reason: "self-harm", danger: true };
    t.as = "c_maya";
    const res = await ask.send("tutor");
    expect(await res.json()).toEqual({ closed: true, error: DANGER_STOPPED });
    expect(t.told).toHaveBeenCalledWith("c_maya", "not kept");
    expect(t.tables.direct_messages).toHaveLength(2);
  });

  it("does not say so to someone with no chat with them", async () => {
    bought(OFF, true);
    t.as = "c_own";
    const res = await ask.send("maya");
    expect(await res.json()).toEqual({ error: "You can only DM students in your cohort" });
  });

  it("leaves what classmates wrote each other as it was", async () => {
    bought(OFF, true);
    t.tables.direct_messages.push(message(3, "ana", "maya", "class"));
    t.as = "c_maya";
    expect((await ask.read("ana")).status).toBe(200);
  });
});

describe("the tutor's chat stays open", () => {
  it("for a student placed by hand, with no purchase", async () => {
    await chatIs(false);
  });

  it("for a paying student", async () => {
    bought(null);
    await chatIs(false);
    expect(await meOf("maya")).toMatchObject({ tutor: { clerkId: "c_tutor" } });
    expect(await meOf("maya")).not.toHaveProperty("tutorClosed");
  });

  it("while the purchase is paused for a failed installment or held by a dispute", async () => {
    bought(OFF);
    await chatIs(false);
    expect(t.checkout).toHaveBeenCalled();
  });

  it("for a student refunded once who bought again, or was given the Cohort", async () => {
    bought(OFF, true);
    bought(null);
    await chatIs(false);
    t.tables.plan_grants[1] = { ...t.tables.plan_grants[1], source: "admin" };
    await chatIs(false);
  });

  it("for one whose second purchase is only paused", async () => {
    bought(OFF, true);
    bought(OFF);
    await chatIs(false);
  });

  it("for one placed in a class again after the refund", async () => {
    bought(OFF, true);
    t.tables.cohort_members[0].joined_at = "2026-12-22T10:00:00.000Z";
    await chatIs(false);
  });

  it("when the same tutor also teaches them one to one", async () => {
    bought(OFF, true);
    taughtBy("tutor");
    await chatIs(false);
  });

  it("with another tutor who teaches them one to one, and only with that one", async () => {
    bought(OFF, true);
    taughtBy("own");
    await chatIs(false, "own");
    expect(await meOf("maya")).toMatchObject({ tutor: { clerkId: "c_own" } });
    await chatIs(true);
  });

  it("for an outside tutor's or Private student in no class", async () => {
    t.tables.cohort_members = [];
    taughtBy("own");
    await chatIs(false, "own");
  });
});

describe("when Stripe cannot answer for one purchase", () => {
  const seat = (user_id: string) => ({
    user_id,
    cohort_id: "class",
    left_at: null,
    joined_at: "2026-12-01T00:00:00.000Z",
  });
  type Listed = { otherClerkId: string; lastMessagePreview: string | null; notLoaded?: true };
  const list = async (who: string) => {
    t.as = `c_${who}`;
    const res = await threads();
    expect(res.status).toBe(200);
    const { threads: all } = (await res.json()) as { threads: Listed[] };
    return Object.fromEntries(
      all.map((x) => [x.otherClerkId, x.notLoaded ? "not loaded" : x.lastMessagePreview])
    );
  };
  beforeEach(() => {
    // Maya's Cohort is off, and only Stripe can say why
    bought(OFF);
    t.tables.seat_reservations = [];
    t.checkout.mockRejectedValue(new Error("Stripe is down"));
    t.tables.users.push(person("ben", "student"));
    t.tables.cohort_members.push(seat("ben"));
    t.tables.direct_messages.push(
      message(3, "ana", "tutor", "class"),
      message(4, "ben", "tutor", "class"),
      message(5, "ana", "maya", "class")
    );
  });

  it("the tutor keeps every other chat, and that one shows no words", async () => {
    // Ben's was refunded, and that is known
    bought(OFF, true);
    t.tables.plan_grants.at(-1)!.user_id = "c_ben";
    expect(await list("tutor")).toEqual({ c_maya: "not loaded", c_ana: "message 3" });
    for (const way of ["send", "read", "mark"] as const) {
      expect((await ask[way]("maya")).status).toBe(503);
      expect((await ask[way]("ana")).ok).toBe(true);
    }
  });

  it("a classmate with no refund has every chat, and Stripe is not asked", async () => {
    expect(await list("ana")).toEqual({ c_tutor: "message 3", c_maya: "message 5" });
    t.as = "c_ana";
    expect((await ask.read("maya")).status).toBe(200);
    expect(t.checkout).not.toHaveBeenCalled();
  });

  it("the student keeps what classmates wrote", async () => {
    expect(await list("maya")).toEqual({ c_tutor: "not loaded", c_ana: "message 5" });
  });

  it("the student's own Chat opens on their one-to-one tutor, and fails without one", async () => {
    t.as = "c_maya";
    expect((await me()).status).toBe(500);
    taughtBy("own");
    expect(await meOf("maya")).toMatchObject({ tutor: { clerkId: "c_own" } });
  });

  it("a second purchase known to be only paused settles it", async () => {
    bought(OFF);
    expect(await list("tutor")).toMatchObject({ c_maya: "not loaded" });
    t.checkout.mockImplementation(async (ref: string) => {
      if (ref === t.tables.plan_grants[0].source_ref) throw new Error("Stripe is down");
      return {
        payment_intent: { latest_charge: { refunded: false, amount: 1, amount_refunded: 0 } },
      };
    });
    expect(await list("tutor")).toMatchObject({ c_maya: "message 2" });
  });
});

describe("when the plan cannot be read", () => {
  it.each(["plan_grants", "seat_reservations", "cohort_members"])(
    "%s: nothing is sent or shown, and nobody is told it closed",
    async (table) => {
      bought(OFF, true);
      t.down = table;
      for (const [who, other] of [
        ["maya", "tutor"],
        ["tutor", "maya"],
      ]) {
        t.as = `c_${who}`;
        for (const way of ["send", "read", "mark"] as const) {
          const res = await ask[way](other);
          expect([way, res.status]).toEqual([way, 503]);
          expect(JSON.stringify(await res.json())).not.toMatch(/closed|message \d/);
        }
        expect((await ask.react()).status).toBe(503);
        // the list says nothing of it: all of it when the grants are what failed, else that one chat
        const list = await threads().catch(() => null);
        if (table !== "seat_reservations") expect(list?.ok ?? false).toBe(false);
        else expect(JSON.stringify(await list!.json())).not.toMatch(/closed|message \d/);
      }
      t.as = "c_maya";
      expect((await me()).status).toBe(500);
      expect(t.tables.direct_messages).toHaveLength(2);
    }
  );
});
