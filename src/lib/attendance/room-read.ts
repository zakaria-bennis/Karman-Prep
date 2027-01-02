import "server-only";
/* Zoom's record of classes and workshops, and where each stands, for the screens and ./rooms.ts. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { allPages } from "@/lib/tutor-portal/paged";
import { cameOf, type RoomVisit } from "./room-rules";
import type { Came } from "./rules";

/** Few enough for one address. */
const AT_ONCE = 100;
/** The tables are not made yet on this database: nothing is decided, and classes read as before. */
const missingTable = (e: unknown) =>
  ["42P01", "PGRST205"].includes((e as { code?: string } | null)?.code ?? "");

const inParts = (ids: readonly string[]) =>
  Array.from({ length: Math.ceil(ids.length / AT_ONCE) }, (_, i) =>
    ids.slice(i * AT_ONCE, (i + 1) * AT_ONCE)
  );

/** Everything Zoom said of these rooms, by the class's or the workshop's id. `strict`: a failed read throws. */
export async function visitsIn(
  d: SupabaseClient,
  of: { classes?: readonly string[]; workshops?: readonly string[] },
  strict: boolean
): Promise<Map<string, RoomVisit[]>> {
  type Row = RoomVisit & { id: number; session_id: string | null; event_id: string | null };
  const read = (column: "session_id" | "event_id", ids: readonly string[]) =>
    inParts(ids).map((some) =>
      allPages<Row>(
        (a, b) =>
          d
            .from("room_visits")
            .select("id, session_id, event_id, who, user_id, what, at")
            .in(column, some)
            .order("id")
            .range(a, b)
            .returns<Row[]>(),
        { strict: true }
      ).catch((e: unknown) => {
        if (strict && !missingTable(e)) throw e;
        console.error("[attendance] room_visits could not be read:", e);
        return [];
      })
    );
  const rows = (
    await Promise.all([
      ...read("session_id", of.classes ?? []),
      ...read("event_id", of.workshops ?? []),
    ])
  ).flat();
  const out = new Map<string, RoomVisit[]>();
  for (const r of rows) {
    const id = (r.session_id ?? r.event_id)!;
    const list = out.get(id);
    if (list) list.push(r);
    else out.set(id, [r]);
  }
  return out;
}

/** Where a class or a workshop stands, for its tutor. */
export interface RoomState {
  /** An admin is looking at it: whether it was held, or who was in it. */
  checking: boolean;
  /** An admin said it wasn't held. */
  notHeld: boolean;
  /** When its tutor was in the room. */
  tutor: Came | null;
  /** When each student was, by users.id. */
  students: Record<string, Came>;
  /** Whose mark an admin is checking, by users.id. */
  asking: string[];
}

/** Where each of these stands; one nothing is known of is left out. Never throws. */
export async function roomStates(
  d: SupabaseClient,
  rooms: readonly {
    id: string;
    kind: "class" | "workshop";
    tutorId: string | null;
    start: string;
    end: string;
  }[]
): Promise<Map<string, RoomState>> {
  const out = new Map<string, RoomState>();
  if (!rooms.length) return out;
  const ids = (kind: string) => rooms.filter((r) => r.kind === kind).map((r) => r.id);
  type Row = {
    session_id: string | null;
    event_id: string | null;
    student_user_id: string | null;
    outcome: string;
    settled_at: string | null;
  };
  const outcomes = (column: "session_id" | "event_id", of: readonly string[]) =>
    inParts(of).map(async (some) => {
      const { data, error } = await d
        .from("room_outcomes")
        .select("session_id, event_id, student_user_id, outcome, settled_at")
        .in(column, some)
        .returns<Row[]>();
      if (error) console.error("[attendance] room_outcomes could not be read:", error.message);
      return data ?? [];
    });
  const [visits, ...said] = await Promise.all([
    visitsIn(d, { classes: ids("class"), workshops: ids("workshop") }, false),
    ...outcomes("session_id", ids("class")),
    ...outcomes("event_id", ids("workshop")),
  ]);
  const rows = said.flat();
  for (const r of rooms) {
    const mine = rows.filter((o) => (o.session_id ?? o.event_id) === r.id);
    const seen = visits.get(r.id) ?? [];
    if (!mine.length && !seen.length) continue;
    const whole = mine.find((o) => !o.student_user_id);
    const people = [...new Set(seen.flatMap((v) => v.user_id ?? []))].filter(
      (id) => id !== r.tutorId
    );
    out.set(r.id, {
      checking: !!whole && !whole.settled_at,
      notHeld: whole?.outcome === "not_held",
      tutor: r.tutorId ? cameOf(seen, r.tutorId, r) : null,
      students: Object.fromEntries(
        people.flatMap((id) => {
          const c = cameOf(seen, id, r);
          return c ? [[id, c]] : [];
        })
      ),
      asking: mine.flatMap((o) => (o.student_user_id && !o.settled_at ? [o.student_user_id] : [])),
    });
  }
  return out;
}
