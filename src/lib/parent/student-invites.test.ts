import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => {
    throw new Error("tests pass a fake client");
  },
}));

import type { UntypedAdmin } from "@/lib/school/db";
import { fakeDb, fakeUser as user, type Tables } from "./fake-db.testkit";
import { hashInviteToken } from "./invite-core";
import { STUDENT_INVITE_LIMITS } from "./student-invite-model";
import {
  acceptStudentInvite,
  cancelStudentInvite,
  connectedParents,
  createStudentInvite,
  declineStudentInvite,
  disconnectParentStudent,
  listStudentInvites,
  viewStudentInvite,
} from "./student-invites";

let tables: Tables;
let now: Date;
let db: UntypedAdmin;
let queries: () => number;
const STUDENT = { id: "kid", role: "student" };
const OTHER_KID = { id: "kid-2", role: "student" };

beforeEach(() => {
  now = new Date("2026-11-28T12:00:00.000Z");
  tables = {
    users: [
      user("mom", "parent", "Rachel"),
      user("dad", "parent", "Sam"),
      user("kid", "student", "Maya"),
      user("kid-2", "student", "Leo"),
      user("tutor", "tutor", "David"),
      user("admin", "admin", "Ada"),
    ],
    student_invites: [],
    parent_student_links: [],
  };
  const fake = fakeDb(tables, () => now);
  db = fake.db;
  queries = fake.queries;
});

async function invite(parent = "mom", label = "Maya") {
  const made = await createStudentInvite(parent, label, db, now);
  if (!made.ok) throw new Error(made.reason);
  return made.token;
}
const linked = (parent: string, student: string) =>
  tables.parent_student_links.some(
    (l) => l.parent_user_id === parent && l.student_user_id === student
  );

describe("making a link", () => {
  it("stores only the hash of the token, with the parent and a 7-day expiry", async () => {
    const token = await invite();
    const [stored] = tables.student_invites;
    expect(stored.token_hash).toBe(await hashInviteToken(token));
    expect(JSON.stringify(tables)).not.toContain(token);
    expect(stored.parent_user_id).toBe("mom");
    expect(new Date(String(stored.expires_at)).getTime() - now.getTime()).toBe(7 * 86_400_000);
  });

  it("is refused for student, tutor, admin and unknown accounts", async () => {
    for (const id of ["kid", "tutor", "admin", "nobody"])
      expect(await createStudentInvite(id, "Maya", db, now)).toEqual({ ok: false, reason: "role" });
    expect(tables.student_invites).toHaveLength(0);
  });

  it(`stops at ${STUDENT_INVITE_LIMITS.perDay} links a day (flooding)`, async () => {
    for (let i = 0; i < STUDENT_INVITE_LIMITS.perDay; i += 1) {
      now = new Date(now.getTime() + 60_000);
      await invite();
    }
    now = new Date(now.getTime() + 60_000);
    expect(await createStudentInvite("mom", "Maya", db, now)).toEqual({
      ok: false,
      reason: "limit",
    });
    now = new Date(now.getTime() + 25 * 3600_000);
    expect((await createStudentInvite("mom", "Maya", db, now)).ok).toBe(true);
  });

  it("keeps as many links waiting as its limit: the oldest stops working", async () => {
    const first = await invite();
    for (let i = 0; i < STUDENT_INVITE_LIMITS.open; i += 1) {
      // within the week a link works, and under the day's limit
      now = new Date(now.getTime() + 13 * 3600_000);
      await invite();
    }
    expect((await acceptStudentInvite(first, STUDENT, db, now)).outcome).toBe("closed");
    expect(linked("mom", "kid")).toBe(false);
  });
});

describe("who a request is for, in the parent's own word (founder, 2026-12-31)", () => {
  const open = () =>
    tables.student_invites
      .filter((r) => !r.accepted_at && !r.revoked_at)
      .map((r) => r.student_label);

  it("closes the parent's other requests for the student who accepts, never a brother's", async () => {
    await invite("mom", "Leo");
    await invite("mom", " maya ");
    await invite("dad", "Maya");
    const token = await invite("mom", "Maya");
    expect((await acceptStudentInvite(token, STUDENT, db, now)).outcome).toBe("linked");
    // the other parent's request is theirs
    expect(open()).toEqual(["Leo", "Maya"]);
    // nothing about the student stays on the one that was accepted
    expect(tables.student_invites.find((r) => r.accepted_at)?.student_label).toBeNull();
  });

  it("keeps the parent's word for a student who has given no name yet, for the email that says yes", async () => {
    const token = await invite("mom", "Maya");
    const kid = tables.users.find((u) => u.id === "kid")!;
    const before = kid.first_name;
    kid.first_name = null;
    expect((await acceptStudentInvite(token, STUDENT, db, now)).outcome).toBe("linked");
    kid.first_name = before;
    expect(tables.student_invites.find((r) => r.accepted_at)?.student_label).toBe("Maya");
  });

  it("goes by the student's own name too, and closes a request waiting in their Settings", async () => {
    await invite("mom", "Maya");
    tables.parent_invites = [
      { id: "p1", student_user_id: "kid", claimed_by_user_id: "mom" },
      { id: "p2", student_user_id: "kid-2", claimed_by_user_id: "mom" },
    ];
    const token = await invite("mom", "My oldest");
    await acceptStudentInvite(token, STUDENT, db, now);
    expect(open()).toEqual([]);
    expect(tables.parent_invites.map((r) => !!r.revoked_at)).toEqual([true, false]);
  });

  it("a yes after a no takes the name off the no, never a brother's", async () => {
    const no = await invite("mom", "Maya");
    const leo = await invite("mom", "Leo");
    await declineStudentInvite(no, STUDENT, db, now);
    await declineStudentInvite(leo, OTHER_KID, db, now);
    await acceptStudentInvite(await invite("mom", "Maya"), STUDENT, db, now);
    const said = (await listStudentInvites("mom", db, now)).filter((i) => i.status === "declined");
    expect(said.map((i) => i.label).sort()).toEqual(["Leo", null]);
  });

  it("shows whoever opens the link its first name only, and only while it is open", async () => {
    const token = await invite("mom", "Mayflower Doe-Smith");
    const open = await viewStudentInvite(token, db, now);
    expect(open).toMatchObject({ state: "open", forName: "Mayflower" });
    expect(JSON.stringify(open)).not.toContain("Doe-Smith");
    await cancelStudentInvite("mom", String(tables.student_invites[0].id), db, now);
    expect(JSON.stringify(await viewStudentInvite(token, db, now))).not.toContain("Mayflower");
  });
});

describe("the student says yes", () => {
  it("connects the two accounts and spends the link", async () => {
    const token = await invite();
    expect(await acceptStudentInvite(token, STUDENT, db, now)).toEqual({
      outcome: "linked",
      parentUserId: "mom",
    });
    expect(linked("mom", "kid")).toBe(true);
    expect(tables.student_invites[0].accepted_by_user_id).toBe("kid");
    // the page tells the student it connected from everyone else by whose link it was
    expect(await viewStudentInvite(token, db, now)).toEqual({ state: "used", parentId: "mom" });
  });

  it("cannot be reused, by anyone (reuse after use)", async () => {
    const token = await invite();
    await acceptStudentInvite(token, STUDENT, db, now);
    expect((await acceptStudentInvite(token, OTHER_KID, db, now)).outcome).toBe("closed");
    expect(linked("mom", "kid-2")).toBe(false);
    // pressed twice by the one it was for: they are connected, and hear nothing else
    expect((await acceptStudentInvite(token, STUDENT, db, now)).outcome).toBe("linked");
    expect(tables.parent_student_links).toHaveLength(1);
  });

  it("opened by a child who is connected already, it still waits for the brother", async () => {
    await acceptStudentInvite(await invite("mom", "Maya"), STUDENT, db, now);
    const token = await invite("mom", "Leo");
    expect((await acceptStudentInvite(token, STUDENT, db, now)).outcome).toBe("linked");
    expect(tables.student_invites.filter((r) => r.accepted_by_user_id === "kid")).toHaveLength(1);
    expect((await acceptStudentInvite(token, OTHER_KID, db, now)).outcome).toBe("linked");
    expect(linked("mom", "kid-2")).toBe(true);
  });

  it("refuses an expired link and links nothing", async () => {
    const token = await invite();
    now = new Date(now.getTime() + 7 * 86_400_000);
    expect((await acceptStudentInvite(token, STUDENT, db, now)).outcome).toBe("expired");
    expect(tables.parent_student_links).toHaveLength(0);
  });

  it("refuses a tampered token", async () => {
    const token = await invite();
    const flipped = token.slice(0, -1) + (token.endsWith("A") ? "B" : "A");
    expect((await acceptStudentInvite(flipped, STUDENT, db, now)).outcome).toBe("missing");
    expect(tables.parent_student_links).toHaveLength(0);
  });

  it("turns away a malformed token without asking the database", async () => {
    await invite();
    const before = queries();
    expect((await acceptStudentInvite("../../admin", STUDENT, db, now)).outcome).toBe("missing");
    expect(await viewStudentInvite("short", db, now)).toEqual({ state: "missing" });
    expect(queries()).toBe(before);
  });

  it("refuses the wrong kind of account: another parent, a tutor, an admin", async () => {
    const token = await invite();
    for (const who of [
      { id: "dad", role: "parent" },
      { id: "tutor", role: "tutor" },
      { id: "admin", role: "admin" },
    ])
      expect((await acceptStudentInvite(token, who, db, now)).outcome).toBe("role");
    expect(tables.parent_student_links).toHaveLength(0);
  });

  it("refuses the parent's own account (a shared family computer)", async () => {
    const token = await invite();
    expect((await acceptStudentInvite(token, { id: "mom", role: "parent" }, db, now)).outcome).toBe(
      "self"
    );
  });

  it("checks the account's role in the database, not only what the caller says", async () => {
    const token = await invite();
    // the caller claims "student" for a tutor account: the function reads the real role
    expect(
      (await acceptStudentInvite(token, { id: "tutor", role: "student" }, db, now)).outcome
    ).toBe("role");
  });

  it("lets only one of two students racing on one link win", async () => {
    const token = await invite();
    const results = await Promise.all([
      acceptStudentInvite(token, STUDENT, db, now),
      acceptStudentInvite(token, OTHER_KID, db, now),
    ]);
    expect(results.map((r) => r.outcome).sort()).toEqual(["closed", "linked"]);
    expect(tables.parent_student_links).toHaveLength(1);
  });

  it("adds a parent without removing one (no silent re-parenting)", async () => {
    await acceptStudentInvite(await invite("dad"), STUDENT, db, now);
    await acceptStudentInvite(await invite("mom"), STUDENT, db, now);
    expect(linked("dad", "kid") && linked("mom", "kid")).toBe(true);
  });

  it(`refuses a fifth parent`, async () => {
    for (let i = 0; i < STUDENT_INVITE_LIMITS.maxParents; i += 1)
      tables.parent_student_links.push({ parent_user_id: `p${i}`, student_user_id: "kid" });
    expect((await acceptStudentInvite(await invite(), STUDENT, db, now)).outcome).toBe("full");
    expect(linked("mom", "kid")).toBe(false);
  });

  it("refuses when the inviter's account is no longer a parent's", async () => {
    const token = await invite();
    tables.users[0].role = "student";
    expect((await acceptStudentInvite(token, STUDENT, db, now)).outcome).toBe("role");
  });
});

describe("the student says no, or the parent cancels", () => {
  it("declining closes the link for good", async () => {
    const token = await invite();
    expect(await declineStudentInvite(token, STUDENT, db, now)).toBe(true);
    expect((await acceptStudentInvite(token, STUDENT, db, now)).outcome).toBe("closed");
    expect(await declineStudentInvite(token, STUDENT, db, now)).toBe(false);
  });

  it("a no from a brother, or from somebody with no name, leaves the link to the one it names", async () => {
    const token = await invite("mom", "Maya Doe");
    expect(await declineStudentInvite(token, OTHER_KID, db, now)).toBe(false);
    tables.users.find((u) => u.id === "kid-2")!.first_name = null;
    expect(await declineStudentInvite(token, OTHER_KID, db, now)).toBe(false);
    expect((await listStudentInvites("mom", db, now))[0].status).toBe("waiting");
    expect((await acceptStudentInvite(token, STUDENT, db, now)).outcome).toBe("linked");
  });

  it("only a student account can decline", async () => {
    const token = await invite();
    expect(await declineStudentInvite(token, { id: "mom", role: "parent" }, db, now)).toBe(false);
    expect(await declineStudentInvite(token, { id: "dad", role: "parent" }, db, now)).toBe(false);
    expect((await viewStudentInvite(token, db, now)).state).toBe("open");
  });

  it("a cancelled link no longer works", async () => {
    const token = await invite();
    const id = String(tables.student_invites[0].id);
    expect(await cancelStudentInvite("mom", id, db, now)).toBe(true);
    expect((await acceptStudentInvite(token, STUDENT, db, now)).outcome).toBe("closed");
    expect((await viewStudentInvite(token, db, now)).state).toBe("expired");
  });

  it("one parent cannot cancel another parent's link", async () => {
    const token = await invite("mom");
    const id = String(tables.student_invites[0].id);
    expect(await cancelStudentInvite("dad", id, db, now)).toBe(false);
    expect((await viewStudentInvite(token, db, now)).state).toBe("open");
  });

  it("a used link cannot be cancelled after the fact", async () => {
    const token = await invite();
    await acceptStudentInvite(token, STUDENT, db, now);
    const id = String(tables.student_invites[0].id);
    expect(await cancelStudentInvite("mom", id, db, now)).toBe(false);
  });
});

describe("what each side sees", () => {
  it("the join page names the parent only while the link is open", async () => {
    const token = await invite();
    expect(await viewStudentInvite(token, db, now)).toEqual({
      state: "open",
      parent: { id: "mom", firstName: "Rachel", name: "Rachel Doe", email: "mom@example.com" },
      forName: "Maya",
    });
    await acceptStudentInvite(token, STUDENT, db, now);
    expect(await viewStudentInvite(token, db, now)).toEqual({ state: "used", parentId: "mom" });
  });

  it("the parent sees each link's state, and a student's name only once connected", async () => {
    const used = await invite();
    now = new Date(now.getTime() + 60_000);
    await invite("mom", "Leo");
    await acceptStudentInvite(used, STUDENT, db, now);
    const list = await listStudentInvites("mom", db, now);
    expect(list.map((i) => [i.status, i.studentName]).sort()).toEqual([
      ["connected", "Maya Doe"],
      ["waiting", null],
    ]);
    expect(await listStudentInvites("dad", db, now)).toEqual([]);
  });
});

describe("disconnecting", () => {
  it("removes only that parent and student", async () => {
    await acceptStudentInvite(await invite("mom"), STUDENT, db, now);
    await acceptStudentInvite(await invite("dad"), STUDENT, db, now);
    expect(await disconnectParentStudent("mom", "kid", db)).toBe(true);
    expect(linked("mom", "kid")).toBe(false);
    expect(await connectedParents("kid", db)).toEqual([{ id: "dad", name: "Sam Doe" }]);
    expect(await disconnectParentStudent("mom", "kid", db)).toBe(false);
  });
});

describe("connected parents, read by another parent (review: other parents' details)", () => {
  it("never shows another parent's email, only their name or Parent", async () => {
    await acceptStudentInvite(await invite("mom"), STUDENT, db, now);
    await acceptStudentInvite(await invite("dad"), STUDENT, db, now);
    const dad = tables.users.find((u) => u.id === "dad")!;
    dad.first_name = null;
    dad.last_name = null;
    const seen = await connectedParents("kid", db, { parentUserId: "mom" });
    expect(seen.find((p) => p.id === "dad")?.name).toBe("Parent");
    expect(JSON.stringify(seen)).not.toContain(String(dad.email));
    // the parent sees their own email, and the student still sees everyone's
    expect(
      (await connectedParents("kid", db, { parentUserId: "dad" })).find((p) => p.id === "dad")?.name
    ).toBe(dad.email);
    expect((await connectedParents("kid", db)).find((p) => p.id === "dad")?.name).toBe(dad.email);
  });
});
