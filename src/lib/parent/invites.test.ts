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
import {
  askToConnect,
  claimInvite,
  claimsToAnswer,
  cancelClaim,
  claimsRefused,
  claimsWaiting,
  claimWithCode,
  confirmInvite,
  createInvite,
  declineInvite,
  viewInvite,
} from "./invites";
import { formatLinkCode, PARENT_INVITE_LIMITS } from "./parent-invite-model";

let tables: Tables;
let now: Date;
let db: UntypedAdmin;
let queries: () => number;

beforeEach(() => {
  now = new Date("2026-11-28T12:00:00.000Z");
  tables = {
    users: [
      user("kid", "student", "Maya"),
      user("kid-2", "student", "Leo"),
      user("mom", "parent", "Rachel"),
      user("dad", "parent", "Sam"),
      user("stranger", "parent", "Eve"),
      user("tutor", "tutor", "David"),
    ],
    parent_invites: [],
    parent_student_links: [],
    parent_code_attempts: [],
  };
  const fake = fakeDb(tables, () => now);
  db = fake.db;
  queries = fake.queries;
});

async function invite(student = "kid") {
  const made = await createInvite(student, db, now);
  if (!made.ok) throw new Error(made.reason);
  return made;
}
const inviteRow = () => tables.parent_invites[tables.parent_invites.length - 1];
const linked = (parent: string, student: string) =>
  tables.parent_student_links.some(
    (l) => l.parent_user_id === parent && l.student_user_id === student
  );

describe("making an invite", () => {
  it("stores only hashes of the link and the code, with a 14-day expiry", async () => {
    const made = await invite();
    const stored = inviteRow();
    expect(stored.token_hash).toBe(await hashInviteToken(made.token));
    expect(stored.code_hash).toBe(await hashInviteToken(made.code));
    const all = JSON.stringify(tables);
    expect(all).not.toContain(made.token);
    expect(all).not.toContain(made.code);
    expect(new Date(String(stored.expires_at)).getTime() - now.getTime()).toBe(14 * 86_400_000);
  });

  it("cancels the student's older invite that nobody opened", async () => {
    const old = await invite();
    now = new Date(now.getTime() + 60_000);
    await invite();
    // closed, but it connected nobody: the page must not say it was used
    expect(await viewInvite({ token: old.token }, "mom", db, now)).toMatchObject({
      outcome: "closed",
      used: false,
    });
  });

  it("says an invite was used once the student has said yes", async () => {
    const made = await invite();
    await claimInvite({ token: made.token }, "mom", db, now);
    await confirmInvite(String(inviteRow().id), "kid", db);
    expect(await viewInvite({ token: made.token }, "mom", db, now)).toMatchObject({
      outcome: "closed",
      used: true,
    });
  });

  it("keeps an adult who already waits for an answer: only the student's no removes them", async () => {
    const old = await invite();
    await claimInvite({ token: old.token }, "stranger", db, now);
    now = new Date(now.getTime() + 60_000);
    await invite();
    // the old link is spent either way, and nothing is linked
    expect((await viewInvite({ token: old.token }, "mom", db, now)).outcome).toBe("taken");
    expect(linked("stranger", "kid")).toBe(false);
    const [claim] = await claimsToAnswer("kid", db, now);
    expect(claim.name).toBe("Eve Doe");
    expect(await declineInvite(claim.inviteId, "kid", db, now)).toBe(true);
    expect(await claimsWaiting("stranger", db, now)).toEqual([]);
  });

  it(`stops at ${PARENT_INVITE_LIMITS.perDay} invites a day (flooding)`, async () => {
    for (let i = 0; i < PARENT_INVITE_LIMITS.perDay; i += 1) {
      now = new Date(now.getTime() + 60_000);
      await invite();
    }
    expect(await createInvite("kid", db, now)).toEqual({ ok: false, reason: "limit" });
    now = new Date(now.getTime() + 25 * 3600_000);
    expect((await createInvite("kid", db, now)).ok).toBe(true);
  });
});

describe("an adult opens the link or types the code", () => {
  it("only claims it: nothing is linked and the student is not yet visible", async () => {
    const made = await invite();
    const view = await claimInvite({ token: made.token }, "mom", db, now);
    expect(view).toEqual({ outcome: "claimed", studentFirstName: "Maya" });
    expect(tables.parent_student_links).toHaveLength(0);
    expect(inviteRow().claimed_by_user_id).toBe("mom");
    expect(await claimsWaiting("mom", db, now)).toEqual([
      { id: inviteRow().id, studentFirstName: "Maya", sentAt: String(inviteRow().claimed_at) },
    ]);
  });

  it("a forwarded link: the second adult is refused and not told who the student is", async () => {
    const made = await invite();
    await claimInvite({ token: made.token }, "mom", db, now);
    expect(await claimInvite({ token: made.token }, "stranger", db, now)).toEqual({
      outcome: "taken",
      studentFirstName: null,
    });
    expect(inviteRow().claimed_by_user_id).toBe("mom");
  });

  it("two adults racing on one link: only one claim holds", async () => {
    const made = await invite();
    const results = await Promise.all([
      claimInvite({ token: made.token }, "mom", db, now),
      claimInvite({ token: made.token }, "stranger", db, now),
    ]);
    expect(results.map((r) => r.outcome).sort()).toEqual(["claimed", "taken"]);
  });

  it("refuses a tampered link and a malformed one, the latter without a query", async () => {
    const made = await invite();
    const flipped = made.token.slice(0, -1) + (made.token.endsWith("A") ? "B" : "A");
    expect((await claimInvite({ token: flipped }, "mom", db, now)).outcome).toBe("missing");
    const before = queries();
    expect((await claimInvite({ token: "../../x" }, "mom", db, now)).outcome).toBe("missing");
    expect(queries()).toBe(before);
  });

  it("refuses an expired invite", async () => {
    const made = await invite();
    now = new Date(now.getTime() + 14 * 86_400_000);
    expect((await claimInvite({ token: made.token }, "mom", db, now)).outcome).toBe("expired");
  });

  it("the student's own account is turned away", async () => {
    const made = await invite();
    expect((await claimInvite({ token: made.token }, "kid", db, now)).outcome).toBe("self");
  });

  it("a code works typed loosely, once", async () => {
    const made = await invite();
    const typed = formatLinkCode(made.code).toLowerCase();
    expect((await claimWithCode(typed, "mom", db, now)).outcome).toBe("claimed");
    expect((await claimWithCode(typed, "dad", db, now)).outcome).toBe("taken");
  });
});

describe("guessing codes", () => {
  it("counts wrong codes and stops the account after 10 in a day, even for a real code", async () => {
    const made = await invite();
    for (let i = 0; i < PARENT_INVITE_LIMITS.wrongCodesPerAccount; i += 1)
      expect((await claimWithCode("ZZZZZZZZ", "stranger", db, now)).outcome).toBe("missing");
    expect(await claimWithCode(made.code, "stranger", db, now)).toEqual({
      outcome: "limit",
      studentFirstName: null,
    });
    expect(inviteRow().claimed_by_user_id ?? null).toBeNull();
    // another account is not stopped by this one's tries
    expect((await claimWithCode(made.code, "mom", db, now)).outcome).toBe("claimed");
    // a day later the account may try again
    now = new Date(now.getTime() + 25 * 3600_000);
    expect((await claimWithCode("ZZZZZZZZ", "stranger", db, now)).outcome).toBe("missing");
  });

  it("lets no burst of wrong codes sent at once past the account's limit (review P8)", async () => {
    const limit = PARENT_INVITE_LIMITS.wrongCodesPerAccount;
    const outcomes = await Promise.all(
      Array.from({ length: limit + 6 }, () => claimWithCode("ZZZZZZZZ", "stranger", db, now))
    );
    const tried = outcomes.filter((o) => o.outcome === "missing").length;
    expect(tried).toBeLessThanOrEqual(limit);
    expect(outcomes.filter((o) => o.outcome === "limit").length).toBe(limit + 6 - tried);
    // refused tries are not left on the count, so they cannot fill the site-wide pause
    expect(tables.parent_code_attempts).toHaveLength(tried);
  });

  it("does not count a right code as a wrong try", async () => {
    const made = await invite();
    await claimWithCode(made.code, "mom", db, now);
    expect(tables.parent_code_attempts).toHaveLength(0);
  });

  it(`pauses codes for everyone after ${PARENT_INVITE_LIMITS.wrongCodesSitewide} wrong ones in an hour`, async () => {
    const made = await invite();
    for (let i = 0; i < PARENT_INVITE_LIMITS.wrongCodesSitewide; i += 1)
      tables.parent_code_attempts.push({
        user_id: `bot-${i}`,
        created_at: new Date(now.getTime() - 60_000).toISOString(),
      });
    expect((await claimWithCode(made.code, "mom", db, now)).outcome).toBe("busy");
    // the link still works
    expect((await claimInvite({ token: made.token }, "mom", db, now)).outcome).toBe("claimed");
  });
});

describe("the student answers", () => {
  it("sees the adult's name and email, then yes links them", async () => {
    const made = await invite();
    await claimInvite({ token: made.token }, "mom", db, now);
    const [claim, ...more] = await claimsToAnswer("kid", db, now);
    expect(more).toEqual([]);
    expect(claim).toMatchObject({ name: "Rachel Doe", email: "mom@example.com" });
    expect(await confirmInvite(claim.inviteId, "kid", db)).toBe("linked");
    expect(linked("mom", "kid")).toBe(true);
  });

  it("no closes the invite and links nobody", async () => {
    const made = await invite();
    await claimInvite({ token: made.token }, "stranger", db, now);
    const id = String(inviteRow().id);
    expect(await declineInvite(id, "kid", db, now)).toBe(true);
    expect(await confirmInvite(id, "kid", db)).toBe("closed");
    expect(linked("stranger", "kid")).toBe(false);
    expect((await claimInvite({ token: made.token }, "mom", db, now)).outcome).toBe("closed");
  });

  it("cannot confirm before anyone opened it", async () => {
    await invite();
    expect(await confirmInvite(String(inviteRow().id), "kid", db)).toBe("unclaimed");
  });

  it("another student cannot confirm or decline someone else's invite", async () => {
    const made = await invite();
    await claimInvite({ token: made.token }, "mom", db, now);
    const id = String(inviteRow().id);
    expect(await confirmInvite(id, "kid-2", db)).toBe("missing");
    expect(await declineInvite(id, "kid-2", db, now)).toBe(false);
    expect(tables.parent_student_links).toHaveLength(0);
  });

  it("a used invite cannot link again (reuse)", async () => {
    const made = await invite();
    await claimInvite({ token: made.token }, "mom", db, now);
    const id = String(inviteRow().id);
    await confirmInvite(id, "kid", db);
    expect(await confirmInvite(id, "kid", db)).toBe("closed");
    expect((await claimInvite({ token: made.token }, "dad", db, now)).outcome).toBe("closed");
  });

  it("an invite that expired while waiting cannot be confirmed", async () => {
    const made = await invite();
    await claimInvite({ token: made.token }, "mom", db, now);
    now = new Date(now.getTime() + 15 * 86_400_000);
    expect(await confirmInvite(String(inviteRow().id), "kid", db)).toBe("expired");
  });

  it("a claimer whose account is not a parent's cannot be confirmed", async () => {
    const made = await invite();
    await claimInvite({ token: made.token }, "tutor", db, now);
    expect(await confirmInvite(String(inviteRow().id), "kid", db)).toBe("role");
  });

  it("adds a parent without removing one, up to 4", async () => {
    for (let i = 0; i < PARENT_INVITE_LIMITS.maxParents; i += 1)
      tables.parent_student_links.push({ parent_user_id: `p${i}`, student_user_id: "kid" });
    const made = await invite();
    await claimInvite({ token: made.token }, "mom", db, now);
    expect(await confirmInvite(String(inviteRow().id), "kid", db)).toBe("full");
    expect(tables.parent_student_links).toHaveLength(PARENT_INVITE_LIMITS.maxParents);
  });
});

describe("a parent on a paid seat asks to connect (review S7)", () => {
  it("links nothing: the parent waits and the student sees who is asking", async () => {
    expect(await askToConnect("kid", "dad", db, now)).toBe("asked");
    expect(linked("dad", "kid")).toBe(false);
    expect(await claimsWaiting("dad", db, now)).toEqual([
      { id: inviteRow().id, studentFirstName: "Maya", sentAt: inviteRow().claimed_at },
    ]);
    expect(await claimsToAnswer("kid", db, now)).toEqual([
      { inviteId: inviteRow().id, name: "Sam Doe", email: "dad@example.com" },
    ]);
  });

  it("the student's yes connects them", async () => {
    await askToConnect("kid", "dad", db, now);
    expect(await confirmInvite(String(inviteRow().id), "kid", db)).toBe("linked");
    expect(linked("dad", "kid")).toBe(true);
    expect(await askToConnect("kid", "dad", db, now)).toBe("linked");
  });

  it("the student's no leaves no link, and the seat does not ask for that adult again", async () => {
    await askToConnect("kid", "dad", db, now);
    expect(await declineInvite(String(inviteRow().id), "kid", db, now)).toBe(true);
    expect(await askToConnect("kid", "dad", db, now)).toBe("answered");
    expect(tables.parent_invites).toHaveLength(1);
    expect(linked("dad", "kid")).toBe(false);
    expect(await claimsWaiting("dad", db, now)).toEqual([]);
  });

  it("tells the adult of a no for two weeks, and nobody else (G160)", async () => {
    await askToConnect("kid", "dad", db, now);
    expect(await claimsRefused("dad", db, now)).toEqual([]);
    await declineInvite(String(inviteRow().id), "kid", db, now);
    expect(await claimsRefused("dad", db, now)).toEqual([
      { id: inviteRow().id, studentUserId: "kid", studentFirstName: "Maya" },
    ]);
    expect(await claimsRefused("stranger", db, now)).toEqual([]);
    const later = new Date(now.getTime() + 15 * 86_400_000);
    expect(await claimsRefused("dad", db, later)).toEqual([]);
  });

  it("the adult can take back their own request, and only while it waits (G7)", async () => {
    await askToConnect("kid", "dad", db, now);
    const id = String(inviteRow().id);
    expect(await cancelClaim("stranger", id, db, now)).toBe(false);
    expect(await cancelClaim("dad", id, db, now)).toBe(true);
    expect(await claimsToAnswer("kid", db, now)).toEqual([]);
    expect(await confirmInvite(id, "kid", db)).not.toBe("linked");
    expect(linked("dad", "kid")).toBe(false);
    expect(await cancelClaim("dad", id, db, now)).toBe(false);
  });

  it("ignored, it runs out with no link; asking again starts a new wait", async () => {
    await askToConnect("kid", "dad", db, now);
    const id = String(inviteRow().id);
    now = new Date(now.getTime() + (PARENT_INVITE_LIMITS.ttlDays + 1) * 86_400_000);
    expect(await confirmInvite(id, "kid", db)).toBe("expired");
    expect(await claimsToAnswer("kid", db, now)).toEqual([]);
    expect(await claimsWaiting("dad", db, now)).toEqual([]);
    expect(linked("dad", "kid")).toBe(false);
    expect(await askToConnect("kid", "dad", db, now)).toBe("asked");
    expect(linked("dad", "kid")).toBe(false);
  });

  it("asks once while waiting, and never again after a disconnect", async () => {
    expect(await askToConnect("kid", "dad", db, now)).toBe("asked");
    expect(await askToConnect("kid", "dad", db, now)).toBe("waiting");
    expect(tables.parent_invites).toHaveLength(1);
    await confirmInvite(String(inviteRow().id), "kid", db);
    tables.parent_student_links.length = 0;
    expect(await askToConnect("kid", "dad", db, now)).toBe("answered");
  });

  it("nobody else can answer it, and no link or code opens it", async () => {
    await askToConnect("kid", "dad", db, now);
    const id = String(inviteRow().id);
    expect(await confirmInvite(id, "kid-2", db)).toBe("missing");
    expect(await declineInvite(id, "kid-2", db, now)).toBe(false);
    expect(await confirmInvite(id, "dad", db)).toBe("missing");
    expect(linked("dad", "kid")).toBe(false);
  });

  it("two parents on one seat each wait, and the student's own invite stays open beside them", async () => {
    const own = await invite();
    await askToConnect("kid", "dad", db, now);
    await askToConnect("kid", "mom", db, now);
    expect((await claimsToAnswer("kid", db, now)).map((c) => c.name)).toEqual([
      "Sam Doe",
      "Rachel Doe",
    ]);
    expect((await viewInvite({ token: own.token }, "stranger", db, now)).outcome).toBe("claimed");
  });

  it("refuses an account that is not a parent's, or a student that is not a student", async () => {
    expect(await askToConnect("kid", "tutor", db, now)).toBe("role");
    expect(await askToConnect("mom", "dad", db, now)).toBe("role");
    expect(await askToConnect("kid", "kid", db, now)).toBe("role");
    expect(tables.parent_invites).toEqual([]);
  });
});
