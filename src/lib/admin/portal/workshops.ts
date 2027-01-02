import "server-only";
/*
 * The workshops the founder runs (live_events): the weekly Sundays the daily job keeps on the calendar
 * (src/lib/workshops/weekly.ts), any extra ones he added, and the ones that are over. A coming Sunday the
 * job has not written yet is listed too, by its key, so he never waits a day to change one.
 */
import { NOT_ERASED } from "@/lib/account/erased";
import { readAllCounted, readAllOf, readByIds } from "@/lib/db/read-all";
import { weeklyWorkshops } from "@/lib/workshops/weekly";
import { tellApart } from "./apart";
import { adb, DAY, fullName, namesApart, rows } from "./db";
import { schoolStaff } from "./school-staff";
import type { WorkshopFacts } from "./workshop-rules";

export interface AdminWorkshop extends WorkshopFacts {
  /** The row's id, or null for a Sunday the daily job has not written yet. */
  id: string | null;
  /** The Sunday's own key; null for one the founder added. */
  key: string | null;
  title: string;
  hostName: string | null;
  people: Array<{ id: string; name: string; at: string }>;
}

export interface WorkshopsData {
  ahead: AdminWorkshop[];
  past: AdminWorkshop[];
  hosts: Array<{ id: string; name: string }>;
}

type EventRow = {
  id: string;
  title: string;
  host_user_id: string | null;
  starts_at: string;
  ends_at: string;
  join_url: string | null;
  recording_url: string | null;
  cancelled_at: string | null;
  series_key: string | null;
};
type Name = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
};
const COLUMNS =
  "id, title, host_user_id, starts_at, ends_at, join_url, recording_url, cancelled_at, series_key";

/** Who can teach one: admins, and tutors who teach for Karman (a school's own staff are tutors too). */
export async function hostsList(): Promise<Array<{ id: string; name: string }>> {
  const db = adb();
  const [people, school] = await Promise.all([
    rows<Name & { role: string }>(
      db
        .from("users")
        .select("id, first_name, last_name, email, role")
        .in("role", ["admin", "tutor"])
        .not(...NOT_ERASED)
        .order("first_name")
    ),
    schoolStaff(),
  ]);
  return tellApart(
    people
      .filter((p) => p.role === "admin" || !school.has(p.id))
      .sort((a, b) => Number(b.role === "admin") - Number(a.role === "admin"))
      .map((p) => ({ id: p.id, name: fullName(p), email: p.email })),
    (p) => p.email
  ).map(({ id, name }) => ({ id, name }));
}

/** Null when the calendar, or who signed up, could not be read: never shown as "no workshops". Who signed
 *  up is read only for the ones asked about. */
export async function loadWorkshops(
  now = Date.now(),
  about: (e: EventRow) => boolean = () => true
): Promise<WorkshopsData | null> {
  const db = adb();
  const nowIso = new Date(now).toISOString();
  const [ahead, past, hosts] = await Promise.all([
    // every one that is coming, however many
    readAllCounted<EventRow>((from, to, count) =>
      db
        .from("live_events")
        .select(COLUMNS, count)
        .eq("kind", "workshop")
        .gt("ends_at", nowIso)
        .order("starts_at")
        .order("id")
        .range(from, to)
    ).catch(() => null),
    db
      .from("live_events")
      .select(COLUMNS)
      .eq("kind", "workshop")
      .lte("ends_at", nowIso)
      .order("starts_at", { ascending: false })
      .limit(30),
    hostsList(),
  ]);
  if (!ahead || past.error) return null;
  const events = [...ahead, ...((past.data ?? []) as EventRow[])];
  const saved = await readAllOf<{ event_id: string; user_id: string; created_at: string }>(
    events.filter(about).map((e) => e.id),
    (some, from, to, count) =>
      db
        .from("live_event_rsvps")
        .select("event_id, user_id, created_at", count)
        .in("event_id", some)
        .order("created_at")
        .order("event_id")
        .order("user_id")
        .range(from, to)
  ).catch(() => null);
  if (!saved) return null;
  const known = new Map(hosts.map((h) => [h.id, h.name]));
  const wanted = [
    ...new Set([
      ...saved.map((s) => s.user_id),
      ...events.flatMap((e) => (e.host_user_id ? [e.host_user_id] : [])),
    ]),
  ].filter((id) => !known.has(id));
  const others = await readByIds(wanted, (some) =>
    rows<Name>(db.from("users").select("id, first_name, last_name, email").in("id", some))
  );
  for (const [id, name] of namesApart(others)) known.set(id, name);
  const drawn = (e: EventRow): AdminWorkshop => ({
    id: e.id,
    key: e.series_key,
    title: e.title,
    startsAt: e.starts_at,
    endsAt: e.ends_at,
    hostId: e.host_user_id,
    hostName: e.host_user_id ? (known.get(e.host_user_id) ?? "Someone") : null,
    joinUrl: e.join_url,
    recordingUrl: e.recording_url,
    cancelled: !!e.cancelled_at,
    people: saved
      .filter((s) => s.event_id === e.id)
      .map((s) => ({ id: s.user_id, name: known.get(s.user_id) ?? "Someone", at: s.created_at })),
  });
  const list = ahead.map(drawn);
  const there = new Set(events.map((e) => e.series_key));
  for (const w of weeklyWorkshops(now))
    if (!there.has(w.key))
      list.push({
        id: null,
        key: w.key,
        title: w.title,
        startsAt: w.startsAt,
        endsAt: w.endsAt,
        hostId: null,
        hostName: null,
        joinUrl: null,
        recordingUrl: null,
        cancelled: false,
        people: [],
      });
  list.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return { ahead: list, past: ((past.data ?? []) as EventRow[]).map(drawn), hosts };
}

/** One of the next two weeks that cannot run yet: no teacher, or no link. Today lists these, the menu counts them, and
 *  the Workshops page says how many there are. */
export const isToSet = (
  w: Pick<AdminWorkshop, "cancelled" | "hostId" | "joinUrl" | "startsAt">,
  now: number
) => !w.cancelled && (!w.hostId || !w.joinUrl) && Date.parse(w.startsAt) < now + 14 * DAY;

/** The workshops of the next two weeks that cannot run yet: no teacher, or no link. Throws when the calendar
 *  could not be read, so Today says so. */
export async function workshopsToSet(
  now = Date.now()
): Promise<{ list: AdminWorkshop[]; hosts: WorkshopsData["hosts"] }> {
  const all = await loadWorkshops(
    now,
    (e) =>
      Date.parse(e.ends_at) > now &&
      isToSet(
        {
          cancelled: !!e.cancelled_at,
          hostId: e.host_user_id,
          joinUrl: e.join_url,
          startsAt: e.starts_at,
        },
        now
      )
  );
  if (!all) throw new Error("the workshops could not be read");
  return {
    list: all.ahead.filter((w) => isToSet(w, now)),
    hosts: all.hosts,
  };
}
