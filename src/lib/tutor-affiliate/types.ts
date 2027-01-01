// ============================================================
// Tutor affiliate plan — shared types and the three ports:
//   · AffiliateStore   — codes and links (./store.ts, Supabase)
//   · AffiliateBilling — the tutor's $199 subscription
//   · AffiliateGrants  — the student's free Pro
// Billing and grants belong to the pricing session's
// src/lib/plans/; ./plan-bridge.ts adapts them. Tests use
// in-memory versions (src/test/tutor-affiliate-memory-store.ts).
// ============================================================

export interface AffiliateUser {
  /** users.id (uuid) */
  id: string;
  clerkId: string;
  role: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string;
}

/** One row per affiliate tutor; the lock row for the seat cap. */
export interface AffiliateRecord {
  id: string;
  tutorUserId: string;
  seatLimit: number;
}

/** The tutor's tutor-affiliate subscription, as the pricing session stores it. */
export interface TutorSubscription {
  /** Stripe subscription status: active, trialing, past_due, canceled… */
  status: string;
  currentPeriodEnd: string | null;
  createdAt?: string | null;
  trialEnd?: string | null;
  /** Canceled, and still on until its last day (Stripe's cancel_at_period_end and cancel_at). */
  cancelAtPeriodEnd?: boolean | null;
  cancelAt?: string | null;
}

export interface AffiliateCode {
  id: string;
  affiliateId: string;
  code: string;
  createdAt: string;
  retiredAt: string | null;
}

export type LinkRemover = "tutor" | "student" | "admin";

/** A redemption: the tutor-to-student link. */
export interface AffiliateLink {
  id: string;
  affiliateId: string;
  codeId: string;
  studentUserId: string;
  redeemedAt: string;
  removedAt: string | null;
  removedBy: LinkRemover | null;
  studentNoticeSeenAt: string | null;
}

/** Something the tutor may not do, in words written for them: the only errors a screen repeats. */
export class AffiliateRefusal extends Error {}

/** The database refused a link because the tutor's seats are full. */
export class SeatLimitReachedError extends Error {
  constructor() {
    super("This tutor's group is full.");
    this.name = "SeatLimitReachedError";
  }
}

/** The code was replaced while the student was joining with it. */
export class CodeRetiredError extends Error {
  constructor() {
    super("This code is no longer used.");
    this.name = "CodeRetiredError";
  }
}

/** The database refused a link because the student already has one. */
export class StudentAlreadyLinkedError extends Error {
  constructor() {
    super("This student already belongs to a tutor's group.");
    this.name = "StudentAlreadyLinkedError";
  }
}

/** A freshly generated code collided with an existing one. */
export class CodeTakenError extends Error {
  constructor() {
    super("That code is already taken.");
    this.name = "CodeTakenError";
  }
}

export interface AffiliateStore {
  userByClerkId(clerkId: string): Promise<AffiliateUser | null>;
  usersByIds(ids: readonly string[]): Promise<AffiliateUser[]>;
  setUserRole(userId: string, role: "affiliate_tutor"): Promise<void>;

  affiliateById(id: string): Promise<AffiliateRecord | null>;
  affiliateByTutor(tutorUserId: string): Promise<AffiliateRecord | null>;
  /** The tutor's row, created on first use. */
  ensureAffiliate(tutorUserId: string): Promise<AffiliateRecord>;

  liveCodeByValue(code: string): Promise<AffiliateCode | null>;
  liveCodeForAffiliate(affiliateId: string): Promise<AffiliateCode | null>;
  /** Retire the live code (if any) and store `code` as the new live one. Throws CodeTakenError. */
  replaceLiveCode(affiliateId: string, code: string, at: string): Promise<AffiliateCode>;

  liveLinksForAffiliate(affiliateId: string): Promise<AffiliateLink[]>;
  liveLinkForStudent(studentUserId: string): Promise<AffiliateLink | null>;
  latestLinkForStudent(studentUserId: string): Promise<AffiliateLink | null>;
  /** Whether the tutor or an admin took this student out of this group after `code` was made. */
  tutorRemovedStudentSince(
    studentUserId: string,
    code: Pick<AffiliateCode, "affiliateId" | "createdAt">
  ): Promise<boolean>;
  /** In one step, or not at all: ends the link to another tutor and its Pro (`leavesLinkId`), makes this one
   *  and gives the student Pro, sponsored by this tutor.
   *  Throws CodeRetiredError, SeatLimitReachedError or StudentAlreadyLinkedError. */
  join(input: {
    codeId: string;
    studentUserId: string;
    leavesLinkId: string | null;
    at: string;
  }): Promise<AffiliateLink>;
  /** The sessions still ahead that this tutor put in with this student are canceled; past ones stay. */
  cancelSessionsAhead(tutorUserId: string, studentUserId: string, at: string): Promise<void>;
  endLink(linkId: string, removedBy: LinkRemover, at: string): Promise<void>;
  markNoticeSeen(linkId: string, at: string): Promise<void>;
}

export interface AffiliateBilling {
  subscriptionFor(tutorUserId: string): Promise<TutorSubscription | null>;
}

export interface AffiliateGrants {
  /** Takes back the Pro a link carried. It is given as the student joins (AffiliateStore.join). */
  revoke(input: { studentUserId: string; redemptionId: string }): Promise<void>;
}

export interface AffiliateDeps {
  store: AffiliateStore;
  billing: AffiliateBilling;
  grants: AffiliateGrants;
}
