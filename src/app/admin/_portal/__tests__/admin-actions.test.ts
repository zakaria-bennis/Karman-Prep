// Every admin portal action refuses anyone who is not a real admin, before it reads or writes
// anything, and validates its input with Zod first. The database is a recording fake (no network).
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const db = vi.hoisted(() => ({
  admin: true,
  ops: [] as FakeOp[],
  fake: null as null | { client: { from: (t: string) => unknown }; ops: FakeOp[] },
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
}));

vi.mock("@/lib/classes/tell", () => ({ tellPlaced: vi.fn(), tellClassDay: vi.fn() }));
vi.mock("@/lib/classes/tell-tutor", () => ({
  tellTutorChanged: vi.fn(),
  tellTutorClosed: vi.fn(),
  tellTutorGiven: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const told = vi.hoisted(() => vi.fn());
const or = vi.hoisted(() => vi.fn());
vi.mock("next/server", () => ({ after: (work: () => unknown) => void work() }));
vi.mock("@/lib/workshops/called-off", () => ({ tellCalledOff: told }));
const welcomed = vi.hoisted(() => vi.fn());
vi.mock("@/lib/mail/welcome-team", () => ({ welcomeTeam: welcomed }));
vi.mock("@/lib/auth/admin-guard", () => {
  class AdminRequiredError extends Error {}
  return {
    AdminRequiredError,
    requireAdmin: async () => {
      if (!db.admin) throw new AdminRequiredError("Admin role required");
      return { clerkId: "admin_clerk", userId: "11111111-1111-4111-8111-111111111111" };
    },
    adminOrNull: async () => (db.admin ? { clerkId: "admin_clerk", userId: "x" } : null),
  };
});
vi.mock("@/lib/admin/portal/db", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  return {
    DAY: 86_400_000,
    adb: () => {
      // one recording fake for the whole test, however many clients an action and its log make
      db.fake ??= fakeSupabase((op) => db.answer(op));
      const f = db.fake;
      const from = (t: string) => {
        const c = f.client.from(t) as Record<string, unknown>;
        // the few filters the fake does not know: record them and keep chaining
        for (const k of ["not", "gte", "lt", "lte", "neq", "range"]) c[k] = () => c;
        c.or = (text: string) => (or(text), c);
        return c;
      };
      db.ops = f.ops;
      return { from };
    },
    rows: async (q: PromiseLike<{ data: unknown }>) => {
      const r = await q;
      return Array.isArray(r.data) ? r.data : [];
    },
    fullName: (u: { first_name?: string | null } | null) => u?.first_name ?? "Someone",
    namesApart: () => new Map(),
  };
});
vi.mock("@/lib/admin/money/snapshot", () => ({
  takeRevenueSnapshot: async () => ({ ok: true, mrr: 0 }),
}));

import {
  addNote,
  assignTutor,
  giveRetake,
  linkFamily,
  placeInClass,
  setRole,
  takeOutOfClass,
  unlinkFamily,
} from "../../people/actions";
import { addByEmail, bringBack, createClass, setSetupDone } from "../../cohorts/class-actions";
import { decideGenerated, undoDecision } from "../../bank/review/actions";
import { resolveStudentReport } from "../../bank/reports/actions";
import { snapshotNow } from "../../money/actions";
import { nameFilter } from "@/lib/admin/find-name";
import { findEverything } from "../search-actions";
import { settleNeed, unsettleNeed } from "../../today-actions";
import { pullRemix, putRemixBack, remixPair } from "../../bank/remixes/actions";
import { addWorkshop, callOffWorkshop, saveRecording, saveWorkshop } from "../../workshops/actions";
import {
  aboutSender,
  keepOut,
  letThrough,
  liftChatPause,
  warnSender,
} from "../../moderation/actions";
import { seeEmail, sendMeEmail, switchEmail } from "../../emails/actions";
import { markHandled, putDraftAway, redraft, sendReply } from "../../messages/actions";

const U1 = "22222222-2222-4222-8222-222222222222";
const U2 = "33333333-3333-4333-8333-333333333333";
const C1 = "44444444-4444-4444-8444-444444444444";
const Q1 = "55555555-5555-4555-8555-555555555555";

beforeEach(() => {
  db.admin = true;
  db.ops = [];
  db.fake = null;
  db.answer = () => ({});
});

/** Each action with input that would pass its checks. */
const CALLS: Array<[string, () => Promise<{ ok: boolean }>]> = [
  ["placeInClass", () => placeInClass({ userId: U1, cohortId: C1 })],
  ["takeOutOfClass", () => takeOutOfClass({ userId: U1, cohortId: C1 })],
  ["linkFamily", () => linkFamily({ userId: U1, email: "mom@example.com" })],
  ["unlinkFamily", () => unlinkFamily({ parentId: U1, studentId: U2 })],
  ["setRole", () => setRole({ userId: U1, role: "tutor" })],
  ["giveRetake", () => giveRetake({ userId: U1 })],
  ["assignTutor", () => assignTutor({ userId: U1, tutorId: U2 })],
  ["addNote", () => addNote({ userId: U1, body: "Called about the refund" })],
  [
    "createClass",
    () =>
      createClass({ name: "January 1200 to 1400", tutorId: U1, satDate: "2027-03-13", seats: 6 }),
  ],
  ["setSetupDone", () => setSetupDone({ cohortId: C1, done: true })],
  ["bringBack", () => bringBack({ cohortId: C1 })],
  ["addByEmail", () => addByEmail({ cohortId: C1, email: "kid@example.com" })],
  [
    "decideGenerated",
    () => decideGenerated({ questionId: Q1, verdict: "approved", skillId: "rw-main-idea" }),
  ],
  ["undoDecision", () => undoDecision({ questionId: Q1 })],
  ["resolveStudentReport", () => resolveStudentReport({ reportId: Q1 })],
  ["snapshotNow", () => snapshotNow()],
  ["findEverything", () => findEverything({ q: "ava" })],
  [
    "settleNeed",
    () => settleNeed({ id: `call:${Q1}`, title: "Ava", how: { do: "done", note: "Called" } }),
  ],
  [
    "settleNeed keep-pro",
    () =>
      settleNeed({
        id: `date:${U1}:2027-06-05`,
        title: "Ava",
        how: { do: "keep-pro", userId: U1, date: "2027-06-05" },
      }),
  ],
  ["unsettleNeed", () => unsettleNeed({ id: `call:${Q1}` })],
  ["pullRemix", () => pullRemix({ remixId: Q1 })],
  ["putRemixBack", () => putRemixBack({ remixId: Q1 })],
  [
    "saveWorkshop",
    () => saveWorkshop({ which: { id: Q1 }, title: "Commas", hostId: null, joinUrl: "" }),
  ],
  [
    "addWorkshop",
    () =>
      addWorkshop({
        title: "Commas",
        day: "2099-01-04",
        time: "17:00",
        minutes: 60,
        hostId: U1,
        joinUrl: "",
      }),
  ],
  ["callOffWorkshop", () => callOffWorkshop({ which: { id: Q1 }, off: true })],
  ["saveRecording", () => saveRecording({ id: Q1, recordingUrl: "https://zoom.us/rec/1" })],
  ["letThrough", () => letThrough({ kind: "dm", id: Q1 })],
  ["keepOut", () => keepOut({ kind: "chat", id: Q1 })],
  ["warnSender", () => warnSender({ userId: U1, reason: "Be kind" })],
  ["liftChatPause", () => liftChatPause({ userId: U1 })],
  ["sendReply", () => sendReply({ parentId: U1, studentId: U2, body: "Yes" })],
  ["markHandled", () => markHandled({ parentId: U1, studentId: U2 })],
  ["redraft", () => redraft({ parentId: U1, studentId: U2 })],
  ["switchEmail", () => switchEmail({ id: "student/week", on: true })],
  ["seeEmail", () => seeEmail({ id: "student/week" })],
  ["sendMeEmail", () => sendMeEmail({ id: "student/week" })],
  ["putDraftAway", () => putDraftAway({ parentId: U1, studentId: U2, draftId: Q1 })],
];

describe("a non-admin is refused by every admin action", () => {
  it.each(CALLS)("%s refuses and touches no table", async (_name, call) => {
    db.admin = false;
    const r = await call();
    expect(r.ok).toBe(false);
    expect(db.ops.filter((o) => o.action !== "select")).toEqual([]);
  });
});

describe("the emails' switches", () => {
  it("turns one on from now, and leaves one that is on already as it was", async () => {
    const ops: FakeOp[] = [];
    let was = false;
    db.answer = (op) => {
      ops.push(op);
      return op.table === "mail_switches" && op.action === "select" ? { data: { is_on: was } } : {};
    };
    const press = () => switchEmail({ id: "student/week", on: true });
    expect(await press()).toEqual({ ok: true });
    const writes = () => ops.filter((o) => o.table === "mail_switches" && o.action === "upsert");
    expect(writes()[0].payload).toMatchObject({ mail: "student/week", is_on: true });
    was = true;
    expect(await press()).toEqual({ ok: true });
    expect(writes()).toHaveLength(1);
  });
  it("knows only the emails that have one", async () => {
    expect((await switchEmail({ id: "student/welcome-plan", on: true })).ok).toBe(false);
    expect((await seeEmail({ id: "../x" })).ok).toBe(false);
  });
});

describe("what is only read is refused too", () => {
  it("gives a non-admin nothing about a remix or a sender", async () => {
    db.admin = false;
    expect(await remixPair({ remixId: Q1 })).toBeNull();
    expect(await aboutSender({ userId: U1 })).toBeNull();
    expect(db.ops).toEqual([]);
  });
});

describe("workshops, remixes and Today", () => {
  const writes = () => db.ops.filter((o) => o.action !== "select");
  it("takes a remix out by its status alone, only while it is in use, and never the bank", async () => {
    // every client's operations, not only the last one's (the log is written with its own)
    const all: FakeOp[] = [];
    db.answer = (op) => {
      all.push(op);
      return op.table === "question_remixes" ? { data: [{ id: Q1 }] } : {};
    };
    expect((await pullRemix({ remixId: Q1 })).ok).toBe(true);
    const w = all.find((o) => o.table === "question_remixes");
    expect(w?.payload).toEqual({ status: "pulled" });
    expect(w?.filters).toContainEqual(["eq", "status", "ready"]);
    expect([...new Set(all.map((o) => o.table))]).toEqual(["question_remixes", "admin_activity"]);
  });
  it("changes nothing when the remix is out already", async () => {
    db.answer = (op) => (op.table === "question_remixes" ? { data: [] } : {});
    expect(await pullRemix({ remixId: Q1 })).toEqual({ ok: false, error: "It is out already." });
  });
  it("refuses a workshop in the past, and a link that is not one", async () => {
    const w = { title: "Commas", day: "2020-01-05", time: "17:00", minutes: 60, hostId: U1 };
    db.answer = (op) => (op.table === "users" ? { data: [{ id: U1, role: "admin" }] } : {});
    expect(await addWorkshop({ ...w, joinUrl: "" })).toEqual({
      ok: false,
      error: "That time has passed.",
    });
    expect(await addWorkshop({ ...w, joinUrl: "tomorrow" })).toEqual({
      ok: false,
      error: "That does not look like a Zoom link. It starts with https.",
    });
    expect(writes()).toEqual([]);
  });
  it("adds none without someone to teach it, and only a tutor or an admin can", async () => {
    const w = { title: "Commas", day: "2999-01-05", time: "17:00", minutes: 60, joinUrl: "" };
    expect((await addWorkshop({ ...w, hostId: null })).ok).toBe(false);
    expect(await addWorkshop({ ...w, hostId: Q1 })).toEqual({
      ok: false,
      error: "Only a tutor or an admin can teach one.",
    });
    expect(writes()).toEqual([]);
  });
  it("says the year of one it added in another year", async () => {
    const w = { title: "Commas", day: "2999-01-05", time: "17:00", minutes: 60, joinUrl: "" };
    db.answer = (op) => ({ data: [{ id: U1, role: "admin" }].slice(op.table === "users" ? 0 : 1) });
    const said = await addWorkshop({ ...w, hostId: U1 });
    expect(said).toMatchObject({ ok: true, message: expect.stringContaining("Jan 5, 2999") });
  });
  it("emails everyone with a spot when one is called off, and nobody when it is put back", async () => {
    told.mockClear();
    let saves = true;
    let turned: object[] = [{ id: Q1 }];
    const far = "2999-01-03T23:00:00Z";
    db.answer = (op) =>
      op.table !== "live_events"
        ? {}
        : op.action === "update"
          ? { data: turned, error: saves ? null : { message: "down" } }
          : { data: { id: Q1, title: "Commas", starts_at: far, ends_at: far } };
    expect((await callOffWorkshop({ which: { id: Q1 }, off: true })).ok).toBe(true);
    expect(told.mock.calls).toEqual([[Q1]]);
    expect((await callOffWorkshop({ which: { id: Q1 }, off: false })).ok).toBe(true);
    // pressed twice, or in two tabs: the second finds it off already
    turned = [];
    expect(await callOffWorkshop({ which: { id: Q1 }, off: true })).toEqual({
      ok: true,
      message: "Called off already.",
    });
    saves = false;
    expect((await callOffWorkshop({ which: { id: Q1 }, off: true })).ok).toBe(false);
    expect(told).toHaveBeenCalledTimes(1);
  });
  it("keeps a done row in the log, and refuses a row of a kind it does not know", async () => {
    const done = (id: string) => settleNeed({ id, title: "Ava Patel", how: { do: "done" } });
    expect((await done(`call:${Q1}`)).ok).toBe(true);
    expect(writes()).toHaveLength(1);
    expect(writes()[0]).toMatchObject({
      table: "admin_activity",
      payload: { action: "settled", subject: `call:${Q1}`, words: "Called Ava Patel" },
    });
    expect((await done(`claim:${Q1}`)).ok).toBe(false);
  });
});

describe("the command bar", () => {
  it("finds a person by each word, in any order", async () => {
    const asked: string[] = [];
    or.mockImplementation((text: string) => void asked.push(text));
    await findEverything({ q: "patel ava" });
    const people = asked.filter((text) => text.startsWith("first_name"));
    expect(people).toEqual(["patel", "ava"].map(nameFilter));
  });
});

describe("inputs are checked before anything else", () => {
  it("placeInClass refuses a bad id", async () => {
    expect((await placeInClass({ userId: "nope", cohortId: C1 })).ok).toBe(false);
    expect(db.ops).toEqual([]);
  });
  it("addNote refuses an empty note", async () => {
    expect((await addNote({ userId: U1, body: " " })).ok).toBe(false);
  });
  it("decideGenerated asks what needs fixing", async () => {
    const r = await decideGenerated({
      questionId: Q1,
      verdict: "needs_fixing",
      skillId: "rw-main-idea",
    });
    expect(r).toEqual({ ok: false, error: "Say what needs fixing." });
  });
  it("decideGenerated refuses an unknown skill", async () => {
    expect(
      (await decideGenerated({ questionId: Q1, verdict: "approved", skillId: "made-up" })).ok
    ).toBe(false);
  });
  it("createClass refuses more seats than the offer sells", async () => {
    expect(
      (await createClass({ name: "Big class", tutorId: U1, satDate: "2027-03-13", seats: 30 })).ok
    ).toBe(false);
  });
});

describe("what the actions do for an admin", () => {
  it("decideGenerated writes only the review table, never quiz_questions", async () => {
    db.answer = (op) =>
      op.table === "quiz_questions"
        ? { data: { id: Q1, origin: "generated", difficulty_level: 3 } }
        : {};
    expect(
      (
        await decideGenerated({
          questionId: Q1,
          verdict: "rejected",
          note: "Two right answers",
          skillId: "rw-main-idea",
        })
      ).ok
    ).toBe(true);
    const writes = db.ops.filter((o) => o.action !== "select");
    expect(writes.map((w) => w.table)).toEqual(["generated_question_reviews"]);
    expect(writes[0].payload).toMatchObject({
      question_id: Q1,
      verdict: "rejected",
      level: 3,
      skill_id: "rw-main-idea",
    });
  });
  it("decideGenerated refuses a real (not generated) question", async () => {
    db.answer = (op) =>
      op.table === "quiz_questions" ? { data: { id: Q1, origin: "original" } } : {};
    expect(
      (await decideGenerated({ questionId: Q1, verdict: "approved", skillId: "rw-main-idea" })).ok
    ).toBe(false);
    expect(db.ops.filter((o) => o.action !== "select")).toEqual([]);
  });
  it("placeInClass refuses a full class", async () => {
    db.answer = (op) => {
      if (op.table === "users") return { data: { id: U1, role: "student" } };
      if (op.table === "cohorts")
        return { data: { id: C1, name: "Fall", max_size: 1, archived_at: null } };
      if (op.table === "cohort_members" && op.action === "select")
        return { data: [{ user_id: U2 }] };
      return {};
    };
    expect(await placeInClass({ userId: U1, cohortId: C1 })).toEqual({
      ok: false,
      error: "Fall is full.",
    });
  });
  it("placeInClass moves a student from any other class first", async () => {
    db.answer = (op) => {
      if (op.table === "users") return { data: { id: U1, role: "student" } };
      if (op.table === "cohorts")
        return { data: { id: C1, name: "Fall", max_size: 6, archived_at: null } };
      if (op.table === "cohort_members" && op.action === "select") return { data: [] };
      return {};
    };
    expect((await placeInClass({ userId: U1, cohortId: C1 })).ok).toBe(true);
    expect(db.ops.filter((o) => o.table === "cohort_members").map((o) => o.action)).toEqual([
      "select",
      "update",
      "upsert",
    ]);
  });
  describe("assignTutor", () => {
    const OLD = "66666666-6666-4666-8666-666666666666";
    const T_OLD = "77777777-7777-4777-8777-777777777777";
    const PRIVATE_GRANT = {
      id: "g1",
      user_id: "kid_clerk",
      plan_id: "private-10",
      source: "purchase",
      starts_at: "2026-01-01T00:00:00Z",
      expires_at: null,
      revoked_at: null,
    };
    /** A world: the student, the chosen tutor, an optional current tutor, a plan and bookings. */
    function world(o: {
      student?: Record<string, unknown> | null;
      tutor?: Record<string, unknown> | null;
      current?: boolean;
      grants?: unknown[];
      booked?: number;
      insertError?: { message: string; code?: string };
      undoError?: boolean;
    }) {
      db.answer = (op) => {
        const id = op.filters.find((f) => f[0] === "eq" && f[1] === "id")?.[2];
        if (op.table === "users") {
          if (id === U2)
            return {
              data:
                o.tutor === undefined
                  ? {
                      id: U2,
                      role: "tutor",
                      first_name: "Sam",
                      cal_connected_at: "2026-11-01",
                      cal_event_type_id: 42,
                    }
                  : o.tutor,
            };
          if (id === T_OLD) return { data: { first_name: "Lee" } };
          return {
            data:
              o.student === undefined
                ? { id: U1, clerk_id: "kid_clerk", role: "student" }
                : o.student,
          };
        }
        if (op.table === "tutor_assignments" && op.action === "select")
          return { data: o.current ? { id: OLD, tutor_user_id: T_OLD } : null };
        if (op.table === "subscriptions") return { data: [] };
        if (op.table === "plan_grants") return { data: o.grants ?? [PRIVATE_GRANT] };
        if (op.table === "bookings")
          return { data: Array.from({ length: o.booked ?? 0 }, (_, i) => ({ id: `b${i}` })) };
        if (op.table === "tutor_assignments" && op.action === "insert")
          return o.insertError ? { error: o.insertError } : {};
        if (op.table === "tutor_assignments" && op.action === "update") {
          const undo = (op.payload as { ended_at: unknown }).ended_at === null;
          return undo && o.undoError ? { error: { message: "down" } } : {};
        }
        return {};
      };
    }
    const writes = () =>
      db.ops.filter((o) => o.table === "tutor_assignments" && o.action !== "select");
    const call = () => assignTutor({ userId: U1, tutorId: U2 });

    it.each([
      ["an admin", "admin"],
      ["an affiliate tutor", "affiliate_tutor"],
      ["a student", "student"],
    ])("refuses %s as the tutor", async (_who, role) => {
      world({
        tutor: {
          id: U2,
          role,
          first_name: "Sam",
          cal_connected_at: "2026-11-01",
          cal_event_type_id: 42,
        },
      });
      expect(await call()).toEqual({ ok: false, error: "That person is not a tutor." });
      expect(writes()).toEqual([]);
    });
    it("refuses a tutor whose calendar is not connected", async () => {
      world({ tutor: { id: U2, role: "tutor", first_name: "Sam", cal_connected_at: null } });
      expect(await call()).toEqual({
        ok: false,
        error:
          "Sam has not connected their calendar yet. They need to connect it in their tutor portal first.",
      });
      expect(writes()).toEqual([]);
    });
    it("refuses a tutor whose calendar is connected but has no booking type", async () => {
      world({
        tutor: {
          id: U2,
          role: "tutor",
          first_name: "Sam",
          cal_connected_at: "2026-11-01",
          cal_event_type_id: null,
        },
      });
      expect(await call()).toEqual({
        ok: false,
        error:
          "Sam has not connected their calendar yet. They need to connect it in their tutor portal first.",
      });
      expect(writes()).toEqual([]);
    });
    it("counts a session still running by its end, not its start", async () => {
      world({ current: true, booked: 1 });
      expect(await call()).toEqual({
        ok: false,
        error:
          "This student still has 1 booked session with Lee. Cancel or move it first, then change the tutor.",
      });
      const read = db.ops.find((o) => o.table === "bookings");
      expect(read?.filters).toContainEqual(["gt", "scheduled_end", expect.any(String)]);
      expect(read?.filters.some((f) => f[1] === "scheduled_start")).toBe(false);
    });
    it("refuses a student who is not on Private", async () => {
      world({ grants: [{ ...PRIVATE_GRANT, plan_id: "pro" }] });
      expect(await call()).toEqual({
        ok: false,
        error: "Only a student on Private has a one-to-one tutor.",
      });
      expect(writes()).toEqual([]);
    });
    it("lets a student who already has a tutor move, without Private", async () => {
      world({ current: true, grants: [] });
      expect((await call()).ok).toBe(true);
    });
    it("refuses when the person is not a student", async () => {
      world({ student: { id: U1, clerk_id: "x", role: "parent" } });
      expect(await call()).toEqual({ ok: false, error: "Only students can have a tutor." });
    });
    it("says Already with, and writes nothing", async () => {
      world({});
      db.answer = ((inner) => (op: FakeOp) =>
        op.table === "tutor_assignments" && op.action === "select"
          ? { data: { id: OLD, tutor_user_id: U2 } }
          : inner(op))(db.answer);
      expect(await call()).toEqual({ ok: true, message: "Already with Sam." });
      expect(writes()).toEqual([]);
    });
    it("gives a Private student their first tutor", async () => {
      world({});
      expect(await call()).toEqual({ ok: true, message: "Sam is now their tutor." });
      expect(writes().map((o) => [o.action, o.payload])).toEqual([
        ["insert", { tutor_user_id: U2, student_user_id: U1 }],
      ]);
    });
    it("refuses a change while sessions with the old tutor are still booked", async () => {
      world({ current: true, booked: 2 });
      expect(await call()).toEqual({
        ok: false,
        error:
          "This student still has 2 booked sessions with Lee. Cancel or move them first, then change the tutor.",
      });
      expect(writes()).toEqual([]);
    });
    it("ends the old tutor, then gives the new one", async () => {
      world({ current: true });
      expect((await call()).ok).toBe(true);
      expect(writes().map((o) => o.action)).toEqual(["update", "insert"]);
    });
    it("puts the old tutor back when the new one cannot be saved", async () => {
      world({ current: true, insertError: { message: "duplicate", code: "23505" } });
      expect(await call()).toEqual({
        ok: false,
        error: "Someone else just changed this student's tutor. Reload and try again.",
      });
      expect(writes().map((o) => o.payload)).toEqual([
        { ended_at: expect.any(String) },
        { tutor_user_id: U2, student_user_id: U1 },
        { ended_at: null },
      ]);
    });
    it("says so plainly when putting the old tutor back fails too", async () => {
      world({ current: true, insertError: { message: "boom" }, undoError: true });
      expect(await call()).toEqual({
        ok: false,
        error:
          "The new tutor could not be saved, and the old one could not be put back. This student has no tutor now: give them one again.",
      });
    });
  });
  it("setRole will not take away the admin's own role", async () => {
    const r = await setRole({ userId: "11111111-1111-4111-8111-111111111111", role: "student" });
    expect(r).toEqual({ ok: false, error: "You cannot take away your own admin role." });
  });
  it("setRole closes a tutor's open application when they stop being one", async () => {
    let was = "tutor";
    let closes = 0;
    db.answer = (op) => {
      if (op.table === "tutor_applications" && op.action === "update") closes += 1;
      return op.table === "users" && op.action !== "update"
        ? { data: { role: was, email: "dana@example.com" } }
        : { data: [] };
    };
    const closed = async (role: string) => {
      closes = 0;
      expect((await setRole({ userId: U1, role })).ok).toBe(true);
      return closes === 1;
    };
    expect(await closed("student")).toBe(true);
    was = "student";
    expect(await closed("parent")).toBe(false);
    expect(welcomed).not.toHaveBeenCalled();
    expect(await closed("tutor")).toBe(false);
    // one made a tutor here gets their welcome, and nobody else does
    expect(welcomed.mock.calls).toEqual([[U1]]);
  });
  it("setRole waits while Karman owes a tutor pay, for they could not be paid out after", async () => {
    let wrote = false;
    db.answer = (op) => {
      if (op.table === "users" && op.action === "update") wrote = true;
      if (op.table === "sessions") return { data: [{ pay_held_at: null, bookings: [] }] };
      return op.table === "users" ? { data: { role: "tutor", email: null } } : { data: [] };
    };
    const r = await setRole({ userId: U1, role: "admin" });
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("Pay them out first") });
    expect(wrote).toBe(false);
  });
  it("linkFamily joins one parent and one student only", async () => {
    db.answer = (op) => (op.table === "users" ? { data: { id: U2, role: "student" } } : {});
    expect(await linkFamily({ userId: U1, email: "kid@example.com" })).toEqual({
      ok: false,
      error: "A link joins one parent and one student.",
    });
  });
  it("addNote keeps the note under the CRM's key for the person", async () => {
    db.answer = (op) => (op.table === "users" ? { data: { email: "Ava@Example.com" } } : {});
    expect((await addNote({ userId: U1, body: "Promised a refund" })).ok).toBe(true);
    expect(db.ops.find((o) => o.table === "crm_notes")?.payload).toMatchObject({
      contact_key: "ava@example.com",
    });
  });
  it("createClass refuses a date that is not an official SAT date", async () => {
    db.answer = (op) => (op.table === "sat_dates" ? { data: null } : { data: { id: C1 } });
    const r = await createClass({
      name: "March class",
      tutorId: U1,
      satDate: "2027-03-10",
      seats: 6,
    });
    expect(r).toEqual({ ok: false, error: "That is not an official SAT date." });
    expect(db.ops.filter((o) => o.action === "insert")).toEqual([]);
  });
  it("createClass refuses an SAT date that has passed", async () => {
    const r = await createClass({
      name: "Old class",
      tutorId: U1,
      satDate: "2020-03-14",
      seats: 6,
    });
    expect(r).toEqual({ ok: false, error: "That SAT date has passed." });
  });
  it("createClass saves the picked official SAT date as the class's SAT date", async () => {
    db.answer = (op) =>
      op.table === "sat_dates" ? { data: { test_date: "2027-03-13" } } : { data: { id: C1 } };
    const r = await createClass({
      name: "March class",
      tutorId: U1,
      satDate: "2027-03-13",
      seats: 6,
    });
    expect(r).toMatchObject({ ok: true, id: C1 });
    expect(db.ops.find((o) => o.table === "cohorts")?.payload).toMatchObject({
      sat_date: "2027-03-13",
      max_size: 6,
    });
  });
  it("addByEmail matches the email exactly: _ is not a wildcard", async () => {
    db.answer = () => ({ data: null });
    expect((await addByEmail({ cohortId: C1, email: "a_b@example.com" })).ok).toBe(false);
    const look = db.ops.find((o) => o.table === "users");
    expect(look?.filters).toContainEqual(["ilike", "email", "a\\_b@example.com"]);
  });
});
