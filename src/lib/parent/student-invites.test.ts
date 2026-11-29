import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => {
    throw new Error("tests pass a fake client");
  },
}));

import type { UntypedAdmin } from "@/lib/school/db";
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

/*
 * An in-memory stand-in for the three tables and the accept_student_invite function. The function
 * runs with no await inside, so like the real one (a locked row in one transaction) nothing can
 * interleave with it. Filters the module does not rely on for safety (.or) are ignored.
 */
type Row = Record<string, unknown>;
interface Tables {
  users: Row[];
  student_invites: Row[];
  parent_student_links: Row[];
}

function fakeDb(tables: Tables, clock: () => Date) {
  let queries = 0;
  function from(table: keyof Tables) {
    queries += 1;
    let op: "select" | "update" | "insert" | "delete" = "select";
    let patch: Row = {};
    let returning = false;
    let columns = "";
    let head = false;
    let limit = Infinity;
    const filters: ((r: Row) => boolean)[] = [];
    const run = () => {
      const all = tables[table];
      if (op === "insert") {
        const r: Row = { id: crypto.randomUUID(), revoked_at: null, accepted_at: null, ...patch };
        r.accepted_by_user_id ??= null;
        r.declined_at ??= null;
        all.push(r);
        return { data: null, error: null };
      }
      const hit = all.filter((r) => filters.every((f) => f(r)));
      if (op === "update") hit.forEach((r) => Object.assign(r, patch));
      if (op === "delete") tables[table] = all.filter((r) => !hit.includes(r));
      if (head) return { data: null, count: hit.length, error: null };
      const shaped = hit.slice(0, limit).map((r) => {
        const out: Row = { ...r };
        if (columns.includes("student:users"))
          out.student = tables.users.find((u) => u.id === r.accepted_by_user_id) ?? null;
        if (columns.includes("parent:users"))
          out.parent = tables.users.find((u) => u.id === r.parent_user_id) ?? null;
        return out;
      });
      return { data: op === "select" || returning ? shaped : null, error: null };
    };
    const q = {
      select(cols = "", opts?: { head?: boolean }) {
        if (op === "select") columns = cols;
        else returning = true;
        head = Boolean(opts?.head);
        return q;
      },
      update(p: Row) {
        op = "update";
        patch = p;
        return q;
      },
      insert(p: Row) {
        op = "insert";
        patch = p;
        return q;
      },
      delete() {
        op = "delete";
        return q;
      },
      eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
      neq: (c: string, v: unknown) => (filters.push((r) => r[c] !== v), q),
      is: (c: string, v: null) => (filters.push((r) => (r[c] ?? null) === v), q),
      gt: (c: string, v: string) => (filters.push((r) => String(r[c]) > v), q),
      in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), q),
      or: () => q,
      order: () => q,
      limit: (n: number) => ((limit = n), q),
      maybeSingle: async () => {
        const { data, error } = run();
        return { data: (data as Row[] | null)?.[0] ?? null, error };
      },
      then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
        Promise.resolve(run()).then(ok, bad),
    };
    return q;
  }

  async function rpc(name: string, args: Record<string, unknown>) {
    if (name !== "accept_student_invite") throw new Error(name);
    const now = clock().toISOString();
    const answer = (outcome: string, id: string | null = null) => ({
      data: [{ outcome, linked_parent_id: id }],
      error: null,
    });
    const inv = tables.student_invites.find((r) => r.token_hash === args.p_token_hash);
    if (!inv) return answer("missing");
    if (inv.accepted_at || inv.declined_at || inv.revoked_at) return answer("closed");
    if (String(inv.expires_at) <= now) return answer("expired");
    if (inv.parent_user_id === args.p_student_user_id) return answer("self");
    const role = (id: unknown) => tables.users.find((u) => u.id === id)?.role;
    if (role(args.p_student_user_id) !== "student" || role(inv.parent_user_id) !== "parent")
      return answer("role");
    const others = tables.parent_student_links.filter(
      (l) => l.student_user_id === args.p_student_user_id && l.parent_user_id !== inv.parent_user_id
    ).length;
    if (others >= Number(args.p_max_parents)) return answer("full");
    inv.accepted_at = now;
    inv.accepted_by_user_id = args.p_student_user_id;
    const exists = tables.parent_student_links.some(
      (l) => l.parent_user_id === inv.parent_user_id && l.student_user_id === args.p_student_user_id
    );
    if (!exists)
      tables.parent_student_links.push({
        parent_user_id: inv.parent_user_id,
        student_user_id: args.p_student_user_id,
      });
    return answer("linked", inv.parent_user_id as string);
  }

  return {
    db: { from, rpc } as unknown as UntypedAdmin,
    queries: () => queries,
  };
}

const user = (id: string, role: string, first: string) => ({
  id,
  role,
  first_name: first,
  last_name: "Doe",
  email: `${id}@example.com`,
});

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

async function invite(parent = "mom") {
  const made = await createStudentInvite(parent, db, now);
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
      expect(await createStudentInvite(id, db, now)).toEqual({ ok: false, reason: "role" });
    expect(tables.student_invites).toHaveLength(0);
  });

  it(`stops at ${STUDENT_INVITE_LIMITS.perDay} links a day (flooding)`, async () => {
    for (let i = 0; i < STUDENT_INVITE_LIMITS.perDay; i += 1) {
      now = new Date(now.getTime() + 60_000);
      await invite();
    }
    now = new Date(now.getTime() + 60_000);
    expect(await createStudentInvite("mom", db, now)).toEqual({ ok: false, reason: "limit" });
    now = new Date(now.getTime() + 25 * 3600_000);
    expect((await createStudentInvite("mom", db, now)).ok).toBe(true);
  });

  it("keeps 3 links waiting at most: the oldest stops working", async () => {
    const first = await invite();
    for (let i = 0; i < 3; i += 1) {
      now = new Date(now.getTime() + 60_000);
      await invite();
    }
    expect((await acceptStudentInvite(first, STUDENT, db, now)).outcome).toBe("closed");
    expect(linked("mom", "kid")).toBe(false);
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
  });

  it("cannot be reused, by anyone (reuse after use)", async () => {
    const token = await invite();
    await acceptStudentInvite(token, STUDENT, db, now);
    expect((await acceptStudentInvite(token, OTHER_KID, db, now)).outcome).toBe("closed");
    expect((await acceptStudentInvite(token, STUDENT, db, now)).outcome).toBe("closed");
    expect(linked("mom", "kid-2")).toBe(false);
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
    });
    await acceptStudentInvite(token, STUDENT, db, now);
    expect(await viewStudentInvite(token, db, now)).toEqual({ state: "used" });
  });

  it("the parent sees each link's state, and a student's name only once connected", async () => {
    const used = await invite();
    now = new Date(now.getTime() + 60_000);
    await invite();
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
