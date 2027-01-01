import { AFFILIATE_SEAT_LIMIT } from "@/lib/tutor-affiliate/rules";
// In-memory affiliate dependencies for unit tests. The store mirrors the
// database invariants from 20261108043000_tutor_affiliate.sql and
// 20270101093000_tutor_code_join.sql: one live code per tutor, one live
// link per student, the per-tutor seat cap, and joining in one step.
// Billing and grants stand in for the pricing session's src/lib/plans/.

import {
  CodeRetiredError,
  CodeTakenError,
  SeatLimitReachedError,
  StudentAlreadyLinkedError,
  type AffiliateBilling,
  type AffiliateCode,
  type AffiliateDeps,
  type AffiliateGrants,
  type AffiliateLink,
  type AffiliateRecord,
  type AffiliateStore,
  type AffiliateUser,
  type TutorSubscription,
} from "@/lib/tutor-affiliate/types";
import type { HomeworkItem, HomeworkStore } from "@/lib/tutor-affiliate/homework";

export interface MemoryAffiliateStore extends AffiliateStore {
  addUser(input: Partial<AffiliateUser> & { clerkId: string; role: string }): AffiliateUser;
  addAffiliate(input: Partial<AffiliateRecord> & { tutorUserId: string }): AffiliateRecord;
  addCode(affiliateId: string, code: string): AffiliateCode;
  failNextJoinWith(error: Error): void;
  /** Practice grants currently held, by redemption id. */
  activeGrants: Map<string, { studentUserId: string; tutorUserId: string }>;
  links: AffiliateLink[];
  users: AffiliateUser[];
  sessions: MemorySession[];
}

/** A tutor's own session with a student (tutor_own_sessions). */
export interface MemorySession {
  tutorUserId: string;
  studentUserId: string;
  startsAt: string;
  canceledAt: string | null;
}

export function createMemoryAffiliateStore(): MemoryAffiliateStore {
  const users: AffiliateUser[] = [];
  const affiliates: AffiliateRecord[] = [];
  const codes: AffiliateCode[] = [];
  const links: AffiliateLink[] = [];
  const sessions: MemorySession[] = [];
  const activeGrants: MemoryAffiliateStore["activeGrants"] = new Map();
  let nextJoinError: Error | null = null;
  let seq = 0;
  const id = (prefix: string) => `${prefix}-${++seq}`;

  return {
    users,
    links,
    sessions,
    activeGrants,
    addUser(input) {
      const user: AffiliateUser = {
        id: input.id ?? id("user"),
        clerkId: input.clerkId,
        role: input.role,
        firstName: input.firstName ?? null,
        lastName: input.lastName ?? null,
        email: input.email ?? `${input.clerkId}@example.test`,
      };
      users.push(user);
      return user;
    },
    addAffiliate(input) {
      const record: AffiliateRecord = {
        id: input.id ?? id("aff"),
        tutorUserId: input.tutorUserId,
        seatLimit: input.seatLimit ?? AFFILIATE_SEAT_LIMIT,
      };
      affiliates.push(record);
      return record;
    },
    addCode(affiliateId, code) {
      const row: AffiliateCode = {
        id: id("code"),
        affiliateId,
        code,
        createdAt: "2026-11-01T00:00:00.000Z",
        retiredAt: null,
      };
      codes.push(row);
      return row;
    },
    failNextJoinWith(error) {
      nextJoinError = error;
    },

    async userByClerkId(clerkId) {
      return users.find((u) => u.clerkId === clerkId) ?? null;
    },
    async usersByIds(ids) {
      return users.filter((u) => ids.includes(u.id));
    },
    async setUserRole(userId, role) {
      const user = users.find((u) => u.id === userId);
      if (user) user.role = role;
    },
    async affiliateById(affiliateId) {
      return affiliates.find((a) => a.id === affiliateId) ?? null;
    },
    async affiliateByTutor(tutorUserId) {
      return affiliates.find((a) => a.tutorUserId === tutorUserId) ?? null;
    },
    async ensureAffiliate(tutorUserId) {
      const existing = affiliates.find((a) => a.tutorUserId === tutorUserId);
      if (existing) return existing;
      const record: AffiliateRecord = {
        id: id("aff"),
        tutorUserId,
        seatLimit: AFFILIATE_SEAT_LIMIT,
      };
      affiliates.push(record);
      return record;
    },
    async liveCodeByValue(code) {
      return codes.find((c) => c.code === code && c.retiredAt === null) ?? null;
    },
    async liveCodeForAffiliate(affiliateId) {
      return codes.find((c) => c.affiliateId === affiliateId && c.retiredAt === null) ?? null;
    },
    async replaceLiveCode(affiliateId, code, at) {
      if (codes.some((c) => c.code === code)) throw new CodeTakenError();
      for (const c of codes) {
        if (c.affiliateId === affiliateId && c.retiredAt === null) c.retiredAt = at;
      }
      const row: AffiliateCode = {
        id: id("code"),
        affiliateId,
        code,
        createdAt: at,
        retiredAt: null,
      };
      codes.push(row);
      return row;
    },
    async liveLinksForAffiliate(affiliateId) {
      return links.filter((l) => l.affiliateId === affiliateId && l.removedAt === null);
    },
    async liveLinkForStudent(studentUserId) {
      return links.find((l) => l.studentUserId === studentUserId && l.removedAt === null) ?? null;
    },
    async latestLinkForStudent(studentUserId) {
      const mine = links.filter((l) => l.studentUserId === studentUserId);
      return mine.length ? mine[mine.length - 1] : null;
    },
    async tutorRemovedStudentSince(studentUserId, code) {
      return links.some(
        (l) =>
          l.studentUserId === studentUserId &&
          l.affiliateId === code.affiliateId &&
          (l.removedBy === "tutor" || l.removedBy === "admin") &&
          l.removedAt! > code.createdAt
      );
    },
    async join({ codeId, studentUserId, leavesLinkId, at }) {
      if (nextJoinError) {
        const error = nextJoinError;
        nextJoinError = null;
        throw error;
      }
      // everything is checked before anything changes: the database does all of it or none
      const code = codes.find((c) => c.id === codeId && c.retiredAt === null);
      const affiliate = affiliates.find((a) => a.id === code?.affiliateId);
      if (!code || !affiliate) throw new CodeRetiredError();
      const live = links.filter((l) => l.removedAt === null);
      if (live.filter((l) => l.affiliateId === affiliate.id).length >= affiliate.seatLimit)
        throw new SeatLimitReachedError();
      const old = live.find((l) => l.studentUserId === studentUserId);
      if (old && old.id !== leavesLinkId) throw new StudentAlreadyLinkedError();
      if (old) {
        old.removedAt = at;
        old.removedBy = "student";
        activeGrants.delete(old.id);
      }
      const link: AffiliateLink = {
        id: id("link"),
        affiliateId: affiliate.id,
        codeId,
        studentUserId,
        redeemedAt: at,
        removedAt: null,
        removedBy: null,
        studentNoticeSeenAt: null,
      };
      links.push(link);
      activeGrants.set(link.id, { studentUserId, tutorUserId: affiliate.tutorUserId });
      return link;
    },
    async cancelSessionsAhead(tutorUserId, studentUserId, at) {
      for (const x of sessions)
        if (
          x.tutorUserId === tutorUserId &&
          x.studentUserId === studentUserId &&
          x.startsAt > at &&
          x.canceledAt === null
        )
          x.canceledAt = at;
    },
    async endLink(linkId, removedBy, at) {
      const link = links.find((l) => l.id === linkId);
      if (link && link.removedAt === null) {
        link.removedAt = at;
        link.removedBy = removedBy;
      }
    },
    async markNoticeSeen(linkId, at) {
      const link = links.find((l) => l.id === linkId);
      if (link) link.studentNoticeSeenAt = at;
    },
  };
}

export interface MemoryAffiliateDeps extends AffiliateDeps {
  store: MemoryAffiliateStore;
  /** Set (or clear with null) a tutor's tutor-affiliate subscription status. */
  setSubscription(tutorUserId: string, status: string | null): void;
  activeGrants: MemoryAffiliateStore["activeGrants"];
}

export function createMemoryAffiliateDeps(): MemoryAffiliateDeps {
  const store = createMemoryAffiliateStore();
  const subscriptions = new Map<string, TutorSubscription>();
  const { activeGrants } = store;

  const billing: AffiliateBilling = {
    async subscriptionFor(tutorUserId) {
      return subscriptions.get(tutorUserId) ?? null;
    },
  };
  const grants: AffiliateGrants = {
    async revoke(input) {
      activeGrants.delete(input.redemptionId);
    },
  };

  return {
    store,
    billing,
    grants,
    activeGrants,
    setSubscription(tutorUserId, status) {
      if (status === null) subscriptions.delete(tutorUserId);
      else
        subscriptions.set(tutorUserId, {
          status,
          currentPeriodEnd: "2026-12-08T12:00:00.000Z",
        });
    },
  };
}

export function createMemoryHomeworkStore(): HomeworkStore {
  const items: HomeworkItem[] = [];
  let seq = 0;
  return {
    async insert(input) {
      const item: HomeworkItem = {
        ...input,
        id: `hw-${++seq}`,
        status: "assigned",
        completedAt: null,
        cancelledAt: null,
        createdAt: input.createdAt,
      };
      items.push(item);
      return item;
    },
    async byId(id) {
      return items.find((i) => i.id === id) ?? null;
    },
    async listForStudent(studentUserId) {
      return items.filter((i) => i.studentUserId === studentUserId);
    },
    async cancel(id, at) {
      const item = items.find((i) => i.id === id && i.status === "assigned");
      if (item) {
        item.status = "cancelled";
        item.cancelledAt = at;
      }
    },
    async cancelOpenFromAssigner(studentUserId, assignedByUserId, at) {
      let count = 0;
      for (const item of items) {
        if (
          item.studentUserId === studentUserId &&
          item.assignedByUserId === assignedByUserId &&
          item.status === "assigned"
        ) {
          item.status = "cancelled";
          item.cancelledAt = at;
          count += 1;
        }
      }
      return count;
    },
  };
}
