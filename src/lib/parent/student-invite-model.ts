/*
 * The rules of a parent's invite to their student, with no database in them, so they can be tested
 * on their own. The server module (student-invites.ts) holds the threat model and the database
 * work; supabase/migrations/20261128120000_student_invites.sql repeats decideAccept's checks inside
 * the transaction that spends the invite. The token and the shared limits are invite-core.ts.
 */
import { countSince, DAY_MS, MAX_PARENTS_PER_STUDENT } from "./invite-core";

export const STUDENT_INVITE_LIMITS = {
  /** Links one parent may make in any 24 hours (founder, 2026-12-31; it was 10). */
  perDay: 10,
  /** Links one parent may have waiting at once; a new one cancels the oldest beyond this. As many as a day allows: at
   *  three, a parent of two who made each link a second time broke the first child's without a word. */
  open: 10,
  /** Parents one student may be connected to. */
  maxParents: MAX_PARENTS_PER_STUDENT,
  /** How long a link works. */
  ttlDays: 7,
} as const;

/** Where the student goes after saying yes or no. Fixed here: never read from the link. */
export const STUDENT_INVITE_NEXT = "/learn/diagnostic";

export const studentInvitePath = (token: string) => `/join/student/${token}`;

export interface InviteRow {
  id: string;
  parentUserId: string;
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  acceptedByUserId: string | null;
  declinedAt: string | null;
  revokedAt: string | null;
  /** The student's first name in the parent's own word; null on old ones, and once it is accepted or canceled. */
  label: string | null;
}

/** What a parent types for who the link is for: a label on their own list. Whoever opens the link reads its first name. */
export const LABEL_MAX = 40;

/** The longest first name an invitation shows; a longer one is cut. */
const SHOWN_MAX = 24;
const FIRST_NAME = /^\p{L}[\p{L}\p{M}'’\u200c\u200d-]*$/u;

/** The first name an open invitation says it is for (founder, 2027-01-01: "Yes, show the first name"). One word, and
 *  only if it is a name: an email address, a link or a note the parent typed there stays on their own list. */
export function invitedName(label: string | null | undefined): string | null {
  const first = (label ?? "").normalize("NFC").trim().split(/\s+/)[0];
  if (!FIRST_NAME.test(first)) return null;
  const letters = [...new Intl.Segmenter().segment(first)].map((l) => l.segment);
  return letters.length > SHOWN_MAX ? `${letters.slice(0, SHOWN_MAX).join("")}…` : first;
}

/** Whether two names mean the same student on a parent's list. */
export const sameLabel = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

export type InviteStatus = "waiting" | "connected" | "declined" | "cancelled" | "expired";

export function inviteStatus(row: InviteRow, now: Date): InviteStatus {
  if (row.acceptedAt) return "connected";
  if (row.declinedAt) return "declined";
  if (row.revokedAt) return "cancelled";
  return new Date(row.expiresAt).getTime() <= now.getTime() ? "expired" : "waiting";
}

export type CreateDecision =
  | { ok: true; cancel: string[]; expiresAt: string }
  | { ok: false; reason: "limit" };

/**
 * May this parent make another link now? `recent` is every link they made in the last 24 hours or
 * still waiting (newest first is not assumed). Beyond the open limit, the oldest waiting ones are
 * cancelled so that no more than `open` links work at once.
 */
export function decideCreate(recent: InviteRow[], now: Date): CreateDecision {
  if (
    countSince(
      recent.map((r) => r.createdAt),
      DAY_MS,
      now
    ) >= STUDENT_INVITE_LIMITS.perDay
  )
    return { ok: false, reason: "limit" };
  const waiting = recent
    .filter((r) => inviteStatus(r, now) === "waiting")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const extra = waiting.length - (STUDENT_INVITE_LIMITS.open - 1);
  const cancel = extra > 0 ? waiting.slice(0, extra).map((r) => r.id) : [];
  const expiresAt = new Date(now.getTime() + STUDENT_INVITE_LIMITS.ttlDays * DAY_MS).toISOString();
  return { ok: true, cancel, expiresAt };
}

export type AcceptOutcome = "linked" | "missing" | "closed" | "expired" | "self" | "role" | "full";

export interface AcceptFacts {
  invite: InviteRow | null;
  /** The account saying yes. */
  student: { id: string; role: string | null };
  /** The account that made the link, as it is now. */
  parentRole: string | null;
  /** Parents other than this one the student is already connected to. */
  otherParents: number;
}

/** Whether a signed-in account may take this invite. The SQL function makes the same checks. */
export function decideAccept(f: AcceptFacts, now: Date): AcceptOutcome {
  const inv = f.invite;
  if (!inv) return "missing";
  if (inv.acceptedAt || inv.declinedAt || inv.revokedAt) return "closed";
  if (new Date(inv.expiresAt).getTime() <= now.getTime()) return "expired";
  if (inv.parentUserId === f.student.id) return "self";
  if (f.student.role !== "student" || f.parentRole !== "parent") return "role";
  if (f.otherParents >= STUDENT_INVITE_LIMITS.maxParents) return "full";
  return "linked";
}
