// Page Studio's actions refuse anyone who is neither an admin nor an invited helper (signed out, a
// student, a parent, a helper whose link was removed or ran out) before they write a row or set a
// "view as" cookie. A helper gets only the helper screen's own steps, on their own notes; every other
// action refuses them. "View as" accepts only a sample non-admin account. Everything the actions could
// touch is a spy here; no database is reached.
import { beforeEach, describe, expect, it, vi } from "vitest";

const who = vi.hoisted(() => ({
  caller: "none" as "none" | "student" | "admin" | "helper",
}));
const spy = vi.hoisted(() => ({
  writes: [] as string[],
  accounts: new Map<string, { name: string; role: string; clerkId: string }>(),
  owners: new Map<string, { id: string; authorId: string | null; status: string }>(),
  rows: [] as Record<string, unknown>[],
  helperLive: [] as { id: string }[],
  linked: new Set<string>(),
  notesToday: 0,
  undone: [] as [string, string][],
}));
const HELPER_ID = vi.hoisted(() => "b0000000-0000-4000-8000-000000000002");
const ADMIN_ID = vi.hoisted(() => "a0000000-0000-4000-8000-000000000001");
const w = vi.hoisted(() => (name: string, value: unknown = undefined) => async () => {
  spy.writes.push(name);
  return value;
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/page-studio/access", () => {
  class StudioAccessError extends Error {}
  return {
    StudioAccessError,
    requireStudioUser: async () => {
      if (who.caller === "none") throw new StudioAccessError("Not signed in");
      // a student, or a helper whose link was removed or ran out: not in the helpers table any more
      if (who.caller === "student") throw new StudioAccessError();
      if (who.caller === "helper")
        return {
          kind: "helper",
          clerkId: "user_helper",
          userId: HELPER_ID,
          name: "Sara",
          helperId: "h1",
        };
      return { kind: "admin", clerkId: "admin_clerk", userId: ADMIN_ID, name: "Zakaria" };
    },
    createInvite: async () => {
      spy.writes.push("createInvite");
      return {
        id: "h1",
        firstName: "Sara",
        createdAt: "",
        expiresAt: "",
        claimedAt: null,
        removedAt: null,
      };
    },
    listHelpers: async () => [],
    removeHelper: w("removeHelper", true),
    helperUserId: async () => HELPER_ID,
    inviteState: async () => ({ state: "unknown" }),
    claimInvite: w("claimInvite", false),
  };
});
vi.mock("@/lib/live-words/store", () => ({
  takeOffAuthorWords: async (author: string, by: string) => {
    spy.undone.push([author, by]);
    return spy.helperLive.length;
  },
}));
vi.mock("@/lib/live-words/load", () => ({ forgetLiveWords: () => {} }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: async () => null }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: null }) }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/admin/impersonation-cookies", () => ({
  clearViewAs: w("clearViewAs"),
  readViewAs: async () => null,
  recordViewAs: w("recordViewAs", true),
  setViewAs: w("setViewAs"),
}));
vi.mock("@/lib/page-studio/store", () => ({
  accountName: async (id: string) => spy.accounts.get(id) ?? null,
  isSampleAccount: (c: string | null | undefined) =>
    typeof c === "string" && c.startsWith("dev_seed_"),
  linkedToRealAccount: async (id: string) => spy.linked.has(id),
  notesSince: async () => spy.notesToday,
  addMessage: w("addMessage"),
  deleteNote: w("deleteNote"),
  insertNote: async (row: Record<string, unknown>) => {
    spy.writes.push("insertNote");
    spy.rows.push(row);
    return { id: "n1" };
  },
  DuplicateNote: class extends Error {},
  noteById: async () => ({ id: "n1" }),
  noteOwner: async (by: { clientKey?: string; id?: string }) =>
    spy.owners.get(by.clientKey ?? by.id ?? "") ?? null,
  listMarks: async () => ({}),
  listNotes: async () => [],
  noteStatus: async () => "draft",
  patchNotes: w("patchNotes", 0),
  setMark: w("setMark"),
}));
vi.mock("@/lib/page-studio/digest", () => ({ digest: () => "" }));

import * as A from "./actions";
import * as H from "./helper-actions";

const ID = "11111111-1111-4111-8111-111111111111";
const STUDENT = "22222222-2222-4222-8222-222222222222";
const ADMIN2 = "33333333-3333-4333-8333-333333333333";
const REAL = "55555555-5555-4555-8555-555555555555";
const KEY = "66666666-6666-4666-8666-666666666666";
const PUT = {
  clientKey: KEY,
  pageKey: "site.pricing",
  pagePath: "/pricing",
  persona: "Sara (helper)",
  viewport: "phone",
  kind: "copy",
  category: "copy",
  selector: "h1",
  elementLabel: 'heading "Plans"',
  elementText: "Plans",
  elementHtml: "<h1>Plans</h1>",
  oldText: "Plans",
  newText: "<script>alert(1)</script> Our plans",
  body: "",
};

// one valid call of every action the studio has
const CALLS: [string, () => Promise<{ ok: boolean; error?: string }>][] = [
  ["actionStudioState", () => A.actionStudioState()],
  [
    "actionSaveNote",
    () =>
      A.actionSaveNote({
        pageKey: "site.pricing",
        pagePath: "/pricing",
        persona: "self",
        viewport: "desktop",
        kind: "comment",
        category: "visual",
        selector: "h2",
        elementLabel: "text",
        elementText: "$69",
        elementHtml: "<h2>$69</h2>",
        oldText: null,
        newText: null,
        body: "Make this price bigger.",
      }),
  ],
  ["actionUpdateNote", () => A.actionUpdateNote({ id: ID, body: "x" })],
  ["actionDeleteNote", () => A.actionDeleteNote({ id: ID })],
  ["actionSendNotes", () => A.actionSendNotes({})],
  ["actionBrief", () => A.actionBrief()],
  ["actionReply", () => A.actionReply({ id: ID, body: "ok" })],
  ["actionSetNoteStatus", () => A.actionSetNoteStatus({ id: ID, status: "done" })],
  ["actionMarkPage", () => A.actionMarkPage({ pageKey: "site.pricing", mark: "good" })],
  ["actionViewAs start, a role", () => A.actionViewAs({ mode: "role", role: "student" })],
  ["actionViewAs start, one account", () => A.actionViewAs({ mode: "user", userId: STUDENT })],
  ["actionViewAs stop", () => A.actionViewAs({ mode: "self" })],
  ["actionPutNote", () => A.actionPutNote(PUT)],
  ["actionRemoveNote", () => A.actionRemoveNote({ clientKey: KEY })],
  ["actionInviteHelper", () => H.actionInviteHelper({ firstName: "Sara" })],
  ["actionListHelpers", () => H.actionListHelpers()],
  ["actionRemoveHelper", () => H.actionRemoveHelper({ id: ID, takeOff: true })],
];

beforeEach(() => {
  spy.writes = [];
  spy.owners = new Map();
  spy.rows = [];
  spy.accounts = new Map([
    [STUDENT, { name: "Sample student", role: "student", clerkId: "dev_seed_student_mid" }],
    [ADMIN2, { name: "Another admin", role: "admin", clerkId: "dev_seed_admin" }],
    [REAL, { name: "A real student", role: "student", clerkId: "user_2abcRealStudent" }],
  ]);
});

describe.each(["none", "student"] as const)("caller: %s", (caller) => {
  it.each(CALLS)("%s is refused and writes nothing", async (_name, call) => {
    who.caller = caller;
    const r = await call();
    expect(r.ok).toBe(false);
    expect(spy.writes).toEqual([]);
  });
});

describe("the same calls from an admin", () => {
  // proves each input above is valid, so the refusals are the sign-in check and not a bad input
  it.each(CALLS)("%s goes through", async (_name, call) => {
    who.caller = "admin";
    const r = await call();
    expect(r.ok).toBe(true);
  });
});

describe("View as, for an admin", () => {
  beforeEach(() => {
    who.caller = "admin";
  });
  it("starts on a real non-admin account, recorded first", async () => {
    const r = await A.actionViewAs({ mode: "user", userId: STUDENT });
    expect(r).toMatchObject({ ok: true, role: "student" });
    expect(spy.writes).toEqual(["recordViewAs", "setViewAs"]);
  });
  it("refuses a made-up id and sets nothing", async () => {
    const r = await A.actionViewAs({
      mode: "user",
      userId: "44444444-4444-4444-8444-444444444444",
    });
    expect(r).toEqual({ ok: false, error: "That account wasn't found." });
    expect(spy.writes).toEqual([]);
  });
  it("refuses another admin and sets nothing", async () => {
    const r = await A.actionViewAs({ mode: "user", userId: ADMIN2 });
    expect(r.ok).toBe(false);
    expect(spy.writes).toEqual([]);
  });
  it("refuses a real account that is not a sample one, and sets nothing", async () => {
    const r = await A.actionViewAs({ mode: "user", userId: REAL });
    expect(r).toEqual({
      ok: false,
      error: "The studio views the site only as the sample accounts.",
    });
    expect(spy.writes).toEqual([]);
  });
  it("refuses something that is not an id", async () => {
    const r = await A.actionViewAs({ mode: "user", userId: "dev_seed_student_mid" });
    expect(r.ok).toBe(false);
    expect(spy.writes).toEqual([]);
  });
  it("returns to yourself by clearing the cookies", async () => {
    const r = await A.actionViewAs({ mode: "self" });
    expect(r).toMatchObject({ ok: true, role: null });
    expect(spy.writes).toEqual(["clearViewAs"]);
  });
});

describe("an invited helper", () => {
  beforeEach(() => {
    who.caller = "helper";
  });

  const ADMIN_ONLY = CALLS.filter(([name]) =>
    [
      "actionSaveNote",
      "actionUpdateNote",
      "actionDeleteNote",
      "actionSendNotes",
      "actionBrief",
      "actionSetNoteStatus",
      "actionMarkPage",
      "actionViewAs start, a role",
      "actionInviteHelper",
      "actionListHelpers",
      "actionRemoveHelper",
    ].includes(name)
  );

  it("has every founder-only action in this list", () => {
    expect(ADMIN_ONLY).toHaveLength(11);
  });

  it.each(ADMIN_ONLY)("%s is refused and writes nothing", async (_name, call) => {
    const r = await call();
    expect(r.ok).toBe(false);
    expect(spy.writes).toEqual([]);
  });

  it("saves a note, written by them and sent to Claude at once", async () => {
    const r = await A.actionPutNote(PUT);
    expect(r.ok).toBe(true);
    expect(spy.rows[0]).toMatchObject({
      author_id: HELPER_ID,
      author_name: "Sara",
      client_key: KEY,
      status: "sent",
    });
  });

  it("keeps a script tag typed as words exactly as words", async () => {
    await A.actionPutNote(PUT);
    expect(spy.rows[0]?.new_text).toBe("<script>alert(1)</script> Our plans");
  });

  it("changes their own note again under the same key, without a second note", async () => {
    spy.owners.set(KEY, { id: "n1", authorId: HELPER_ID, status: "sent" });
    const r = await A.actionPutNote({ ...PUT, newText: "Your plans" });
    expect(r.ok).toBe(true);
    expect(spy.writes).toEqual(["patchNotes"]);
  });

  it("can't change someone else's note", async () => {
    spy.owners.set(KEY, { id: "n1", authorId: ADMIN_ID, status: "sent" });
    const r = await A.actionPutNote(PUT);
    expect(r).toEqual({ ok: false, error: "That note isn't yours to change." });
    expect(spy.writes).toEqual([]);
  });

  it("can't change a note Claude has started on", async () => {
    spy.owners.set(KEY, { id: "n1", authorId: HELPER_ID, status: "working" });
    const r = await A.actionPutNote(PUT);
    expect(r.ok).toBe(false);
    expect(spy.writes).toEqual([]);
  });

  it("takes back their own note, and can't take back someone else's", async () => {
    spy.owners.set(KEY, { id: "n1", authorId: HELPER_ID, status: "sent" });
    expect((await A.actionRemoveNote({ clientKey: KEY })).ok).toBe(true);
    expect(spy.writes).toEqual(["deleteNote"]);
    spy.writes = [];
    spy.owners.set(KEY, { id: "n1", authorId: ADMIN_ID, status: "sent" });
    expect((await A.actionRemoveNote({ clientKey: KEY })).ok).toBe(false);
    expect(spy.writes).toEqual([]);
  });

  it("answers Claude only on their own note", async () => {
    spy.owners.set(ID, { id: ID, authorId: ADMIN_ID, status: "question" });
    expect((await A.actionReply({ id: ID, body: "ok" })).ok).toBe(false);
    expect(spy.writes).toEqual([]);
    spy.owners.set(ID, { id: ID, authorId: HELPER_ID, status: "question" });
    expect((await A.actionReply({ id: ID, body: "ok" })).ok).toBe(true);
    expect(spy.writes).toEqual(["addMessage", "patchNotes"]);
  });

  it("views the portals as a sample account, and never as a real one or an admin", async () => {
    expect(await A.actionViewAs({ mode: "user", userId: STUDENT })).toMatchObject({
      ok: true,
      role: "student",
    });
    spy.writes = [];
    expect((await A.actionViewAs({ mode: "user", userId: REAL })).ok).toBe(false);
    expect((await A.actionViewAs({ mode: "user", userId: ADMIN2 })).ok).toBe(false);
    expect(spy.writes).toEqual([]);
  });

  it("is refused a sample account linked to a real one", async () => {
    spy.linked.add(STUDENT); // say, a sample parent of a real student
    spy.writes = [];
    expect(await A.actionViewAs({ mode: "user", userId: STUDENT })).toMatchObject({
      ok: false,
      error: "This sample account is linked to a real person, so the studio can't open it.",
    });
    expect(spy.writes).toEqual([]);
    spy.linked.delete(STUDENT);
  });
});

describe("a helper's daily limit", () => {
  it("refuses a new note past the day's limit, and still lets the founder write", async () => {
    who.caller = "helper";
    spy.notesToday = 60;
    spy.writes = [];
    const r = await A.actionPutNote({ ...PUT, clientKey: "77777777-7777-4777-8777-777777777777" });
    expect(r).toMatchObject({ ok: false });
    expect(r.ok ? "" : r.error).toMatch(/^That's 60 notes in a day/);
    expect(spy.writes).toEqual([]);
    spy.notesToday = 59;
    expect(
      (await A.actionPutNote({ ...PUT, clientKey: "77777777-7777-4777-8777-777777777778" })).ok
    ).toBe(true);
    who.caller = "admin";
    spy.notesToday = 500;
    expect(
      (await A.actionPutNote({ ...PUT, clientKey: "77777777-7777-4777-8777-777777777779" })).ok
    ).toBe(true);
    spy.notesToday = 0;
  });
});

describe("a helper whose link was removed or ran out", () => {
  it("is refused even the helper screen's own steps", async () => {
    who.caller = "student"; // no live row in the helpers table: the same as anyone else
    for (const call of [
      () => A.actionPutNote(PUT),
      () => A.actionRemoveNote({ clientKey: KEY }),
      () => A.actionStudioState(),
    ]) {
      const r = await call();
      expect(r).toEqual({
        ok: false,
        error: "This studio is open only to people Zakaria invited.",
      });
    }
    expect(spy.writes).toEqual([]);
  });
});

describe("removing a helper", () => {
  it("takes their live words off only when the founder says so, as the founder", async () => {
    who.caller = "admin";
    spy.undone = [];
    spy.helperLive = [{ id: "w1" }, { id: "w2" }];
    expect(await H.actionRemoveHelper({ id: ID, takeOff: false })).toMatchObject({
      ok: true,
      takenOff: 0,
    });
    expect(spy.undone).toEqual([]);
    expect(await H.actionRemoveHelper({ id: ID, takeOff: true })).toMatchObject({
      ok: true,
      takenOff: 2,
    });
    // one database step for the helper's account, as the founder
    expect(spy.undone).toEqual([[HELPER_ID, ADMIN_ID]]);
    // the choice must be made: no default
    expect(await H.actionRemoveHelper({ id: ID })).toMatchObject({ ok: false });
    spy.helperLive = [];
  });
});
