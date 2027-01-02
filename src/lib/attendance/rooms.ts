import "server-only";
/*
 * Decides what became of each class and workshop once it is over, by Zoom's record of its room (room-rules.ts), and
 * does what follows from it (founder, 2027-01-01: Zoom says whether it was held, when, who came and who led it):
 *   held      the class says so (sessions.held_at) or the workshop (workshop_held), which makes its pay, and everyone in
 *             the class is marked here or missed (class_attendance).
 *   otherwise nobody is paid or marked, and it waits on an admin's Today. So does a student of a held class whom the
 *             record leaves unclear: never missed by a guess.
 * Looked at again every hour for a week, because a message of Zoom's can come late: one that shows a class was held, or
 * a student was there, still counts. What an admin decided stands.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { classesFrom, payClasses } from "@/lib/tutor-pay/classes";
import { workshopName } from "@/lib/tutor-pay/rules";
import { payWorkshops } from "@/lib/tutor-pay/workshops";
import { attendanceOf } from "@/lib/tutor-portal/attendance-of";
import { allPages } from "@/lib/tutor-portal/paged";
import { readByIds } from "@/lib/db/read-all";
import { membersOf } from "./in-room";
import { visitsIn } from "./room-read";
import { cameOf, judgeRoom, judgeSeat, visitsBy, type RoomVisit } from "./room-rules";
import { LAST_WORD_MS, timesOf, WHY, type Came, type Times, type Why } from "./rules";

const db = () => createAdminClient() as unknown as SupabaseClient;
const MIN = 60_000;
/** Zoom's last messages may come a little after the end. */
const SETTLE_MS = 15 * MIN;
const BACK_MS = 7 * 24 * 60 * MIN;
/** Postgres: a unique key refused it. */
const TAKEN = "23505";

type Kind = "class" | "workshop";
export interface Room {
  kind: Kind;
  id: string;
  name: string;
  tutorId: string | null;
  cohortId: string | null;
  start: string;
  end: string;
  heldAt: string | null;
}
interface OutcomeRow {
  id: string;
  session_id: string | null;
  event_id: string | null;
  student_user_id: string | null;
  outcome: "held" | "missed" | "tutor_absent" | "unclear" | "not_held";
  why: Why | null;
  led_by_user_id: string | null;
  decided_at: string;
  settled_at: string | null;
  by_admin: boolean;
}
const OUTCOME =
  "id, session_id, event_id, student_user_id, outcome, why, led_by_user_id, decided_at, settled_at, by_admin";

const must = <T>(r: { data: T; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};
/** The rows of a list. */
const list = <T>(r: { data: T[] | null; error: { message: string } | null }): T[] => must(r) ?? [];
const key = (kind: Kind) => (kind === "class" ? "session_id" : "event_id");

type ClassRow = {
  id: string;
  cohort_id: string;
  tutor_id: string | null;
  scheduled_start: string;
  scheduled_end: string;
  held_at: string | null;
  cohort: { name: string } | null;
};
const CLASS =
  "id, cohort_id, tutor_id, scheduled_start, scheduled_end, held_at, cohort:cohorts (name)";
type EventRow = {
  id: string;
  title: string;
  host_user_id: string | null;
  starts_at: string;
  ends_at: string;
};
const EVENT = "id, title, host_user_id, starts_at, ends_at";

const classRoom = (c: ClassRow): Room => ({
  kind: "class",
  id: c.id,
  name: c.cohort?.name ?? "A class",
  tutorId: c.tutor_id,
  cohortId: c.cohort_id,
  start: c.scheduled_start,
  end: c.scheduled_end,
  heldAt: c.held_at,
});
const workshopRoom = (e: EventRow, held: string | null): Room => ({
  kind: "workshop",
  id: e.id,
  name: workshopName(e.title),
  tutorId: e.host_user_id,
  cohortId: null,
  start: e.starts_at,
  end: e.ends_at,
  heldAt: held,
});

const heldOf = async (d: SupabaseClient, ids: readonly string[]) =>
  new Map(
    (
      await readByIds(ids, async (some) =>
        list(await d.from("workshop_held").select("event_id, held_at").in("event_id", some))
      )
    ).map((h) => [h.event_id as string, h.held_at as string])
  );

/** The classes and workshops of the last week that are over. */
async function overRooms(d: SupabaseClient, from: string, now: number): Promise<Room[]> {
  const back = new Date(Math.max(now - BACK_MS, Date.parse(from))).toISOString();
  const end = new Date(now - SETTLE_MS).toISOString();
  const [classes, events] = await Promise.all([
    allPages<ClassRow>(
      (a, b) =>
        d
          .from("sessions")
          .select(CLASS)
          .not("cohort_id", "is", null)
          .neq("status", "cancelled")
          .gte("scheduled_start", back)
          .lte("scheduled_end", end)
          .order("id")
          .range(a, b)
          .returns<ClassRow[]>(),
      { strict: true }
    ),
    allPages<EventRow>(
      (a, b) =>
        d
          .from("live_events")
          .select(EVENT)
          .eq("kind", "workshop")
          .is("cancelled_at", null)
          .gte("starts_at", back)
          .lte("ends_at", end)
          .order("id")
          .range(a, b)
          .returns<EventRow[]>(),
      { strict: true }
    ),
  ]);
  const held = await heldOf(
    d,
    events.map((e) => e.id)
  );
  return [...classes.map(classRoom), ...events.map((e) => workshopRoom(e, held.get(e.id) ?? null))];
}

/** What is known of some rooms: Zoom's record, what was decided, and whose class each is. */
async function known(d: SupabaseClient, rooms: readonly Room[]) {
  const ids = (kind: Kind) => rooms.filter((r) => r.kind === kind).map((r) => r.id);
  const outcomes = (kind: Kind) =>
    readByIds(ids(kind), async (some) =>
      list(
        await d.from("room_outcomes").select(OUTCOME).in(key(kind), some).returns<OutcomeRow[]>()
      )
    );
  const [visits, ofClasses, ofWorkshops, members, marks] = await Promise.all([
    visitsIn(d, { classes: ids("class"), workshops: ids("workshop") }, true),
    outcomes("class"),
    outcomes("workshop"),
    membersOf(
      d,
      rooms.filter((r) => r.kind === "class")
    ),
    attendanceOf(ids("class")),
  ]);
  const people = [...new Set([...visits.values()].flat().flatMap((v) => v.user_id ?? []))];
  const staff = new Set(
    (
      await readByIds(people, async (some) =>
        list(await d.from("users").select("id").in("id", some).in("role", ["tutor", "admin"]))
      )
    ).map((u) => u.id as string)
  );
  return { visits, outcomes: [...ofClasses, ...ofWorkshops], members, marks, staff };
}
type Known = Awaited<ReturnType<typeof known>>;

const asked = (r: Room, k: Known) => ({
  visits: k.visits.get(r.id) ?? [],
  slot: { start: r.start, end: r.end },
  tutorId: r.tutorId,
  staff: k.staff,
  members: r.kind === "class" ? new Set(k.members.get(r.id) ?? []) : undefined,
});

/** The hourly look. Never throws. Answers how many were decided. */
export async function decideRooms(now = Date.now()): Promise<number> {
  let done = 0;
  try {
    const d = db();
    const from = await classesFrom();
    if (!from) throw new Error("when this begins could not be read");
    const rooms = await overRooms(d, from, now);
    for (let i = 0; i < rooms.length; i += 50) {
      const some = rooms.slice(i, i + 50);
      const k = await known(d, some);
      for (const r of some)
        try {
          if (await decideOne(d, r, k, now)) done += 1;
        } catch (e) {
          // the next hour tries it again: everything it does can be done twice
          console.error(`[attendance] a ${r.kind} was not decided:`, (e as Error).message);
        }
    }
  } catch (e) {
    console.error("[attendance] the hourly look at classes failed:", (e as Error).message);
  }
  return done;
}

async function decideOne(d: SupabaseClient, r: Room, k: Known, now: number): Promise<boolean> {
  const row = k.outcomes.find((o) => (o.session_id ?? o.event_id) === r.id && !o.student_user_id);
  if (row?.by_admin && row.outcome !== "held") return false;
  // nobody is found missing until Zoom's last word can have come
  const last = now >= Date.parse(r.end) + LAST_WORD_MS;
  if (row?.outcome === "held" || (r.heldAt && !row)) {
    await held(d, r, k, row?.led_by_user_id ?? r.tutorId, now);
    return false;
  }
  const is = judgeRoom(asked(r, k));
  if (is.outcome !== "held" && (!last || row)) return false;
  const now_ = new Date(now).toISOString();
  const said = {
    [key(r.kind)]: r.id,
    outcome: is.outcome,
    why: is.why,
    led_by_user_id: is.led,
    decided_at: now_,
    settled_at: is.outcome === "held" ? now_ : null,
  };
  if (!row) {
    const { error } = await d.from("room_outcomes").insert(said);
    // decided at the same moment by another look, or by an admin
    if (error?.code === TAKEN) return false;
    if (error) throw new Error(error.message);
  } else {
    const mine = must(
      await d
        .from("room_outcomes")
        .update(said)
        .eq("id", row.id)
        .is("settled_at", null)
        .select("id")
    );
    if (!mine?.length) return false;
  }
  if (is.outcome === "held") await held(d, r, k, is.led, now);
  return true;
}

/** It was held: kept, paid, and everyone in the class marked. Safe to do twice. */
async function held(
  d: SupabaseClient,
  r: Room,
  k: Known,
  ledBy: string | null,
  at: number
): Promise<void> {
  const now = new Date(at).toISOString();
  if (!r.heldAt) {
    if (r.kind === "class")
      must(
        await d
          .from("sessions")
          // whoever led it is who taught it, and who is paid for it
          .update({ held_at: now, ...(ledBy && ledBy !== r.tutorId && { tutor_id: ledBy }) })
          .eq("id", r.id)
          .is("held_at", null)
      );
    else if (ledBy) {
      const { error } = await d.from("workshop_held").insert({
        event_id: r.id,
        held_at: now,
        led_by_user_id: ledBy,
        starts_at: r.start,
        ends_at: r.end,
      });
      if (error && error.code !== TAKEN) throw new Error(error.message);
      // whoever led it is who it says taught it
      if (ledBy !== r.tutorId)
        must(await d.from("live_events").update({ host_user_id: ledBy }).eq("id", r.id));
    }
  }
  if (r.kind === "class") {
    await markSeats(d, r, k, ledBy, at >= Date.parse(r.end) + LAST_WORD_MS);
    if (!r.heldAt) await payClasses([r.id], at);
  } else {
    await joinedBy(d, r, k);
    if (!r.heldAt && ledBy) await payWorkshops([r.id], at);
  }
}

/** Marks everyone in the class whom Zoom's record is clear about, and asks an admin about the others. */
async function markSeats(
  d: SupabaseClient,
  r: Room,
  k: Known,
  ledBy: string | null,
  last: boolean
) {
  const room = asked(r, k);
  const marks = new Map(
    k.marks.filter((m) => m.session_id === r.id).map((m) => [m.student_user_id, m])
  );
  const open = new Map(
    k.outcomes.flatMap((o) =>
      o.session_id === r.id && o.student_user_id ? [[o.student_user_id, o] as const] : []
    )
  );
  const now = new Date().toISOString();
  const mark = async (student: string, present: boolean) =>
    must(
      await d.from("class_attendance").upsert(
        {
          session_id: r.id,
          student_user_id: student,
          present,
          marked_by: null,
          marked_at: now,
        },
        { onConflict: "session_id,student_user_id", ignoreDuplicates: !present }
      )
    );
  for (const student of room.members ?? []) {
    const was = marks.get(student);
    const asking = open.get(student);
    // somebody of ours has said it
    if (asking?.by_admin || was?.marked_by) continue;
    const is = judgeSeat(room, student, ledBy);
    if (is === "here") {
      if (!was?.present) await mark(student, true);
      if (asking && !asking.settled_at)
        must(
          await d
            .from("room_outcomes")
            .update({ outcome: "held", settled_at: now })
            .eq("id", asking.id)
            .is("settled_at", null)
        );
    } else if (last && !was && !asking) {
      if (is === "missed") await mark(student, false);
      else {
        const { error } = await d.from("room_outcomes").insert({
          session_id: r.id,
          student_user_id: student,
          outcome: "unclear",
          why: is,
          decided_at: now,
        });
        if (error && error.code !== TAKEN) throw new Error(error.message);
      }
    }
  }
}

/** Whoever saved a place in the workshop and was in it by Zoom has joined it, as by the press on Join. */
async function joinedBy(d: SupabaseClient, r: Room, k: Known) {
  const visits = k.visits.get(r.id) ?? [];
  const slot = { start: r.start, end: r.end };
  const came = [...new Set(visits.flatMap((v) => v.user_id ?? []))].flatMap((id) => {
    const c = cameOf(visits, id, slot);
    return c ? [{ id, at: c.from }] : [];
  });
  if (!came.length) return;
  const spots = await readByIds(
    came.map((c) => c.id),
    async (some) =>
      list(
        await d
          .from("live_event_rsvps")
          .select("user_id")
          .eq("event_id", r.id)
          .is("joined_at", null)
          .in("user_id", some)
      )
  );
  for (const s of spots)
    must(
      await d
        .from("live_event_rsvps")
        .update({ joined_at: came.find((c) => c.id === s.user_id)!.at })
        .eq("event_id", r.id)
        .eq("user_id", s.user_id)
        .is("joined_at", null)
    );
}

// ---- an admin decides ----

const oneRoom = async (d: SupabaseClient, o: OutcomeRow): Promise<Room | null> => {
  if (o.session_id) {
    const c = must(
      await d
        .from("sessions")
        .select(CLASS)
        .eq("id", o.session_id)
        .neq("status", "cancelled")
        .maybeSingle<ClassRow>()
    );
    return c && classRoom(c);
  }
  const e = must(
    await d
      .from("live_events")
      .select(EVENT)
      .eq("id", o.event_id!)
      .is("cancelled_at", null)
      .maybeSingle<EventRow>()
  );
  return e && workshopRoom(e, (await heldOf(d, [e.id])).get(e.id) ?? null);
};

/** An admin says what became of one that waits: a class, a workshop, or a student in a class. Null when the id is none
 *  of these, false when it no longer waits. Throws when it did not go through, and then it still waits. */
export async function settleRoom(
  id: string,
  as: "held" | "missed" | "not_held"
): Promise<boolean | null> {
  const d = db();
  const row = must(
    await d.from("room_outcomes").select(OUTCOME).eq("id", id).maybeSingle<OutcomeRow>()
  );
  if (!row) return null;
  if (row.settled_at) return false;
  const r = await oneRoom(d, row);
  // called off since: there is nothing left to decide
  if (!r) return false;
  const seat = row.student_user_id;
  // an answer that says nothing of this one: it still waits
  if (as === (seat ? "not_held" : "missed")) throw new Error("that answer doesn't fit this one");
  const mine = must(
    await d
      .from("room_outcomes")
      .update({ outcome: as, settled_at: new Date().toISOString(), by_admin: true })
      .eq("id", id)
      .is("settled_at", null)
      .select("id")
  );
  if (!mine?.length) return false;
  try {
    if (seat) await keepSeat(d, r.id, seat, as === "held", null);
    else if (as === "held")
      await held(d, r, await known(d, [r]), row.led_by_user_id ?? r.tutorId, Date.now());
  } catch (e) {
    await d
      .from("room_outcomes")
      .update({ outcome: row.outcome, settled_at: null, by_admin: false })
      .eq("id", id);
    throw e;
  }
  return true;
}

const keepSeat = async (
  d: SupabaseClient,
  sessionId: string,
  student: string,
  present: boolean,
  by: string | null
) =>
  must(
    await d.from("class_attendance").upsert(
      {
        session_id: sessionId,
        student_user_id: student,
        present,
        marked_by: by,
        marked_at: new Date().toISOString(),
      },
      { onConflict: "session_id,student_user_id" }
    )
  );

/** An admin puts one student's mark right, of a class that was held. The caller has been checked. Answers null, or why
 *  not, in words. Throws when it did not save. */
export async function setSeat(of: {
  sessionId: string;
  studentUserId: string;
  present: boolean;
  /** The admin's users.id. */
  by: string;
}): Promise<string | null> {
  const d = db();
  const c = must(
    await d
      .from("sessions")
      .select(CLASS)
      .eq("id", of.sessionId)
      .not("cohort_id", "is", null)
      .neq("status", "cancelled")
      .maybeSingle<ClassRow>()
  );
  if (!c?.held_at) return "That class wasn't held.";
  const [members, marks] = await Promise.all([
    membersOf(d, [classRoom(c)]),
    attendanceOf([of.sessionId]),
  ]);
  if (
    !members.get(c.id)?.includes(of.studentUserId) &&
    !marks.some((m) => m.student_user_id === of.studentUserId)
  )
    return "That student wasn't in this class.";
  await keepSeat(d, c.id, of.studentUserId, of.present, of.by);
  must(
    await d
      .from("room_outcomes")
      .update({
        outcome: of.present ? "held" : "missed",
        settled_at: new Date().toISOString(),
        by_admin: true,
      })
      .eq("session_id", c.id)
      .eq("student_user_id", of.studentUserId)
      .is("settled_at", null)
  );
  return null;
}

export interface WaitingRoom {
  id: string;
  what: "class" | "workshop" | "seat";
  outcome: "tutor_absent" | "unclear";
  why: string | null;
  tutor: string;
  /** Who led it, when it was someone else. */
  led: string | null;
  /** The student, or the name of the class or the workshop. */
  name: string;
  /** The class the student is in. */
  of: string | null;
  start: string;
  decidedAt: string;
  times: Times;
}

const firstToLast = (all: readonly (Came | null)[]): Came | null => {
  const came = all.filter((c) => c !== null);
  if (!came.length) return null;
  const from = came.reduce((a, b) => (a.from <= b.from ? a : b));
  return { ...from, to: came.reduce((a, b) => (a.to >= b.to ? a : b)).to };
};

/** Every class, workshop and student waiting on an admin. Throws when the list cannot be read. */
export async function waitingRooms(): Promise<WaitingRoom[]> {
  const d = db();
  const rows = must(
    await d
      .from("room_outcomes")
      .select(OUTCOME)
      .is("settled_at", null)
      .order("decided_at")
      .limit(200)
      .returns<OutcomeRow[]>()
  );
  if (!rows?.length) return [];
  const ids = (of: "session_id" | "event_id") => [...new Set(rows.flatMap((r) => r[of] ?? []))];
  const [classes, events] = await Promise.all([
    readByIds(ids("session_id"), async (some) =>
      list(
        await d
          .from("sessions")
          .select(CLASS)
          .in("id", some)
          .neq("status", "cancelled")
          .returns<ClassRow[]>()
      )
    ),
    readByIds(ids("event_id"), async (some) =>
      list(
        await d
          .from("live_events")
          .select(EVENT)
          .in("id", some)
          .is("cancelled_at", null)
          .returns<EventRow[]>()
      )
    ),
  ]);
  const rooms = new Map(
    [...classes.map(classRoom), ...events.map((e) => workshopRoom(e, null))].map((r) => [r.id, r])
  );
  const visits = await visitsIn(
    d,
    { classes: classes.map((c) => c.id), workshops: events.map((e) => e.id) },
    false
  );
  const people = await readByIds(
    [
      ...new Set([
        ...[...rooms.values()].flatMap((r) => r.tutorId ?? []),
        ...rows.flatMap((r) => [r.led_by_user_id ?? [], r.student_user_id ?? []].flat()),
      ]),
    ],
    async (some) => list(await d.from("users").select("id, first_name, last_name").in("id", some))
  );
  const names = new Map(
    people.map((p) => [p.id, [p.first_name, p.last_name].filter(Boolean).join(" ").trim()])
  );
  return rows.flatMap((row): WaitingRoom[] => {
    const r = rooms.get(row.session_id ?? row.event_id ?? "");
    if (!r) return [];
    const seen: RoomVisit[] = visits.get(r.id) ?? [];
    const slot = { start: r.start, end: r.end };
    const student = row.student_user_id;
    const led = row.led_by_user_id;
    return [
      {
        id: row.id,
        what: student ? "seat" : r.kind,
        outcome: row.outcome === "tutor_absent" ? "tutor_absent" : "unclear",
        why: row.why ? `${WHY[row.why]}${student ? `, in ${r.name}` : ""}` : null,
        of: student ? r.name : null,
        tutor: (r.tutorId && names.get(r.tutorId)) || (r.tutorId ? "The tutor" : "Nobody"),
        led: led && led !== r.tutorId ? names.get(led) || "Another tutor" : null,
        name: student ? names.get(student) || "A student" : r.name,
        start: r.start,
        decidedAt: row.decided_at,
        times: {
          student: student
            ? cameOf(seen, student, slot)
            : firstToLast(
                [...new Set(seen.flatMap((v) => v.user_id ?? []))]
                  .filter((id) => id !== r.tutorId && id !== led)
                  .map((id) => cameOf(seen, id, slot))
              ),
          tutor: r.tutorId ? cameOf(seen, r.tutorId, slot) : null,
          other: timesOf(visitsBy(seen, ""), slot).other ?? null,
        },
      },
    ];
  });
}
