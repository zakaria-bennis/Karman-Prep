// What the tutor last did to a status on this page. The student's page is read once, so leaving Statuses and coming
// back would show the words as they were then; and a save may still be on its way. Kept while the page is open.
import { startOf, type SessionTime } from "@/lib/tutor-portal/code-status";
import { asOpened, byClock } from "@/lib/tutor-portal/status-due";
import { addHours, hoursOf, withHours, withoutHours } from "@/lib/tutor-portal/status";
import type {
  DraftMark,
  NextSession,
  OwnDraft,
  OwnSent,
  StudentView,
} from "@/lib/tutor-portal/types";
import { NO_TIME, timeOf } from "./CodeStatusParts";
import { zoneHere } from "./useFits";

type Held = NonNullable<StudentView["code"]>["held"][number];

interface Kept {
  text: string | null;
  homework: readonly string[] | null;
  /** The next session they were written for. */
  next?: NextSession | null;
  /** About no session: names this letter to the server until it has gone. */
  letter?: string;
  /** Its last save went through. */
  saved: boolean;
  /** Every save of another page this one has seen: only one not among them is newer. */
  seen: DraftMark[];
  /** Sent from this page, before the student's page is read again. */
  went?: OwnSent;
  /** Typed here, when another page had sent or copied other words. */
  unsent?: string;
  /** Homework was set from here as it went. */
  set?: boolean;
  /** When the session was, as put right here. */
  at?: SessionTime;
  /** When it was opened again as never sent. */
  reopened?: number;
}

/** Something said under the words. `of`: the words it was said of, and it stays while they do. */
export type Told = { tone: "done" | "problem"; text: string; of?: string };

/** When a session was, from the fields that say so; null while they don't. */
export function lasted(at: SessionTime) {
  const start = startOf(at);
  if (!start) return null;
  return { start, end: new Date(Date.parse(start) + at.minutes * 60_000).toISOString() };
}

/** The same, when it isn't what the Schedule says: kept with the words. */
export function putRight(at: SessionTime, held: Pick<Held, "start" | "minutes"> | undefined) {
  const now = held && JSON.stringify(at) !== JSON.stringify(timeOf(held)) ? lasted(at) : null;
  return now && { start: now.start, minutes: at.minutes };
}

/** A session's hours, as the letter tells them. */
export function hoursAt(at: SessionTime, zone: string): string | null {
  const session = lasted(at);
  return session && hoursOf({ ...session, zone });
}

/** The tutor's words once its day or time is put in otherwise. A letter about no session gets its hours with them, and
 *  has none again once both are taken out. */
export function retimed(
  words: string,
  [was, now]: readonly [SessionTime, SessionTime],
  zone: string,
  held: boolean
): string {
  const hours = hoursAt(now, zone);
  if (!held && hours && !lasted(was)) return addHours(words, hours);
  if (!held && !now.day && !now.time) return withoutHours(words);
  return withHours(words, hours);
}

/** What is kept of a status, to tell whether it has changed. */
export const asKept = (d: Partial<Pick<OwnDraft, "text" | "homework" | "at">> | null): string =>
  JSON.stringify([
    d?.text ?? null,
    d?.homework ?? null,
    d?.at?.start ?? null,
    d?.at?.minutes ?? null,
  ]);

/** Words written before, beside the next session there is now, and what to tell the tutor when it is another one. */
export function upToDate(
  words: string,
  was: NextSession | null | undefined,
  next: NextSession | null,
  /** The clock the status goes by, and when its session was. */
  zone: string,
  at: SessionTime
): { text: string; told: Told | null } {
  const here = zoneHere();
  // kept from before statuses were told in the family's time
  const session = lasted(at);
  const mine = byClock(words, { session, next: was === undefined ? next : was }, here, zone);
  const { text, changed } = asOpened(mine, was, next, { zone, tutorZone: here });
  return {
    text,
    told: changed ? { tone: "problem", text: `${changed} Check your words.`, of: text } : null,
  };
}

const memory = new Map<string, Kept>();
let me = "";
let saves = 0;

/** The mark of this page's next save. */
export const nextMark = (): DraftMark => ({ by: (me ||= crypto.randomUUID()), n: ++saves });

const same = (a: DraftMark, b: DraftMark) => a.by === b.by && a.n === b.n;

export function remember(key: string, change: Partial<Kept>) {
  const was = memory.get(key) ?? { text: null, homework: null, saved: true, seen: [] };
  memory.set(key, { ...was, ...change });
}
export const remembered = (key: string) => memory.get(key);

/** When the session was, as it was left: here, else with the words, else on the Schedule. */
export const timeLeft = (key: string, held: Held | undefined): SessionTime =>
  memory.get(key)?.at ?? (held ? timeOf(held.draft?.at ?? held) : NO_TIME);

/** The parents' address as typed on this page, by student. It is saved only as a status is sent, so it is kept here
 *  until then, and only over the saved one it was typed over. In the tab, so a reload does not lose it. */
const ADDRESS = "karman-tutor-parents-email:";
export function rememberEmail(clerkId: string, typed: string, over: string) {
  try {
    window.sessionStorage.setItem(ADDRESS + clerkId, JSON.stringify({ typed, over }));
  } catch {
    // storage is off: it is kept as long as the status is open
  }
}
export function emailFor(clerkId: string, saved: string): string {
  try {
    const kept = JSON.parse(window.sessionStorage.getItem(ADDRESS + clerkId) ?? "null");
    return kept?.over === saved ? String(kept.typed) : saved;
  } catch {
    return saved;
  }
}

/** The session as it stands: as it was read, unless this page knows better. */
export function asLeft(h: Held): Held {
  const m = memory.get(h.id);
  if (!m) return h;
  const went =
    h.went && !(m.reopened && Date.parse(h.went.at) <= m.reopened) ? h.went : (m.went ?? null);
  if (went) return { ...h, went };
  const read = h.draft;
  const newer = m.saved && read && read.by !== me && !m.seen.some((x) => same(x, read));
  if (newer) {
    // the time put in goes with the words
    remember(h.id, { at: undefined });
    return { ...h, went };
  }
  const at =
    (m.at && putRight(m.at, h)) ?? (read?.text && read.at === undefined ? undefined : null);
  const draft: OwnDraft | null =
    m.text === null && m.homework === null && !at
      ? null
      : {
          text: m.text,
          homework: m.homework,
          next: m.next,
          at,
          ...(m.seen.at(-1) ?? { by: me, n: 0 }),
        };
  return { ...h, draft, went };
}
