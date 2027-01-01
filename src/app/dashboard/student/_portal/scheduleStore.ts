// Schedule's sessions and hours, kept in one place so the page's parts read the same thing. On the
// design page it is a stand-in held in memory. For a real student (`schedule.load`) every booking,
// move and cancel also goes to the booking endpoints (/api/bookings/*, through Cal.com), and is put
// back if the server refuses it, with the server's own sentence said to the student. A parent books, moves
// and cancels for their child with the same store (`schedule.load(real, child)`).
import { useEffect, useSyncExternalStore } from "react";
import type { RealSchedule } from "@/lib/portal/schedule";
import {
  TUTOR,
  setCalendarTimes,
  RULES,
  changeOf,
  newId,
  standIn,
  HOUR,
  type Account,
  SESSION_MINUTES,
  type Pack,
  type Session,
} from "./scheduleData";
import { ownKey } from "./browserKeys";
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
  /** How many changes got no answer: each time, the page asks the server what it holds. */
  unsure: number;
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
  unsure: 0,
};
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};
/** What was booked, moved or bought here since the server's copy (`real`) was read. Leaving the tab and coming
 *  back starts from this, so a session just booked is still there; a newer read of the server starts anew. */
const changed = new WeakMap<RealSchedule, Account>();
/** The server's copy the page is on now; null on the design page. */
let on: RealSchedule | null = null;
/** Puts an account in place for `real`, on the page only while that is still the one open (a parent may have
 *  gone on to another child while a booking was on its way). */
const put = (real: RealSchedule | null, account: Account, fresh: string[] = []) => {
  if (real) changed.set(real, account);
  if (real === on) set({ ...state, account, fresh });
};
const edit = (with_: (a: Account) => Account, fresh: string[] = [], real = on) => {
  const now = real === on ? state.account : real && (changed.get(real) ?? real.account);
  if (now) put(real, with_(now), fresh);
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
      const kept = window.localStorage.getItem(ownKey(SYNC_KEY));
      if (kept === "apple" || kept === "google" || kept === "later") sync = kept;
    } catch {
      // private windows keep nothing: the banner is simply offered again
    }
    on = null;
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
    // the same page opened or read again: its open times stay up while they are asked for again
    const again =
      on !== null &&
      state.child === child &&
      !!live &&
      state.live?.eventTypeId === live.eventTypeId &&
      state.times === "ready";
    // the server never knows who pressed Join: what this page knows is kept
    const inIt = new Set(
      state.child === child ? state.account?.sessions.flatMap((s) => (s.joined ? s.id : [])) : []
    );
    const account = changed.get(real) ?? real.account;
    on = real;
    set({
      ...state,
      account: {
        ...account,
        sessions: account.sessions.map((s) => (inIt.has(s.id) ? { ...s, joined: true } : s)),
      },
      sync: keptSync(),
      full: false,
      fresh: [],
      live,
      real: true,
      tutorName: t?.name ?? null,
      satDay: real.satDay,
      child,
      times: live ? (again ? "ready" : "loading") : "none",
    });
    // with no booking calendar yet, nothing can be booked
    if (!again || !live) setCalendarTimes(new Set());
    if (live) void openTimes(live.eventTypeId);
  },
  /** Asks for the tutor's open times again, after they could not be had. */
  askTimes: () => {
    if (!state.live) return;
    set({ ...state, times: "loading" });
    void openTimes(state.live.eventTypeId);
  },
  sync: (choice: Sync) => {
    try {
      window.localStorage.setItem(ownKey(SYNC_KEY), choice);
    } catch {
      // nothing kept; the choice holds for this visit
    }
    set({ ...state, sync: choice });
  },
  /** Books a session. Resolves true once it is booked (at once on the design page). */
  book: async (wanted: { start: number; note?: string }) => {
    const before = state.account;
    if (!before || cannot()) return false;
    const made: Session = {
      id: newId(),
      minutes: SESSION_MINUTES,
      ...wanted,
      focus: [],
      state: "booked",
    };
    edit((a) => ({ ...a, sessions: [...a.sessions, made] }), [made.id]);
    if (!state.live) return true;
    const real = on;
    const row = await send(
      "/api/bookings/create",
      {
        eventTypeId: state.live.eventTypeId,
        tutorClerkId: state.live.tutorClerkId,
        start: new Date(wanted.start).toISOString(),
        timeZone: zone(),
        note: wanted.note,
        ...(state.child ? { studentId: state.child } : {}),
      },
      before
    );
    // the booking's own id, so it can be moved or canceled
    const id = (row as { booking?: { id?: string } } | null)?.booking?.id;
    if (id)
      edit(
        (a) => ({
          ...a,
          sessions: a.sessions.map((s) => (s.id === made.id ? { ...s, id } : s)),
        }),
        [],
        real
      );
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
    const sent = state.live
      ? send("/api/bookings/cancel", { bookingId: id, timeZone: zone() }, before)
      : null;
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
    const kept = window.localStorage.getItem(ownKey(SYNC_KEY));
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

/** A change whose answer was lost: whoever shows the sessions reads the page again, once, also when it was
 *  opened only after the answer was lost. */
export function useReadAgain(read: () => void): void {
  const { unsure } = useSchedule();
  useEffect(() => {
    if (!state.unsure) return;
    set({ ...state, unsure: 0 });
    // once the menu has written the address: a tab just opened still stands at the one before (useFreshPage)
    setTimeout(read);
  }, [unsure, read]);
}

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
  const real = on;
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
    put(real, before);
    if (e instanceof Refused && e.plain) tell(e.message);
    else {
      // no answer came back: it may have been booked all the same, so the page is read again
      tell(
        "We couldn't confirm that change. Check the sessions here before you try again, or message your tutor."
      );
      if (real === on) set({ ...state, unsure: state.unsure + 1 });
    }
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

/** The tutor's open times for the next four weeks, from their booking calendar. */
let asked = 0;
async function openTimes(eventTypeId: number) {
  const mine = ++asked;
  const from = new Date();
  const to = new Date(from.getTime() + (RULES.aheadDays + 1) * 86_400_000);
  const q = new URLSearchParams({
    eventTypeId: String(eventTypeId),
    dateFrom: from.toISOString(),
    dateTo: to.toISOString(),
    timeZone: zone(),
    ...(state.child ? { student: state.child } : {}),
  });
  let open: Set<number> | null = null;
  try {
    const res = await fetch(`/api/availability?${q}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { slots?: { start: string }[] };
    open = new Set((json.slots ?? []).map((s) => Date.parse(s.start)));
  } catch (e) {
    console.error("[schedule] availability failed", e);
  }
  // another student's page was opened meanwhile: these times are not theirs
  if (mine !== asked) return;
  setCalendarTimes(open ?? new Set());
  set({ ...state, times: open ? "ready" : "failed" });
}

/** Whether the student has a tutor the page can name. */
export const hasTutor = () => state.tutorName !== null;
/** The tutor has bound a booking calendar, so open times can be asked for. */
export const isLive = () => state.live !== null;
/** A real student whose tutor has no booking calendar yet: said before a cancel is asked, not after the yes. */
export const noCalendar = () => state.real && state.live === null;
/** The tutor's first name, as the page says it mid-sentence ("your tutor" with no tutor yet). */
export const tutorFirst = () =>
  !state.tutorName || state.tutorName === NO_NAME ? NO_NAME : state.tutorName.split(" ")[0];
/** What a tutor with no name on file is called (calendar/load.ts). */
const NO_NAME = "your tutor";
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
  // one that has just ended is still "booked" until its outcome is written down: it is behind all the same
  const gone = account.sessions.flatMap((s) =>
    s.state === "canceled" || live.includes(s)
      ? []
      : [s.state === "booked" ? { ...s, state: "done" as const } : s]
  );
  return {
    upcoming: [...live].sort((a, b) => a.start - b.start),
    past: [...gone].sort((a, b) => b.start - a.start),
  };
};
export const isLate = (session: Session, now: number) =>
  session.start - now < RULES.noticeHours * HOUR;
