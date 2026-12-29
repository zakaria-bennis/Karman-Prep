// What a tutor's calendar should say, and what has to change there. Pure, so it is unit-tested.
// Each session is an event of its own at its own moment, never a repeating one: a weekly session was already set
// by the tutor's clock (own-session-days.ts), so it stays right when the clocks change.
import { createHash } from "node:crypto";

export interface CalendarEvent {
  title: string;
  /** ISO, UTC. */
  start: string;
  end: string;
  /** The tutor's own time zone. */
  zone: string;
  link: string | null;
}

/** A session on the tutor's Schedule. */
export interface PlannedSession {
  id: string;
  studentId: string;
  start: string;
  minutes: number;
  link: string | null;
}

/** What was put there before. */
export interface KeptEvent {
  sessionId: string;
  eventId: string | null;
  hash: string | null;
  start: string;
}

export type Write = {
  sessionId: string;
  eventId: string | null;
  /** Tried before with no answer: it may be there already. */
  maybe: boolean;
  hash: string;
  event: CalendarEvent;
};

export interface Changes {
  write: Write[];
  remove: KeptEvent[];
  /** Long past: the event stays, we only stop keeping count of it. */
  forget: string[];
}

/** How far back a session is still looked at. */
export const LOOK_BACK_MS = 14 * 86_400_000;

const hashOf = (e: CalendarEvent) =>
  createHash("sha256").update(JSON.stringify(e)).digest("hex").slice(0, 16);

export const eventOf = (s: PlannedSession, first: string | null, zone: string): CalendarEvent => ({
  title: first ? `SAT with ${first}` : "SAT session",
  start: new Date(s.start).toISOString(),
  end: new Date(Date.parse(s.start) + s.minutes * 60_000).toISOString(),
  zone,
  link: s.link,
});

/** `sessions`: the tutor's, none canceled, from LOOK_BACK_MS ago on. `students`: first names of those on their
 *  code. Only what is still ahead is written; one already held stays as it is. */
export function changesFor(
  sessions: readonly PlannedSession[],
  students: ReadonlyMap<string, string | null>,
  kept: readonly KeptEvent[],
  zone: string,
  nowMs: number
): Changes {
  const before = new Map(kept.map((k) => [k.sessionId, k]));
  const stays = new Set<string>();
  const write: Write[] = [];
  for (const s of [...sessions].sort((a, b) => Date.parse(a.start) - Date.parse(b.start))) {
    if (Date.parse(s.start) <= nowMs) {
      stays.add(s.id);
      continue;
    }
    if (!students.has(s.studentId)) continue;
    stays.add(s.id);
    const was = before.get(s.id);
    const event = eventOf(s, students.get(s.studentId) ?? null, zone);
    const hash = hashOf(event);
    if (was?.hash !== hash)
      write.push({
        sessionId: s.id,
        eventId: was?.eventId ?? null,
        maybe: !!was && !was.eventId,
        hash,
        event,
      });
  }
  const old = nowMs - LOOK_BACK_MS;
  const left = kept.filter((k) => !stays.has(k.sessionId));
  return {
    write,
    remove: left.filter((k) => Date.parse(k.start) >= old),
    forget: left.filter((k) => Date.parse(k.start) < old).map((k) => k.sessionId),
  };
}
