/*
 * What waits on the founder, one item each, as Today lists it and settles it in place. Plain data, safe
 * to hand to the browser; read by ./needs.ts.
 */
import type { StartChoice } from "./start-choices";

export type NeedKind =
  | "broken"
  | "payment"
  | "renewal"
  | "private"
  | "message"
  | "move"
  | "session"
  | "call"
  | "task"
  | "pay"
  | "claim"
  | "pro"
  | "score"
  | "start"
  | "seat"
  | "class"
  | "date"
  | "workshop"
  | "answer"
  | "question"
  | "remix"
  | "tutor"
  | "apply"
  | "school"
  | "term"
  | "chat"
  | "paused"
  | "people";

/** The word on the item's pill. */
export const KIND_WORD: Record<NeedKind, string> = {
  broken: "Broken",
  payment: "Payment",
  renewal: "Payment",
  private: "No tutor",
  message: "Message",
  move: "Move",
  session: "Session",
  call: "Call",
  task: "Follow-up",
  pay: "Tutor pay",
  claim: "Scholarship",
  pro: "Guarantee",
  score: "Score report",
  start: "Guarantee",
  seat: "Seat",
  class: "New class",
  date: "SAT date",
  workshop: "Workshop",
  answer: "AI answer",
  question: "Question",
  remix: "Remix",
  tutor: "Tutor",
  apply: "Application",
  school: "School",
  term: "School time",
  chat: "Chat",
  paused: "Paused",
  people: "New",
};

/** The same, said of several ("4 more calls"). */
export const KIND_MANY: Record<NeedKind, string> = {
  broken: "that broke",
  payment: "payments",
  renewal: "payments to move",
  private: "families with no tutor",
  message: "messages",
  move: "sessions to move",
  session: "sessions to decide",
  call: "calls",
  task: "follow-ups",
  pay: "tutors to pay",
  claim: "scholarship claims",
  pro: "guarantee claims",
  score: "score reports",
  start: "starts to set",
  seat: "seats to place",
  class: "classes with no tutor",
  date: "SAT dates",
  workshop: "workshops",
  answer: "AI answers to check",
  question: "reported questions",
  remix: "reported remixes",
  tutor: "tutors",
  apply: "applications to teach",
  school: "schools",
  term: "schools to renew",
  chat: "chat messages",
  paused: "paused students",
  people: "sign-ups",
};

/** The order he would deal with them in: what is broken or costs money or a family's patience first. */
export const KIND_ORDER = Object.keys(KIND_WORD) as NeedKind[];

interface Base {
  /** "call:<uuid>": the row's key, and what a "done" is written against. */
  id: string;
  /** What the row is called: a person's name, or the thing. */
  title: string;
  /** One line under it. */
  detail: string;
  at: string;
  /** Late, or money is stuck: the pill turns warm. */
  late?: boolean;
}

export type Fact = [name: string, value: string];

export type Need = Base &
  (
    | {
        kind: "call" | "school";
        facts: Fact[];
        email: string;
        phone: string | null;
        /** The person's own page in Leads, or Schools. */
        page: string;
      }
    | {
        kind: "payment";
        lines: string[];
        email: string | null;
        stripe: string | null;
        person: string | null;
      }
    | {
        kind: "message";
        parentId: string;
        studentId: string;
        /** The child it is about: a parent may have two here, and two parents one name. */
        about: string;
        said: string;
        /** The tutor it was written to: a parent's message about a payment. The answer goes to the parent's
         *  chat with Karman support. */
        wroteTo?: string;
        page: string;
      }
    | {
        /** Paid for Private and has no tutor yet, settled on the student's own page; a tutor's
         *  sessions whose pay waits for his yes, settled in Money; a student paused from chat
         *  with no tutor to review it, settled in Moderation; or a class on sale that nobody
         *  teaches yet, settled in Classes. */
        kind: "private" | "pay" | "paused" | "class";
        facts: Fact[];
        email: string | null;
        page: string;
      }
    | {
        /** A school whose time ends or ended. */
        kind: "term";
        facts: Fact[];
        email: string | null;
        page: string;
      }
    | {
        /** A follow-up he wrote on someone's card in Leads, due today or late. */
        kind: "task";
        facts: Fact[];
        email: string | null;
        page: string;
        contactKey: string;
        taskId: string;
      }
    | {
        /** A payment to move in Stripe after a guarantee claim gave free Pro (needs-renewals.ts). */
        kind: "renewal";
        said: string;
        facts: Fact[];
        stripe: string | null;
        person: string;
      }
    | {
        /** A tutor asked to move a session (bookings/move-asks.ts). */
        kind: "move";
        askId: string;
        facts: Fact[];
        to: string;
      }
    | {
        /** A session whose tutor never came, or one Zoom's record leaves unclear (attendance/decide.ts). */
        kind: "session";
        bookingId: string;
        facts: Fact[];
        /** Its first name, for the buttons. */
        student: string;
        /** A class uses no hours, so there is nothing to decide. */
        isClass: boolean;
        /** The tutor never came: giving the hour back comes first. */
        noTutor: boolean;
      }
    | {
        kind: "claim";
        claimId: string;
        facts: Fact[];
        report: string;
        /** Which report this is (its file's sha-256): an approval names the one he looked at. */
        sha: string;
        page: string;
        /** The automatic check did not pass: approving needs what he checked by hand. */
        needsNote: boolean;
        /** Approved already: what is left is sending the money, on the claim's own page. */
        decided: boolean;
      }
    | {
        /** A guarantee claim: Pro's is decided here, a Cohort's or Private's (`program`) on its page. */
        kind: "pro";
        claimId: string;
        facts: Fact[];
        page: string;
        program?: true;
      }
    | {
        kind: "score";
        reportId: string;
        facts: Fact[];
        link: string | null;
        total: number | null;
      }
    | {
        kind: "start";
        who: { clerkId: string } | { seatId: string };
        choices: StartChoice[];
        person: string | null;
      }
    | {
        kind: "seat";
        userId: string | null;
        classes: Array<{ id: string; name: string; left: number }>;
      }
    | {
        /** The student's SAT date moved past the one their Pro follows (student/keep-pro-open.ts). */
        kind: "date";
        /** users.id, and the date they have now (YYYY-MM-DD). */
        userId: string;
        date: string;
      }
    | {
        kind: "workshop";
        which: { id: string } | { key: string };
        topic: string;
        startsAt: string;
        hostId: string | null;
        joinUrl: string | null;
        hosts: Array<{ id: string; name: string }>;
        signedUp: number;
      }
    | {
        kind: "answer";
        reportId: string;
        asked: string;
        reply: string;
        questionId: string;
        /** When it was about a remix; questionId is then the one the remix was made from. */
        remixId: string | null;
      }
    | { kind: "question"; reportId: string; questionId: string }
    | { kind: "remix"; remixId: string; note: string; stem: string | null; page: string }
    | {
        kind: "tutor";
        facts: Fact[];
        email: string | null;
        person: string;
      }
    | { kind: "apply"; facts: Fact[]; email: string; page: string }
    | { kind: "chat"; from: "chat" | "dm"; messageId: string; said: string; why: string | null }
    | {
        kind: "broken";
        said: string;
        page: string;
        pageWord?: string;
        /** An email that never went: it can be sent again. */
        emailId?: string;
      }
    | {
        kind: "people";
        people: Array<{ id: string; name: string; role: string; at: string }>;
        /** How many there are, when more than the list holds. */
        all: number;
      }
  );

/** Things that wait and are on no row: the store they come from hands over only so many. */
export interface Beyond {
  kind: NeedKind;
  /** "Score reports". */
  what: string;
  n: number;
}

export interface Needs {
  list: Need[];
  /** Lists that could not be read, in plain words: said on the page, never shown as nothing. */
  unread: string[];
  /** Counted, so the ring holds them too. */
  beyond?: Beyond[];
}

/** Without what he marked done (unless it happened again since), the most pressing kind first; within a
 *  kind the late ones, then the one that has waited longest. */
export function inOrder(list: readonly Need[], settled: ReadonlyMap<string, string>): Need[] {
  return list
    .filter((n) => {
      const done = settled.get(n.id);
      return !done || Date.parse(n.at) > Date.parse(done);
    })
    .sort(
      (a, b) =>
        KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
        Number(!!b.late) - Number(!!a.late) ||
        a.at.localeCompare(b.at)
    );
}
