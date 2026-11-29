/*
 * The rules of a parent's invite to their student, with no database in them, so they can be tested
 * on their own. The server module (student-invites.ts) holds the threat model and the database
 * work; supabase/migrations/20261128120000_student_invites.sql repeats decideAccept's checks inside
 * the transaction that spends the invite.
 */

/** 32 random bytes, base64url: 43 characters, about 2^256 possibilities. */
export const STUDENT_INVITE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const STUDENT_INVITE_LIMITS = {
  /** Links one parent may make in any 24 hours. */
  perDay: 10,
  /** Links one parent may have waiting at once; a new one cancels the oldest beyond this. */
  open: 3,
  /** Parents one student may be connected to. */
  maxParents: 4,
  /** How long a link works. */
  ttlDays: 7,
} as const;

/** Where the student goes after saying yes or no. Fixed here: never read from the link. */
export const STUDENT_INVITE_NEXT = "/learn/tests";

export const studentInvitePath = (token: string) => `/join/student/${token}`;

export function newStudentInviteToken(
  random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))
): string {
  const bytes = random(32);
  if (bytes.length !== 32) throw new Error("A link needs 32 random bytes.");
  return Buffer.from(bytes).toString("base64url");
}

/** What the database keeps instead of the token: its SHA-256, in hex. */
export async function hashStudentInviteToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Buffer.from(digest).toString("hex");
}

export interface InviteRow {
  id: string;
  parentUserId: string;
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  acceptedByUserId: string | null;
  declinedAt: string | null;
  revokedAt: string | null;
}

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
  const dayAgo = now.getTime() - 24 * 60 * 60 * 1000;
  const today = recent.filter((r) => new Date(r.createdAt).getTime() > dayAgo);
  if (today.length >= STUDENT_INVITE_LIMITS.perDay) return { ok: false, reason: "limit" };
  const waiting = recent
    .filter((r) => inviteStatus(r, now) === "waiting")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const extra = waiting.length - (STUDENT_INVITE_LIMITS.open - 1);
  const cancel = extra > 0 ? waiting.slice(0, extra).map((r) => r.id) : [];
  const expiresAt = new Date(
    now.getTime() + STUDENT_INVITE_LIMITS.ttlDays * 24 * 60 * 60 * 1000
  ).toISOString();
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
