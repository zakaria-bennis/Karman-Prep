import { describe, expect, it } from "vitest";
import {
  decideAccept,
  decideCreate,
  hashStudentInviteToken,
  inviteStatus,
  newStudentInviteToken,
  STUDENT_INVITE_LIMITS,
  STUDENT_INVITE_NEXT,
  STUDENT_INVITE_TOKEN_PATTERN,
  studentInvitePath,
  type AcceptFacts,
  type InviteRow,
} from "./student-invite-model";

const NOW = new Date("2026-11-28T12:00:00.000Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3600_000).toISOString();
const hoursAhead = (h: number) => new Date(NOW.getTime() + h * 3600_000).toISOString();

function row(over: Partial<InviteRow> = {}): InviteRow {
  return {
    id: over.id ?? "inv-1",
    parentUserId: "parent-1",
    createdAt: hoursAgo(1),
    expiresAt: hoursAhead(24),
    acceptedAt: null,
    acceptedByUserId: null,
    declinedAt: null,
    revokedAt: null,
    ...over,
  };
}

describe("the token", () => {
  it("is 32 random bytes in base64url, 43 characters", () => {
    const token = newStudentInviteToken();
    expect(token).toHaveLength(43);
    expect(STUDENT_INVITE_TOKEN_PATTERN.test(token)).toBe(true);
  });

  it("never repeats across many draws", () => {
    const seen = new Set(Array.from({ length: 2000 }, () => newStudentInviteToken()));
    expect(seen.size).toBe(2000);
  });

  it("refuses a short random source rather than make a weak link", () => {
    expect(() => newStudentInviteToken(() => new Uint8Array(8))).toThrow();
  });

  it("turns away short, long and odd tokens", () => {
    const good = newStudentInviteToken();
    for (const bad of [good.slice(1), `${good}A`, `${good.slice(1)}=`, `${good.slice(1)}/`, ""])
      expect(STUDENT_INVITE_TOKEN_PATTERN.test(bad)).toBe(false);
  });

  it("is stored as a SHA-256 hash that cannot be used as a link", async () => {
    const token = newStudentInviteToken();
    const hash = await hashStudentInviteToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashStudentInviteToken(token)).toBe(hash);
    expect(hash).not.toContain(token);
    expect(STUDENT_INVITE_TOKEN_PATTERN.test(hash)).toBe(false);
    expect(await hashStudentInviteToken(newStudentInviteToken())).not.toBe(hash);
  });

  it("matches the known SHA-256 of a fixed string", async () => {
    expect(await hashStudentInviteToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
  });
});

describe("where the link goes", () => {
  it("opens the join page and ends at a fixed address", () => {
    expect(studentInvitePath("x".repeat(43))).toBe(`/join/student/${"x".repeat(43)}`);
    expect(STUDENT_INVITE_NEXT).toBe("/learn/tests");
  });
});

describe("inviteStatus", () => {
  it("names each state", () => {
    expect(inviteStatus(row(), NOW)).toBe("waiting");
    expect(inviteStatus(row({ acceptedAt: hoursAgo(0), acceptedByUserId: "s" }), NOW)).toBe(
      "connected"
    );
    expect(inviteStatus(row({ declinedAt: hoursAgo(0) }), NOW)).toBe("declined");
    expect(inviteStatus(row({ revokedAt: hoursAgo(0) }), NOW)).toBe("cancelled");
    expect(inviteStatus(row({ expiresAt: NOW.toISOString() }), NOW)).toBe("expired");
  });
});

describe("decideCreate (flooding)", () => {
  it("allows a first link and sets a 7-day expiry", () => {
    const d = decideCreate([], NOW);
    expect(d).toEqual({ ok: true, cancel: [], expiresAt: hoursAhead(24 * 7) });
  });

  it(`refuses the ${STUDENT_INVITE_LIMITS.perDay + 1}th link in a day`, () => {
    const today = Array.from({ length: STUDENT_INVITE_LIMITS.perDay }, (_, i) =>
      row({ id: `i${i}`, createdAt: hoursAgo(i + 1), revokedAt: hoursAgo(0) })
    );
    expect(decideCreate(today, NOW)).toEqual({ ok: false, reason: "limit" });
  });

  it("counts only the last 24 hours", () => {
    const old = Array.from({ length: 20 }, (_, i) =>
      row({ id: `o${i}`, createdAt: hoursAgo(25 + i), expiresAt: hoursAgo(1) })
    );
    expect(decideCreate(old, NOW).ok).toBe(true);
  });

  it("keeps at most 3 links waiting by cancelling the oldest", () => {
    const waiting = [
      row({ id: "new", createdAt: hoursAgo(1) }),
      row({ id: "oldest", createdAt: hoursAgo(30) }),
      row({ id: "mid", createdAt: hoursAgo(5) }),
    ];
    const d = decideCreate(waiting, NOW);
    expect(d.ok && d.cancel).toEqual(["oldest"]);
  });
});

describe("decideAccept (who may say yes)", () => {
  const facts = (over: Partial<AcceptFacts> = {}): AcceptFacts => ({
    invite: row(),
    student: { id: "student-1", role: "student" },
    parentRole: "parent",
    otherParents: 0,
    ...over,
  });

  it("links a signed-in student to a parent", () => {
    expect(decideAccept(facts(), NOW)).toBe("linked");
  });
  it("refuses a link that does not exist (tampered or guessed)", () => {
    expect(decideAccept(facts({ invite: null }), NOW)).toBe("missing");
  });
  it("refuses a link already used, declined or cancelled", () => {
    for (const over of [
      { acceptedAt: hoursAgo(0), acceptedByUserId: "s" },
      { declinedAt: hoursAgo(0) },
      { revokedAt: hoursAgo(0) },
    ])
      expect(decideAccept(facts({ invite: row(over) }), NOW)).toBe("closed");
  });
  it("refuses an expired link", () => {
    expect(decideAccept(facts({ invite: row({ expiresAt: hoursAgo(0) }) }), NOW)).toBe("expired");
  });
  it("refuses the parent's own account", () => {
    expect(decideAccept(facts({ student: { id: "parent-1", role: "parent" } }), NOW)).toBe("self");
  });
  it("refuses parent, tutor, admin and roleless accounts", () => {
    for (const role of ["parent", "tutor", "admin", null])
      expect(decideAccept(facts({ student: { id: "x", role } }), NOW)).toBe("role");
  });
  it("refuses when the inviter is no longer a parent account", () => {
    expect(decideAccept(facts({ parentRole: "student" }), NOW)).toBe("role");
  });
  it(`refuses a student who already has ${STUDENT_INVITE_LIMITS.maxParents} parents`, () => {
    expect(decideAccept(facts({ otherParents: STUDENT_INVITE_LIMITS.maxParents }), NOW)).toBe(
      "full"
    );
  });
});
