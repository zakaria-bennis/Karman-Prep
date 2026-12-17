import { describe, expect, it } from "vitest";
import { INVITE_TOKEN_PATTERN, newInviteToken } from "./invite-core";
import {
  decideClaim,
  decideCodeAttempt,
  decideConfirm,
  decideStudentCreate,
  formatLinkCode,
  LINK_CODE_PATTERN,
  newLinkCode,
  normalizeLinkCode,
  PARENT_INVITE_LIMITS,
  PARENT_LINK_TOKEN_PATTERN,
  type ConfirmFacts,
  type ParentInviteRow,
} from "./parent-invite-model";

const NOW = new Date("2026-11-28T12:00:00.000Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3600_000).toISOString();
const hoursAhead = (h: number) => new Date(NOW.getTime() + h * 3600_000).toISOString();

function row(over: Partial<ParentInviteRow> = {}): ParentInviteRow {
  return {
    id: "inv-1",
    studentUserId: "kid",
    createdAt: hoursAgo(1),
    expiresAt: hoursAhead(24),
    claimedByUserId: null,
    acceptedAt: null,
    declinedAt: null,
    revokedAt: null,
    ...over,
  };
}

describe("codes and links", () => {
  it("makes 8-character codes without look-alikes, typed loosely", () => {
    const code = newLinkCode();
    expect(LINK_CODE_PATTERN.test(code)).toBe(true);
    expect(code).not.toMatch(/[IO01]/);
    expect(normalizeLinkCode(` ${formatLinkCode(code).toLowerCase()} `)).toBe(code);
  });

  it("takes new 43-character links and the older 32-character ones until they expire", () => {
    expect(PARENT_LINK_TOKEN_PATTERN.test(newInviteToken())).toBe(true);
    expect(INVITE_TOKEN_PATTERN.test("seed-invite-ava-patel-0000000001")).toBe(false);
    expect(PARENT_LINK_TOKEN_PATTERN.test("seed-invite-ava-patel-0000000001")).toBe(true);
    expect(PARENT_LINK_TOKEN_PATTERN.test("../../admin")).toBe(false);
  });
});

describe("decideStudentCreate (flooding)", () => {
  it(`allows ${PARENT_INVITE_LIMITS.perDay} invites a day, each for 14 days`, () => {
    expect(decideStudentCreate([], NOW)).toEqual({ ok: true, expiresAt: hoursAhead(14 * 24) });
    const today = Array.from({ length: PARENT_INVITE_LIMITS.perDay }, (_, i) => hoursAgo(i + 1));
    expect(decideStudentCreate(today, NOW)).toEqual({ ok: false, reason: "limit" });
    expect(
      decideStudentCreate(
        today.map(() => hoursAgo(30)),
        NOW
      ).ok
    ).toBe(true);
  });
});

describe("decideClaim (an adult opens the link or types the code)", () => {
  it("lets the first adult claim an open invite", () => {
    expect(decideClaim(row(), "mom", NOW)).toBe("claimed");
  });
  it("tells the same adult they are still waiting", () => {
    expect(decideClaim(row({ claimedByUserId: "mom" }), "mom", NOW)).toBe("yours");
  });
  it("refuses a second adult (a forwarded link)", () => {
    expect(decideClaim(row({ claimedByUserId: "mom" }), "stranger", NOW)).toBe("taken");
  });
  it("refuses unknown, used, declined, cancelled and expired invites", () => {
    expect(decideClaim(null, "mom", NOW)).toBe("missing");
    expect(decideClaim(row({ acceptedAt: hoursAgo(0) }), "mom", NOW)).toBe("closed");
    expect(decideClaim(row({ declinedAt: hoursAgo(0) }), "mom", NOW)).toBe("closed");
    expect(decideClaim(row({ revokedAt: hoursAgo(0) }), "mom", NOW)).toBe("closed");
    expect(decideClaim(row({ expiresAt: hoursAgo(0) }), "mom", NOW)).toBe("expired");
  });
  it("refuses the student's own account", () => {
    expect(decideClaim(row(), "kid", NOW)).toBe("self");
  });
});

describe("decideConfirm (the student says yes)", () => {
  const facts = (over: Partial<ConfirmFacts> = {}): ConfirmFacts => ({
    invite: row({ claimedByUserId: "mom" }),
    student: { id: "kid", role: "student" },
    adultRole: "parent",
    otherParents: 0,
    ...over,
  });
  it("links a claimed invite", () => {
    expect(decideConfirm(facts(), NOW)).toBe("linked");
  });
  it("refuses another student's invite", () => {
    expect(decideConfirm(facts({ student: { id: "other", role: "student" } }), NOW)).toBe(
      "missing"
    );
  });
  it("refuses an invite nobody opened", () => {
    expect(decideConfirm(facts({ invite: row() }), NOW)).toBe("unclaimed");
  });
  it("refuses a used or expired invite", () => {
    expect(
      decideConfirm(
        facts({ invite: row({ claimedByUserId: "mom", acceptedAt: hoursAgo(0) }) }),
        NOW
      )
    ).toBe("closed");
    expect(
      decideConfirm(facts({ invite: row({ claimedByUserId: "mom", expiresAt: hoursAgo(0) }) }), NOW)
    ).toBe("expired");
  });
  it("refuses an adult whose account is not a parent's", () => {
    expect(decideConfirm(facts({ adultRole: "tutor" }), NOW)).toBe("role");
  });
  it("refuses a fifth parent", () => {
    expect(decideConfirm(facts({ otherParents: PARENT_INVITE_LIMITS.maxParents }), NOW)).toBe(
      "full"
    );
  });
});

describe("decideCodeAttempt", () => {
  it("stops one account after 10 wrong codes a day, and everyone after 300 an hour", () => {
    expect(decideCodeAttempt(9, 0)).toBe("ok");
    expect(decideCodeAttempt(PARENT_INVITE_LIMITS.wrongCodesPerAccount, 0)).toBe("account");
    expect(decideCodeAttempt(0, PARENT_INVITE_LIMITS.wrongCodesSitewide)).toBe("sitewide");
  });
});
