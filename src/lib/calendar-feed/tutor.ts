// A tutor's own calendar behind a private link, for Apple Calendar: Apple gives a small web app no sign-in for
// iCloud calendars (it runs a pilot), and a tutor is never asked for an Apple password. An outside tutor's own
// sessions, or a Karman tutor's classes and Private sessions: the student's first name or the class, the time and
// the link to join. Never the link that starts a meeting as its host.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { withoutRegistrant } from "@/lib/integrations/zoom/url";
import { fetchTutorScope } from "@/lib/supabase/queries/tutor";
import { eventOf } from "@/lib/tutor-calendar/plan";
import { calendarStore } from "@/lib/tutor-calendar/store";
import { allPages } from "@/lib/tutor-portal/paged";
import { personalZoomLinks } from "@/lib/tutor-portal/zoom-links";
import type { FeedEvent } from "./ics";

const DAY = 86_400_000;
const PAST_DAYS = 14;
const FUTURE_DAYS = 400;
/** A read is written down at most this often: some apps ask every few minutes. */
const NOTE_MS = 15 * 60_000;

export interface TutorOwner {
  id: string;
  role: string;
  clerk_id: string;
}

type Shown = { id: string; title: string; start: string; end: string; link: string | null };

const eventFrom = (s: Shown): FeedEvent => ({
  kind: "timed",
  uid: `tutor-session-${s.id}@karmanprep.com`,
  summary: s.title,
  description: s.link ? `Join: ${s.link}` : null,
  location: s.link,
  start: new Date(s.start),
  end: new Date(s.end),
});

export async function tutorFeedEvents(owner: TutorOwner, now: Date): Promise<FeedEvent[]> {
  return (owner.role === "affiliate_tutor" ? own(owner.id, now) : staff(owner, now)).then((all) =>
    all.filter((s) => Date.parse(s.end) > Date.parse(s.start)).map(eventFrom)
  );
}

async function own(tutorUserId: string, now: Date): Promise<Shown[]> {
  // a plan that has ended empties the calendar, as it does Google's and Outlook's
  if (!(await calendarStore.planActive(tutorUserId))) return [];
  const { sessions, students, zone } = await calendarStore.wanted(tutorUserId, now.getTime());
  return sessions
    .filter((s) => students.has(s.studentId))
    .map((s) => ({ id: s.id, ...eventOf(s, students.get(s.studentId) ?? null, zone) }));
}

async function staff(owner: TutorOwner, now: Date): Promise<Shown[]> {
  const db = createAdminClient() as unknown as SupabaseClient;
  const scope = await fetchTutorScope(owner.clerk_id);
  const from = new Date(now.getTime() - PAST_DAYS * DAY).toISOString();
  const to = new Date(now.getTime() + FUTURE_DAYS * DAY).toISOString();
  type Row = {
    id: string;
    scheduled_start: string;
    scheduled_end: string;
    zoom_join_url: string | null;
  };
  // a list that could not be read to its end is never an emptier calendar
  const read = <T>(page: Parameters<typeof allPages>[0]) => allPages<T>(page, { strict: true });
  const cohorts = new Map(scope.cohorts.map((c) => [c.id, c.name]));
  const [bookings, classes, personal] = await Promise.all([
    read<Row & { student: { first_name: string | null } | { first_name: string | null }[] | null }>(
      (a, b) =>
        db
          .from("bookings")
          .select(
            "id, scheduled_start, scheduled_end, zoom_join_url, student:users!bookings_student_id_fkey ( first_name )"
          )
          .eq("tutor_id", owner.id)
          .is("cohort_id", null)
          .in("status", ["scheduled", "completed"])
          .gte("scheduled_start", from)
          .lte("scheduled_start", to)
          .order("scheduled_start")
          .order("id")
          .range(a, b)
    ),
    cohorts.size
      ? read<Row & { cohort_id: string }>((a, b) =>
          db
            .from("sessions")
            .select("id, cohort_id, scheduled_start, scheduled_end, zoom_join_url")
            .in("cohort_id", [...cohorts.keys()])
            .neq("status", "cancelled")
            .gte("scheduled_start", from)
            .lte("scheduled_start", to)
            .order("scheduled_start")
            .order("id")
            .range(a, b)
        )
      : [],
    personalZoomLinks(db, [owner.id]),
  ]);
  const shown = (r: Row, title: string): Shown => ({
    id: r.id,
    title,
    start: r.scheduled_start,
    end: r.scheduled_end,
    link: withoutRegistrant(r.zoom_join_url) ?? personal.get(owner.id) ?? null,
  });
  return [
    ...bookings.map((b) => {
      const student = Array.isArray(b.student) ? b.student[0] : b.student;
      const first = student?.first_name?.trim().split(/\s+/)[0];
      return shown(b, first ? `SAT with ${first}` : "SAT session");
    }),
    ...classes.map((c) => shown(c, cohorts.get(c.cohort_id) ?? "Class")),
  ];
}

/** Whose app read the link. Apple's name themselves by the system and the part that fetches; anything not known is
 *  "other", and the tutor is told only that a calendar read it. */
export function readerOf(agent: string | null): "apple" | "google" | "microsoft" | "other" {
  const a = agent ?? "";
  if (/dataaccessd|CalendarAgent|calaccessd|^(iOS|macOS|iPadOS|Mac OS X|Mac_OS_X)\b/i.test(a))
    return "apple";
  if (/google/i.test(a)) return "google";
  if (/microsoft|outlook|exchange/i.test(a)) return "microsoft";
  return "other";
}

/** Writes down that the link was read. A failure costs nothing but the note. */
export async function noteRead(token: string, agent: string | null, now: Date): Promise<void> {
  await (createAdminClient() as unknown as SupabaseClient)
    .from("calendar_feed_tokens")
    .update({ fetched_at: now.toISOString(), fetched_by: readerOf(agent) })
    .eq("token", token)
    .or(`fetched_at.is.null,fetched_at.lt.${new Date(now.getTime() - NOTE_MS).toISOString()}`)
    .then(
      () => undefined,
      () => undefined
    );
}
