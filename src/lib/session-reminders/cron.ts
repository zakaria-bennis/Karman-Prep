import "server-only";
/*
 * The real pieces of the session reminders (reminders.ts), called from the hourly cron
 * (/api/cron/trial-reminders). Off, and nothing is read or written, unless its switch is on (mail/timed.ts).
 * Never throws.
 */
import { appUrl } from "@/lib/billing-portal/stripe";
import { readAll, readByIds } from "@/lib/db/read-all";
import { stopLink } from "@/lib/email-stop/link";
import { CLASS_BOOKING, closedClassSeats } from "@/lib/plans/class-seat";
import { timedEnv } from "@/lib/mail/timed";
import { sendMail } from "@/lib/mail/send";
import { chunks } from "@/lib/tutor-portal/paged";
import { untypedAdmin } from "@/lib/school/db";
import {
  reminderMail,
  runReminders,
  type Coming,
  type Reader,
  type ReminderDeps,
} from "./reminders";

type User = {
  id: string;
  clerk_id: string;
  email: string | null;
  first_name: string | null;
  time_zone: string | null;
};
/** A student, and the parents linked to them. */
type Student = User & { parents: { parent: User | null }[] };
type Tutor = { first_name: string | null } | null;
type Booking = {
  id: string;
  plan_tier: string;
  scheduled_start: string;
  session_id: string | null;
  tutor: Tutor;
  student: Student | null;
};
/** One an outside tutor added on their own Schedule. */
type OwnSession = {
  id: string;
  tutor_user_id: string;
  starts_at: string;
  tutor: Tutor;
  student: Student | null;
};
type Class = { id: string; cohort_id: string; scheduled_start: string; tutor: Tutor };
type Workshop = { id: string; title: string; starts_at: string; host: Tutor };

const USER = "id, clerk_id, email, first_name, time_zone";
const STUDENT = `${USER}, parents:parent_student_links!parent_student_links_student_user_id_fkey (parent:users!parent_student_links_parent_user_id_fkey (${USER}))`;
/** The end of tomorrow is never further off than this once a reader's afternoon has begun. */
const AHEAD_MS = 36 * 3_600_000;
const withTutor = (what: string, tutor: Tutor) =>
  tutor?.first_name ? `${what} with ${tutor.first_name}` : what;
const reader = (u: User, child: User | null, coming: Coming): Reader => ({
  userId: u.id,
  email: u.email,
  timeZone: u.time_zone,
  child: child && { id: child.id, firstName: child.first_name },
  coming,
});
/** The student and each of their parents. One key an item in the log: a parent of two in one class hears of both. */
const family = (student: Student, coming: Coming, shared = false): Reader[] => [
  reader(student, null, coming),
  ...student.parents.flatMap((p) =>
    p.parent
      ? [
          reader(p.parent, student, {
            ...coming,
            item: shared ? `${coming.item}:${student.id}` : coming.item,
          }),
        ]
      : []
  ),
];

/** "<tutor> <student>" for each student who is on that tutor's code today: one who left hears nothing more. */
async function onTheirCode(
  db: ReturnType<typeof untypedAdmin>,
  own: readonly OwnSession[]
): Promise<Set<string>> {
  const students = [...new Set(own.flatMap((o) => (o.student ? [o.student.id] : [])))];
  type Live = { student_user_id: string; tutor: { tutor_user_id: string } | null };
  const out = new Set<string>();
  for (const some of chunks(students, 100)) {
    const { data, error } = await db
      .from("tutor_affiliate_redemptions")
      .select("student_user_id, tutor:tutor_affiliates!inner (tutor_user_id)")
      .in("student_user_id", some)
      .is("removed_at", null)
      .returns<Live[]>();
    if (error) throw error;
    for (const r of data ?? [])
      if (r.tutor) out.add(`${r.tutor.tutor_user_id} ${r.student_user_id}`);
  }
  return out;
}

export const deps: ReminderDeps = {
  async coming(now) {
    const db = untypedAdmin();
    const [from, to] = [now, new Date(now.getTime() + AHEAD_MS)].map((d) => d.toISOString());
    const [bookings, own, classes, events, seen, stopped] = await Promise.all([
      readAll<Booking>((a, b) =>
        db
          .from("bookings")
          .select(
            `id, plan_tier, scheduled_start, session_id, tutor:users!bookings_tutor_id_fkey (first_name), student:users!bookings_student_id_fkey (${STUDENT})`
          )
          .eq("status", "scheduled")
          .gt("scheduled_start", from)
          .lt("scheduled_start", to)
          .order("id")
          .range(a, b)
          .returns<Booking[]>()
      ),
      readAll<OwnSession>((a, b) =>
        db
          .from("tutor_own_sessions")
          .select(
            `id, tutor_user_id, starts_at, tutor:users!tutor_own_sessions_tutor_user_id_fkey (first_name), student:users!tutor_own_sessions_student_user_id_fkey (${STUDENT})`
          )
          .is("canceled_at", null)
          .gt("starts_at", from)
          .lt("starts_at", to)
          .order("id")
          .range(a, b)
          .returns<OwnSession[]>()
      ),
      readAll<Class>((a, b) =>
        db
          .from("sessions")
          .select("id, cohort_id, scheduled_start, tutor:users!sessions_tutor_id_fkey (first_name)")
          .not("cohort_id", "is", null)
          .eq("status", "scheduled")
          .gt("scheduled_start", from)
          .lt("scheduled_start", to)
          .order("id")
          .range(a, b)
          .returns<Class[]>()
      ),
      readAll<Workshop>((a, b) =>
        db
          .from("live_events")
          .select("id, title, starts_at, host:users!live_events_host_user_id_fkey (first_name)")
          .eq("kind", "workshop")
          .is("cancelled_at", null)
          .gt("starts_at", from)
          .lt("starts_at", to)
          .order("id")
          .range(a, b)
          .returns<Workshop[]>()
      ),
      readAll<{ user_id: string; item: string; starts_at: string }>((a, b) =>
        db
          .from("session_reminder_log")
          .select("user_id, item, starts_at")
          .gt("starts_at", from)
          .order("user_id")
          .order("item")
          .order("starts_at")
          .range(a, b)
      ),
      readAll<{ user_id: string }>((a, b) =>
        db.from("session_reminder_stops").select("user_id").order("user_id").range(a, b)
      ),
    ]);
    const [members, spots, onCode] = await Promise.all([
      // a hundred classes at a time: one read cannot name more than about 200
      readByIds([...new Set(classes.map((c) => c.cohort_id))], (some) =>
        readAll<{ cohort_id: string; user: Student | null }>((a, b) =>
          db
            .from("cohort_members")
            .select(`cohort_id, user:users!cohort_members_user_id_fkey (${STUDENT})`)
            .in("cohort_id", some)
            .is("left_at", null)
            .order("cohort_id")
            .order("user_id")
            .range(a, b)
            .returns<{ cohort_id: string; user: Student | null }[]>()
        )
      ),
      events.length
        ? readAll<{ event_id: string; user: User | null }>((a, b) =>
            db
              .from("live_event_rsvps")
              .select(`event_id, user:users!live_event_rsvps_user_id_fkey (${USER})`)
              .in(
                "event_id",
                events.map((e) => e.id)
              )
              .order("event_id")
              .order("user_id")
              .range(a, b)
              .returns<{ event_id: string; user: User | null }[]>()
          )
        : [],
      own.length ? onTheirCode(db, own) : new Set<string>(),
    ]);
    // a class is reminded of while it is open to the student (plans/class-seat.ts)
    const closed = await closedClassSeats([
      ...members.flatMap((m) => (m.user ? [m.user.clerk_id] : [])),
      ...bookings.flatMap((b) =>
        b.student && b.plan_tier === CLASS_BOOKING ? [b.student.clerk_id] : []
      ),
    ]);
    const classIds = new Set(classes.map((c) => c.id));
    const readers = [
      ...bookings.flatMap((b) => {
        // a class someone also holds a booking for is reminded of once, as the class
        if (!b.student || (b.session_id && classIds.has(b.session_id))) return [];
        const { student } = b;
        if (b.plan_tier === CLASS_BOOKING && closed.has(student.clerk_id)) return [];
        const oneToOne = b.plan_tier === "private" || b.plan_tier === "elite";
        const coming = {
          item: `booking:${b.id}`,
          what: withTutor(oneToOne ? "1:1 session" : "Group session", b.tutor),
          startsAt: b.scheduled_start,
        };
        return family(student, coming);
      }),
      ...own.flatMap((o) =>
        o.student && onCode.has(`${o.tutor_user_id} ${o.student.id}`)
          ? family(o.student, {
              item: `own:${o.id}`,
              what: withTutor("Session", o.tutor),
              startsAt: o.starts_at,
            })
          : []
      ),
      ...classes.flatMap((c) =>
        members.flatMap((m) =>
          m.user && !closed.has(m.user.clerk_id) && m.cohort_id === c.cohort_id
            ? family(
                m.user,
                {
                  item: `class:${c.id}`,
                  what: withTutor("Live class", c.tutor),
                  startsAt: c.scheduled_start,
                },
                true
              )
            : []
        )
      ),
      ...events.flatMap((e) =>
        spots.flatMap((s) =>
          s.user && s.event_id === e.id
            ? [
                reader(s.user, null, {
                  item: `event:${e.id}`,
                  what: withTutor(e.title, e.host),
                  startsAt: e.starts_at,
                }),
              ]
            : []
        )
      ),
    ];
    const out = new Set(stopped.map((s) => s.user_id));
    const key = (user: string, item: string, at: string) => `${user} ${item} ${Date.parse(at)}`;
    const told = new Set(seen.map((s) => key(s.user_id, s.item, s.starts_at)));
    return readers.filter(
      (r) => !out.has(r.userId) && !told.has(key(r.userId, r.coming.item, r.coming.startsAt))
    );
  },
  async claim(reminder) {
    const { data, error } = await untypedAdmin()
      .from("session_reminder_log")
      .upsert(
        reminder.coming.map((c) => ({
          user_id: reminder.userId,
          item: c.item,
          starts_at: c.startsAt,
        })),
        { onConflict: "user_id,item,starts_at", ignoreDuplicates: true }
      )
      .select("item");
    if (error) throw error;
    const mine = new Set((data as { item: string }[]).map((r) => r.item));
    return reminder.coming.filter((c) => mine.has(c.item));
  },
  async send(reminder) {
    const secret = process.env.CRON_SECRET as string;
    const stop = stopLink(appUrl(), "session-reminder", reminder.userId, secret);
    const open = reminder.child
      ? `${appUrl()}/dashboard/parent/${reminder.child.id}`
      : `${appUrl()}/dashboard/student`;
    // one key an email: a send that went out though its answer was lost is not sent twice
    const [first] = reminder.coming;
    const once = `session-reminder:${reminder.userId}:${reminder.child?.id ?? ""}:${first.item}:${Date.parse(first.startsAt)}`;
    if (!(await sendMail(reminder.email, reminderMail(reminder, open), { stop, once })))
      throw new Error("email is off");
  },
  async markSent(reminder) {
    const { error } = await untypedAdmin()
      .from("session_reminder_log")
      .update({ status: "sent" })
      .eq("user_id", reminder.userId)
      .in(
        "item",
        reminder.coming.map((c) => c.item)
      )
      .eq("status", "sending");
    if (error) throw error;
  },
  async release(reminder) {
    const { error } = await untypedAdmin()
      .from("session_reminder_log")
      .delete()
      .eq("user_id", reminder.userId)
      .in(
        "item",
        reminder.coming.map((c) => c.item)
      )
      .eq("status", "sending");
    if (error) throw error;
  },
  log: (message, data) => console.info(message, data),
};

export async function runRemindersNow(now: Date = new Date()) {
  try {
    return await runReminders(deps, now, await timedEnv());
  } catch (error) {
    console.error("[session-reminders] run failed", error);
    return null;
  }
}
