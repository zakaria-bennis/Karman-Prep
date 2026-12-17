// Page Studio's actions refuse anyone who is not really an admin (signed out, a student, a parent)
// before they write a row or set a "view as" cookie, and "View as" accepts only a real non-admin
// account. Everything the actions could touch is a spy here; no database is reached.
import { beforeEach, describe, expect, it, vi } from "vitest";

const who = vi.hoisted(() => ({ caller: "none" as "none" | "student" | "admin" }));
const spy = vi.hoisted(() => ({
  writes: [] as string[],
  accounts: new Map<string, { name: string; role: string; clerkId: string }>(),
}));
const w = vi.hoisted(() => (name: string, value: unknown = undefined) => async () => {
  spy.writes.push(name);
  return value;
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-guard", () => {
  class AdminRequiredError extends Error {}
  return {
    AdminRequiredError,
    requireAdmin: async () => {
      if (who.caller === "none") throw new AdminRequiredError("Not signed in");
      if (who.caller === "student") throw new AdminRequiredError();
      return { clerkId: "admin_clerk", userId: "a0000000-0000-4000-8000-000000000001" };
    },
  };
});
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
  addMessage: w("addMessage"),
  deleteNote: w("deleteNote"),
  insertNote: w("insertNote", { id: "n1" }),
  listMarks: async () => ({}),
  listNotes: async () => [],
  noteStatus: async () => "draft",
  patchNotes: w("patchNotes", 0),
  setMark: w("setMark"),
}));
vi.mock("@/lib/page-studio/digest", () => ({ digest: () => "" }));

import * as A from "./actions";

const ID = "11111111-1111-4111-8111-111111111111";
const STUDENT = "22222222-2222-4222-8222-222222222222";
const ADMIN2 = "33333333-3333-4333-8333-333333333333";
const REAL = "55555555-5555-4555-8555-555555555555";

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
];

beforeEach(() => {
  spy.writes = [];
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
