/*
 * The rules of a student's invite to a parent, with no database in them, so they can be tested on
 * their own. The server module (invites.ts) holds the threat model and the database work;
 * confirm_parent_invite in supabase/migrations/20261128130000_parent_invites_hashed_confirmed.sql
 * repeats decideConfirm's checks inside the transaction that links the two.
 */
import { countSince, DAY_MS, MAX_PARENTS_PER_STUDENT } from "./invite-core";
import { JOIN_CODE_ALPHABET } from "@/lib/school/terms";

export const PARENT_INVITE_LIMITS = {
  /** Invites one student may make in any 24 hours. */
  perDay: 5,
  /** How long an invite works. */
  ttlDays: 14,
  /** Wrong codes one account may type in any 24 hours. */
  wrongCodesPerAccount: 10,
  /** Wrong codes typed across the whole site in any hour, from every account together. */
  wrongCodesSitewide: 300,
  maxParents: MAX_PARENTS_PER_STUDENT,
} as const;

/** Links made from now on are INVITE_TOKEN_PATTERN (43 characters). Links sent before
 *  2026-11-28 are 32; both lengths fall in this range. Once those have expired (14 days after
 *  the deploy), this can become INVITE_TOKEN_PATTERN. */
export const PARENT_LINK_TOKEN_PATTERN = /^[A-Za-z0-9_-]{24,64}$/;

export const LINK_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/;

/** Eight characters without look-alikes, shown as two groups of four ("K7Q2-MP4X"). */
export function newLinkCode(
  random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))
): string {
  let code = "";
  for (const b of random(8)) code += JOIN_CODE_ALPHABET[b % JOIN_CODE_ALPHABET.length];
  return code;
}

/** Typed by hand: accept lower case, spaces and dashes. */
export function normalizeLinkCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, "");
}

export function formatLinkCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export interface ParentInviteRow {
  id: string;
  studentUserId: string;
  createdAt: string;
  expiresAt: string;
  claimedByUserId: string | null;
  acceptedAt: string | null;
  declinedAt: string | null;
  revokedAt: string | null;
}

const closed = (r: ParentInviteRow) => Boolean(r.acceptedAt || r.declinedAt || r.revokedAt);
const expired = (r: ParentInviteRow, now: Date) => new Date(r.expiresAt).getTime() <= now.getTime();

/** May this student make another invite now? `createdAt` is when each of their invites was made. */
export function decideStudentCreate(
  createdAt: string[],
  now: Date
): { ok: true; expiresAt: string } | { ok: false; reason: "limit" } {
  if (countSince(createdAt, DAY_MS, now) >= PARENT_INVITE_LIMITS.perDay)
    return { ok: false, reason: "limit" };
  return {
    ok: true,
    expiresAt: new Date(now.getTime() + PARENT_INVITE_LIMITS.ttlDays * DAY_MS).toISOString(),
  };
}

export type ClaimOutcome =
  /** This adult now waits for the student's yes. */
  | "claimed"
  /** This adult had already claimed it: still waiting. */
  | "yours"
  /** Another adult opened it first. */
  | "taken"
  | "missing"
  | "closed"
  | "expired"
  /** The student opened their own invite. */
  | "self";

/** An adult opens the link or types the code. Nothing is linked by this. */
export function decideClaim(
  invite: ParentInviteRow | null,
  adultUserId: string,
  now: Date
): ClaimOutcome {
  if (!invite) return "missing";
  if (invite.studentUserId === adultUserId) return "self";
  if (closed(invite)) return "closed";
  if (expired(invite, now)) return "expired";
  if (invite.claimedByUserId === adultUserId) return "yours";
  if (invite.claimedByUserId) return "taken";
  return "claimed";
}

export type ConfirmOutcome =
  | "linked"
  | "missing"
  | "unclaimed"
  | "closed"
  | "expired"
  | "role"
  | "full";

export interface ConfirmFacts {
  invite: ParentInviteRow | null;
  student: { id: string; role: string | null };
  /** The claiming adult's account role, as it is now. */
  adultRole: string | null;
  /** Parents other than this adult the student is already connected to. */
  otherParents: number;
}

/** The student says yes. The SQL function makes the same checks, in the same order. */
export function decideConfirm(f: ConfirmFacts, now: Date): ConfirmOutcome {
  const inv = f.invite;
  if (!inv || inv.studentUserId !== f.student.id) return "missing";
  if (closed(inv)) return "closed";
  if (expired(inv, now)) return "expired";
  if (!inv.claimedByUserId) return "unclaimed";
  if (f.student.role !== "student" || f.adultRole !== "parent") return "role";
  if (f.otherParents >= PARENT_INVITE_LIMITS.maxParents) return "full";
  return "linked";
}

/** May this account try a code now? `account` counts its wrong codes in the last 24 hours,
 *  `sitewide` every account's wrong codes in the last hour. */
export function decideCodeAttempt(
  account: number,
  sitewide: number
): "ok" | "account" | "sitewide" {
  if (account >= PARENT_INVITE_LIMITS.wrongCodesPerAccount) return "account";
  if (sitewide >= PARENT_INVITE_LIMITS.wrongCodesSitewide) return "sitewide";
  return "ok";
}
