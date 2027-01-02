import { describe, expect, it } from "vitest";
import {
  decideAccept,
  decideCreate,
  invitedName,
  inviteStatus,
  STUDENT_INVITE_LIMITS,
  STUDENT_INVITE_NEXT,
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
    label: null,
    ...over,
  };
}

describe("where the link goes", () => {
  it("opens the join page and ends at a fixed address", () => {
    expect(studentInvitePath("x".repeat(43))).toBe(`/join/student/${"x".repeat(43)}`);
    expect(STUDENT_INVITE_NEXT).toBe("/learn/diagnostic");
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

  it("keeps at most its limit of links waiting by cancelling the oldest", () => {
    const waiting = [
      row({ id: "new", createdAt: hoursAgo(1) }),
      row({ id: "oldest", createdAt: hoursAgo(90) }),
      ...Array.from({ length: STUDENT_INVITE_LIMITS.open - 2 }, (_, i) =>
        row({ id: `mid-${i}`, createdAt: hoursAgo(30 + i) })
      ),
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

describe("the first name an invitation shows", () => {
  it("is one name, as typed", () => {
    expect(invitedName(" Lea ")).toBe("Lea");
    expect(invitedName("Lea Haddad")).toBe("Lea");
    for (const name of ["Zoë", "D’Angelo", "Anne-Marie", "محمد", "小明"])
      expect(invitedName(name)).toBe(name);
  });
  it("is nothing without a name, or for what is not one", () => {
    for (const typed of [
      null,
      "",
      "  ",
      "lea@example.com",
      "evil.com/x",
      "<b>Lea</b>",
      "5551234",
      "\u202eaeL",
    ])
      expect(invitedName(typed)).toBeNull();
  });
  it("is cut when very long", () => {
    expect(invitedName("L" + "e".repeat(39))).toBe("L" + "e".repeat(23) + "…");
  });
});
