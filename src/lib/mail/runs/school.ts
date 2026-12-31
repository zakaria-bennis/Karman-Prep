import "server-only";
/* Who is due each of a school's emails: the homework a teacher set, and the word before the school's time ends. */
import { addDayKey } from "@/lib/dates/calendar-days";
import { SOON_DAYS, endingToSay, lastSchoolDay } from "@/lib/school/ending";
import { SEAT_COLUMNS, inOpenSchool, isFor, termsOf, type SeatRow } from "@/lib/school/homework";
import { appUrl } from "@/lib/reserve/notify";
import * as say from "../school";
import {
  HOUR,
  ago,
  between,
  dayOf,
  links,
  pages,
  people,
  rows,
  slices,
  today,
  type Due,
  type Person,
  type Reader,
  type Run,
} from "./kit";
import { unsaid } from "./student";

const MINUTES = 60_000;
const full = (p: Person | undefined, none: string) =>
  [p?.first_name, p?.last_name].filter(Boolean).join(" ").trim() || none;
/** "June 30", from a day key. */
const shortDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

interface Work {
  class_id: string;
  assigned_by_user_id: string;
  title: string;
  due_on: string;
  created_at: string;
  student_user_ids: string[] | null;
  class: { name: string; archived_at: string | null; school: { closed_at: string | null } | null };
}

/** Ten minutes after the last piece was set in a class, so a teacher who sets five sends one email. What a class
 *  does together in the lesson is not homework. */
export const schoolHomework: Reader = async ({ db, now, since }) => {
  const set = (
    await rows<Work>(
      db
        .from("school_assignments")
        .select(
          "class_id, assigned_by_user_id, title, due_on, created_at, student_user_ids, class:school_classes!inner(name, archived_at, school:schools!inner(closed_at))"
        )
        .is("cancelled_at", null)
        .is("practice_started_at", null)
        .gte("created_at", since)
        .order("created_at")
        .limit(1000)
    )
  ).filter((w) => !w.class.archived_at && !w.class.school?.closed_at);
  const byClass = new Map<string, Work[]>();
  for (const w of set) byClass.set(w.class_id, [...(byClass.get(w.class_id) ?? []), w]);
  const seats: { class_id: string; student_user_id: string; joined_at: string }[] = [];
  for (const part of slices([...byClass.keys()], 100))
    seats.push(
      ...(await pages<(typeof seats)[number]>((from, to) =>
        db
          .from("school_seats")
          .select("class_id, student_user_id, joined_at")
          .in("class_id", part)
          .is("removed_at", null)
          .order("id")
          .range(from, to)
      ))
    );
  const who = await people(db, [
    ...seats.map((s) => s.student_user_id),
    ...set.map((w) => w.assigned_by_user_id),
  ]);
  return seats.flatMap((seat): Due[] => {
    const theirs = byClass.get(seat.class_id)!.filter((w) => isFor(w, seat.student_user_id));
    const newest = theirs.at(-1);
    const p = who.get(seat.student_user_id);
    // set before they joined: it is on their Homework page, and no news
    if (!newest || !p || seat.joined_at > newest.created_at) return [];
    if (newest.created_at > ago(now, 10 * MINUTES)) return [];
    const list = theirs.filter((w) => w.created_at >= ago(new Date(newest.created_at), HOUR));
    const due = list.map((w) => w.due_on).sort()[0];
    return [
      {
        about: `class:${seat.class_id}:${newest.created_at}`,
        userId: p.id,
        to: p.email,
        mail: say.schoolHomework({
          teacher: full(who.get(newest.assigned_by_user_id), "Your teacher"),
          className: newest.class.name,
          due: dayOf(due),
          tasks: list.map((w) => ({
            name: w.title,
            much: w.due_on === due ? "" : `Due ${dayOf(w.due_on)}`,
            state: "todo" as const,
          })),
          url: links.student("homework"),
        }),
      },
    ];
  });
};

interface EndingSchool {
  id: string;
  name: string;
  free_until: string;
}
/** The open schools whose last day is near. */
const endingSchools = ({ db, now }: Run) =>
  rows<EndingSchool>(
    db
      .from("schools")
      .select("id, name, free_until")
      .is("closed_at", null)
      .gte("free_until", addDayKey(today(now, null), -1))
      .lte("free_until", addDayKey(today(now, null), SOON_DAYS + 1))
  );
/** In the daytime where they are. */
const daytime = (now: Date, p: Person) => between(now, p.time_zone, 9, 18);
const toTell = (day: string | null, now: Date, p: Person) =>
  endingToSay(day, today(now, p.time_zone), null);

/** Its teachers and admins. */
export const schoolTimeEnds: Reader = async (run) => {
  const schools = new Map((await endingSchools(run)).map((s) => [s.id, s]));
  if (!schools.size) return [];
  const members = await rows<{ school_id: string; user_id: string; role: string }>(
    run.db
      .from("school_members")
      .select("school_id, user_id, role")
      .in("school_id", [...schools.keys()])
      .limit(1000)
  );
  const who = await people(
    run.db,
    members.map((m) => m.user_id)
  );
  return members.flatMap((m): Due[] => {
    const p = who.get(m.user_id);
    const school = schools.get(m.school_id)!;
    const tell = p && daytime(run.now, p) && toTell(school.free_until, run.now, p);
    if (!p || !tell) return [];
    return [
      {
        about: `school:${school.id}:${tell.key}`,
        userId: p.id,
        to: p.email,
        mail: say.schoolTimeEnds({
          school: school.name,
          day: shortDay(tell.day),
          admin: m.role === "admin",
          url: `${appUrl()}/school`,
        }),
      },
    ];
  });
};

/** Its students: not one who has Pro of their own, or whose other school goes on. */
export const schoolEnding: Reader = async (run) => {
  const { db, now } = run;
  const ids = (await endingSchools(run)).map((s) => s.id);
  if (!ids.length) return [];
  const seated = await pages<{ student_user_id: string }>((from, to) =>
    db
      .from("school_seats")
      .select("student_user_id")
      .in("school_id", ids)
      .is("removed_at", null)
      .order("id")
      .range(from, to)
  );
  const students = [...new Set(seated.map((s) => s.student_user_id))];
  const [who, last] = await Promise.all([people(db, students), lastDays(db, students)]);
  const own = await ownPlans(
    db,
    [...who.values()].map((p) => p.clerk_id)
  );
  const due = [...who.values()].flatMap((p) => {
    const tell =
      p.email && daytime(now, p) && !own.has(p.clerk_id) && toTell(last.get(p.id) ?? null, now, p);
    return tell ? [{ p, tell }] : [];
  });
  const about = new Map(due.map(({ p, tell }) => [p.id, `school:${tell.key}`]));
  const day = new Map(due.map(({ p, tell }) => [p.id, tell.day]));
  // a month long this is the same people every ten minutes: those told already are left out in one read
  const fresh = await unsaid(
    run,
    "student/school-ending",
    due.map((d) => d.p),
    (p) => about.get(p.id)!,
    60
  );
  return fresh.map((p) => ({
    about: about.get(p.id)!,
    userId: p.id,
    to: p.email,
    mail: say.schoolEnding({
      first: p.first_name?.trim() || null,
      day: shortDay(day.get(p.id)!),
      url: links.student(),
    }),
  }));
};

/** Each student's last day in any of their open schools. */
async function lastDays(db: Run["db"], students: readonly string[]) {
  const seats = new Map<string, SeatRow[]>();
  for (const part of slices(students, 100))
    for (const s of await rows<SeatRow & { student_user_id: string }>(
      db
        .from("school_seats")
        .select(`student_user_id, ${SEAT_COLUMNS}`)
        .in("student_user_id", part)
        .is("removed_at", null)
    ))
      seats.set(s.student_user_id, [...(seats.get(s.student_user_id) ?? []), s]);
  return new Map(
    [...seats].map(([id, held]) => [id, lastSchoolDay(termsOf(held.filter(inOpenSchool)))] as const)
  );
}

/** Of these accounts, the ones with a plan that is not their school's. */
async function ownPlans(db: Run["db"], clerkIds: readonly string[]): Promise<Set<string>> {
  const own = new Set<string>();
  for (const part of slices(clerkIds, 100)) {
    const [subs, grants] = await Promise.all([
      rows<{ user_id: string }>(
        db
          .from("subscriptions")
          .select("user_id")
          .in("user_id", part)
          .in("status", ["active", "trialing", "past_due"])
      ),
      rows<{ user_id: string }>(
        db
          .from("plan_grants")
          .select("user_id")
          .in("user_id", part)
          .is("revoked_at", null)
          .neq("source", "school")
      ),
    ]);
    for (const r of [...subs, ...grants]) own.add(r.user_id);
  }
  return own;
}
