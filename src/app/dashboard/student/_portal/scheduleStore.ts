// Schedule's sessions and hours, kept in one place so the page's parts read the same thing. On the
// design page it is a stand-in held in memory. For a real student (`schedule.load`) every booking,
// move and cancel also goes to the booking endpoints (/api/bookings/*, through Cal.com), and is put
// back if the server refuses it, with the server's own sentence said to the student. A parent books, moves
// and cancels for their child with the same store (`schedule.load(real, child)`).
import { useSyncExternalStore } from "react";
import type { RealSchedule } from "@/lib/portal/schedule";
import {
  TUTOR,
  setCalendarTimes,
  RULES,
  changeOf,
  lengthsFor,
  newId,
  standIn,
  HOUR,
  type Account,
  type Length,
  type Pack,
  type Session,
} from "./scheduleData";
import { say } from "./say";

export type Sync = "ask" | "apple" | "google" | "later";
type State = {
  /** None until the page starts (schedule.start or load): the design page's made-up account is
   *  built when it renders, from that moment's day, never once when this module loads. */
  account: Account | null;
  /** Whether the family has been offered their own calendar, and what they chose. */
  sync: Sync;
  /** The tutor has nothing open (to see that state). */
  full: boolean;
  /** The session just booked or moved, so its row can be shown arriving. */
  fresh: string[];
  /** A real student: their tutor's booking calendar. Null on the design page. */
  live: { eventTypeId: number; tutorClerkId: string } | null;
  /** A real student (not the design page), with or without a booking calendar. */
  real: boolean;
  /** The tutor's name; null for a real student with no tutor yet. */
  tutorName: string | null;
  satDay: number | null;
  /** The student a parent is booking for (their id); null when the student is here themselves. */
  child: string | null;
  /** The tutor's open times: being asked for, here, or not to be had just now. "none" where nothing is
   *  asked (the design page, or a tutor with no booking calendar). */
  times: "none" | "loading" | "ready" | "failed";
};

const SYNC_KEY = "kp-schedule-sync";
let state: State = {
  account: null,
  sync: "ask",
  full: false,
  fresh: [],
  live: null,
  real: false,
  tutorName: TUTOR,
  satDay: null,
  child: null,
  times: "none",
};
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};
const edit = (with_: (a: Account) => Account, fresh: string[] = []) => {
  if (state.account) set({ ...state, account: with_(state.account), fresh });
};

export const schedule = {
  /** Starts the page for a package. `soon` puts the next session that many minutes away; `satDay` is the SAT on
   *  the calendar (the Private tutoring page gives a real one; without it, the design page's), `fresh` starts
   *  with nothing booked. */
  start: (
    pack: Pack,
    now: number,
    opts: { soon?: number; empty?: boolean; fresh?: boolean; full?: boolean; satDay?: number }
  ) => {
    let sync: Sync = "ask";
    try {
      const kept = window.localStorage.getItem(SYNC_KEY);
      if (kept === "apple" || kept === "google" || kept === "later") sync = kept;
    } catch {
      // private windows keep nothing: the banner is simply offered again
    }
    set({
      ...state,
      account: standIn(pack, now, opts),
      sync,
      full: !!opts.full,
      fresh: [],
      live: null,
      real: false,
      tutorName: TUTOR,
      satDay: opts.satDay ?? null,
      child: null,
      times: "none",
    });
  },
  /** Starts the page for a real student, and asks their tutor's calendar for open times. `child`: a
   *  parent is here, booking for this student. */
  load: (real: RealSchedule, child: string | null = null) => {
    const t = real.tutor;
    const live =
      t && t.eventTypeId !== null ? { eventTypeId: t.eventTypeId, tutorClerkId: t.clerkId } : null;
    set({
      ...state,
      account: real.account,
      sync: keptSync(),
      full: false,
      fresh: [],
      live,
      real: true,
      tutorName: t?.name ?? null,
      satDay: real.satDay,
      child,
      times: live ? "loading" : "none",
    });
    // with no booking calendar yet, nothing can be booked
    setCalendarTimes(new Map());
    if (live) void openTimes(live.eventTypeId, lengthsFor(real.account.pack));
  },
  sync: (choice: Sync) => {
    try {
      window.localStorage.setItem(SYNC_KEY, choice);
    } catch {
      // nothing kept; the choice holds for this visit
    }
    set({ ...state, sync: choice });
  },
  /** Books a session. Resolves true once it is booked (at once on the design page). */
  book: async (wanted: { start: number; minutes: Length; focus: string[]; note?: string }) => {
    const before = state.account;
    if (!before || cannot()) return false;
    const made: Session = { id: newId(), ...wanted, state: "booked" };
    edit((a) => ({ ...a, sessions: [...a.sessions, made] }), [made.id]);
    if (!state.live) return true;
    const row = await send(
      "/api/bookings/create",
      {
        eventTypeId: state.live.eventTypeId,
        tutorClerkId: state.live.tutorClerkId,
        start: new Date(wanted.start).toISOString(),
        timeZone: zone(),
        minutes: wanted.minutes,
        focus: wanted.focus,
        note: wanted.note,
        ...(state.child ? { studentId: state.child } : {}),
      },
      before
    );
    // the booking's own id, so it can be moved or canceled
    const id = (row as { booking?: { id?: string } } | null)?.booking?.id;
    if (id)
      edit((a) => ({
        ...a,
        sessions: a.sessions.map((s) => (s.id === made.id ? { ...s, id } : s)),
      }));
    return row !== null;
  },
  /** Moves a session, keeping its length. Inside 24 hours it spends the free pass; either way it is
   *  one of the month's three moves, and the session's one move. */
  move: async (id: string, start: number, now: number) => {
    const before = state.account;
    if (!before || cannot()) return false;
    const sent = state.live
      ? send(
          "/api/bookings/reschedule",
          { bookingId: id, newStart: new Date(start).toISOString(), timeZone: zone() },
          before
        )
      : null;
    edit(
      (a) => {
        const session = a.sessions.find((s) => s.id === id);
        if (!session) return a;
        const change = changeOf(a, session, now);
        if (!change.move) return a;
        return {
          ...a,
          latePass: change.late ? false : a.latePass,
          moves: [...a.moves, now],
          sessions: a.sessions.map((s) => (s.id === id ? { ...s, start, moved: true } : s)),
        };
      },
      [id]
    );
    return sent ? (await sent) !== null : true;
  },
  /** Cancels a session: its hours go back. Inside 24 hours it spends the free pass. */
  cancel: async (id: string, now: number) => {
    const before = state.account;
    if (!before || cannot()) return false;
    const sent = state.live ? send("/api/bookings/cancel", { bookingId: id }, before) : null;
    edit((a) => {
      const session = a.sessions.find((s) => s.id === id);
      if (!session) return a;
      const change = changeOf(a, session, now);
      if (!change.cancel) return a;
      return {
        ...a,
        latePass: change.late ? false : a.latePass,
        sessions: a.sessions.map((s) => (s.id === id ? { ...s, state: "canceled" } : s)),
      };
    });
    return sent ? (await sent) !== null : true;
  },
  join: (id: string) =>
    edit((a) => ({
      ...a,
      sessions: a.sessions.map((s) => (s.id === id ? { ...s, joined: true } : s)),
    })),
  /** A session not joined in its first ten minutes is closed and its hours are used. */
  miss: (id: string) =>
    edit((a) => ({
      ...a,
      sessions: a.sessions.map((s) =>
        s.id === id && s.state === "booked" ? { ...s, state: "missed" } : s
      ),
    })),
  buy: (count: number) => edit((a) => ({ ...a, bought: a.bought + count })),
  seen: () => state.fresh.length > 0 && set({ ...state, fresh: [] }),
};

function keptSync(): Sync {
  try {
    const kept = window.localStorage.getItem(SYNC_KEY);
    if (kept === "apple" || kept === "google" || kept === "later") return kept;
  } catch {
    // private windows keep nothing
  }
  return "ask";
}

const zone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Chicago";
  } catch {
    return "America/Chicago";
  }
};

let toldBlocked = false;
/** The booking screen has no times to offer because the tutor has no booking calendar yet: Karman is
 *  told, once a visit (the server sends one email a day per tutor). The student sees no difference. */
export function sayBlocked(): void {
  if (toldBlocked || !state.real || state.live || state.tutorName === null) return;
  toldBlocked = true;
  fetch("/api/bookings/setup-needed", {
    method: "POST",
    ...(state.child ? { body: JSON.stringify({ studentId: state.child }) } : {}),
  })
    .then((res) => {
      if (!res.ok) toldBlocked = false;
    })
    .catch(() => {
      toldBlocked = false;
    });
}

/** A real student whose tutor has no booking calendar yet: nothing is booked, moved or canceled
 *  from here, and the page says so instead of pretending. */
function cannot(): boolean {
  if (!noCalendar()) return false;
  tell("Your tutor's calendar is not set up yet. Message your tutor to book or change a session.");
  return true;
}

/** Says a sentence. The tutor is the student's: to a parent it is "the tutor". */
const tell = (text: string) =>
  say(
    state.child
      ? text.replace(/\b(y)our tutor/gi, (_, y: string) => `${y === "Y" ? "The" : "the"} tutor`)
      : text
  );

/** Sends a change to the booking endpoints. If it is refused, the page goes back to how it was and
 *  says the server's own sentence (every refusal is one short plain sentence). */
async function send(path: string, body: unknown, before: Account): Promise<unknown> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const said = (json as { error?: unknown } | null)?.error;
      throw new Refused(typeof said === "string" && said ? said : `HTTP ${res.status}`, !!said);
    }
    return json ?? {};
  } catch (e) {
    console.error(`[schedule] ${path} failed`, e);
    set({ ...state, account: before, fresh: [] });
    tell(
      e instanceof Refused && e.plain
        ? e.message
        : "That change did not go through. Nothing was booked or changed. Please try again, or message your tutor."
    );
    return null;
  }
}
class Refused extends Error {
  constructor(
    message: string,
    readonly plain: boolean
  ) {
    super(message);
  }
}

/** The tutor's open times for the next four weeks, from their booking calendar: for each length the
 *  package books, the starts with room for the whole session. */
let asked = 0;
async function openTimes(eventTypeId: number, lengths: readonly Length[]) {
  const mine = ++asked;
  const from = new Date();
  const to = new Date(from.getTime() + (RULES.aheadDays + 1) * 86_400_000);
  const open = new Map<number, Set<number>>();
  await Promise.all(
    lengths.map(async (minutes) => {
      const q = new URLSearchParams({
        eventTypeId: String(eventTypeId),
        dateFrom: from.toISOString(),
        dateTo: to.toISOString(),
        timeZone: zone(),
        ...(minutes === 60 ? {} : { duration: String(minutes) }),
        ...(state.child ? { student: state.child } : {}),
      });
      try {
        const res = await fetch(`/api/availability?${q}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { slots?: { start: string }[] };
        open.set(minutes, new Set((json.slots ?? []).map((s) => Date.parse(s.start))));
      } catch (e) {
        // a length the calendar does not take is only not offered
        console.error("[schedule] availability failed", e);
      }
    })
  );
  // another student's page was opened meanwhile: these times are not theirs
  if (mine !== asked) return;
  setCalendarTimes(open);
  set({ ...state, times: open.size > 0 ? "ready" : "failed" });
}

/** Whether the student has a tutor the page can name. */
export const hasTutor = () => state.tutorName !== null;
/** The tutor has bound a booking calendar, so open times can be asked for. */
export const isLive = () => state.live !== null;
/** A real student whose tutor has no booking calendar yet: said before a cancel is asked, not after the yes. */
export const noCalendar = () => state.real && state.live === null;
/** The tutor's first name, as the page says it mid-sentence ("your tutor" with no tutor yet). */
export const tutorFirst = () => state.tutorName?.split(" ")[0] ?? "your tutor";
/** The SAT on the calendar: the student's own date (none if they have not entered one), or the
 *  design page's. */
export const satDayOf = (fallback: number): number | null =>
  state.real ? state.satDay : (state.satDay ?? fallback);
/** A real student, not the design page. */
export const isReal = () => state.real;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const read = () => state;
export const useSchedule = () => useSyncExternalStore(subscribe, read, read);

/** Booked sessions still to come, soonest first; and the ones behind, newest first. */
export const split = (account: Account, now: number) => {
  const live = account.sessions.filter(
    (s) => s.state === "booked" && now < s.start + s.minutes * 60_000
  );
  const gone = account.sessions.filter((s) => s.state === "done" || s.state === "missed");
  return {
    upcoming: [...live].sort((a, b) => a.start - b.start),
    past: [...gone].sort((a, b) => b.start - a.start),
  };
};
export const isLate = (session: Session, now: number) =>
  session.start - now < RULES.noticeHours * HOUR;
