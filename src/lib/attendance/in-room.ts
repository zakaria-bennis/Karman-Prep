import "server-only";
/* Which classes and workshops a Zoom room is for around a moment, and who a guest in it can be. Used by ./record.ts,
   which keeps what Zoom says. A class meets in its own meeting, else in its tutor's room (zoom-links.ts); a workshop at
   the link the admin gave it. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ZoomMeetingObject } from "@/lib/integrations/zoom/types";
import { isTheirs } from "@/lib/guarantee/seats";
import { personOf, type Guest, type Person } from "./who";

/** A room can be used again another day, so a message counts for what is around its own time only. */
export const AROUND_MS = 60 * 60_000;
/** A tutor may stay in their room from one session to the next, this long. */
export const DAY_MS = 12 * 60 * 60_000;

export interface Meet {
  kind: "class" | "workshop";
  id: string;
  tutorId: string | null;
  cohortId: string | null;
  start: string;
  end: string;
}

/** Whether a link opens this room: its number stands alone in it. */
export const opens = (link: string | null, room: string): boolean =>
  !!link && link.split(/[/?#]/).includes(room);

const read = async <T>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>) => {
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as T[];
};

/** Whose own room it is: by the number in the link they saved, or, for a link with a name in it, by the Zoom account
 *  that hosts it. */
export async function tutorsOfRoom(d: SupabaseClient, room: ZoomMeetingObject): Promise<string[]> {
  type Own = { tutor_user_id: string; zoom_link: string | null };
  const id = String(room.id);
  const [byNumber, byHost] = await Promise.all([
    read<Own>(
      d.from("tutor_settings").select("tutor_user_id, zoom_link").ilike("zoom_link", `%/${id}%`)
    ),
    room.host_id
      ? read<Own>(
          d
            .from("tutor_settings")
            .select("tutor_user_id, zoom_link")
            .eq("zoom_user_id", room.host_id)
        )
      : [],
  ]);
  return [
    ...new Set([
      ...byNumber.filter((l) => opens(l.zoom_link, id)).map((l) => l.tutor_user_id),
      ...byHost.filter((l) => /\/my\/[^/?#]+/.test(l.zoom_link ?? "")).map((l) => l.tutor_user_id),
    ]),
  ];
}

type Class = {
  id: string;
  cohort_id: string;
  tutor_id: string | null;
  scheduled_start: string;
  scheduled_end: string;
  zoom_join_url: string | null;
  zoom_meeting_id: string | null;
};
type Workshop = {
  id: string;
  host_user_id: string | null;
  starts_at: string;
  ends_at: string;
  join_url: string | null;
};

/** The classes and workshops in this room around its time, and the classes of its tutor later that day. */
export async function meetsIn(
  d: SupabaseClient,
  room: string,
  tutors: readonly string[],
  at: number
): Promise<{ around: Meet[]; later: Meet[] }> {
  const [from, soon, day] = [at - AROUND_MS, at + AROUND_MS, at + DAY_MS].map((t) =>
    new Date(t).toISOString()
  );
  const classes = (link: "own" | "tutors") => {
    const q = d
      .from("sessions")
      .select(
        "id, cohort_id, tutor_id, scheduled_start, scheduled_end, zoom_join_url, zoom_meeting_id"
      )
      .not("cohort_id", "is", null)
      .neq("status", "cancelled")
      .gte("scheduled_end", from)
      .lte("scheduled_start", link === "own" ? soon : day);
    return read<Class>(
      link === "own"
        ? q.or(`zoom_meeting_id.eq.${room},zoom_join_url.ilike.%/${room}%`)
        : q
            .in("tutor_id", [...tutors])
            .is("zoom_join_url", null)
            .is("zoom_meeting_id", null)
    );
  };
  const [own, theirs, workshops] = await Promise.all([
    classes("own"),
    tutors.length ? classes("tutors") : [],
    read<Workshop>(
      d
        .from("live_events")
        .select("id, host_user_id, starts_at, ends_at, join_url")
        .eq("kind", "workshop")
        .is("cancelled_at", null)
        .gte("ends_at", from)
        .lte("starts_at", soon)
        .ilike("join_url", `%/${room}%`)
    ),
  ]);
  const of = (c: Class): Meet => ({
    kind: "class",
    id: c.id,
    tutorId: c.tutor_id,
    cohortId: c.cohort_id,
    start: c.scheduled_start,
    end: c.scheduled_end,
  });
  const near = (m: Meet) => Date.parse(m.start) <= at + AROUND_MS;
  const mine = theirs.map(of);
  return {
    around: [
      ...own
        // the link is the way in, when it says another number than the meeting kept beside it
        .filter(
          (c) => opens(c.zoom_join_url, room) || (!c.zoom_join_url && c.zoom_meeting_id === room)
        )
        .map(of),
      ...mine.filter(near),
      ...workshops
        .filter((w) => opens(w.join_url, room))
        .map(
          (w): Meet => ({
            kind: "workshop",
            id: w.id,
            tutorId: w.host_user_id,
            cohortId: null,
            start: w.starts_at,
            end: w.ends_at,
          })
        ),
    ],
    later: mine.filter((m) => !near(m)),
  };
}

/** Everyone whose seat was theirs when each class began, by the class. */
export async function membersOf(
  d: SupabaseClient,
  classes: readonly { id: string; cohortId: string | null; start: string }[]
): Promise<Map<string, string[]>> {
  const cohorts = [...new Set(classes.flatMap((c) => c.cohortId ?? []))];
  const out = new Map<string, string[]>();
  type Seat = { cohort_id: string; user_id: string; joined_at: string; left_at: string | null };
  const seats: Seat[] = [];
  for (let i = 0; i < cohorts.length; i += 50)
    seats.push(
      ...(await read<Seat>(
        d
          .from("cohort_members")
          .select("cohort_id, user_id, joined_at, left_at")
          .in("cohort_id", cohorts.slice(i, i + 50))
          .limit(1000)
      ))
    );
  for (const c of classes)
    out.set(
      c.id,
      seats
        .filter(
          (s) =>
            s.cohort_id === c.cohortId &&
            isTheirs({ joinedAt: s.joined_at, leftAt: s.left_at }, c.start)
        )
        .map((s) => s.user_id)
    );
  return out;
}

const PERSON = "id, email, first_name, last_name";
type User = Omit<Person, "emails" | "zoomId"> & { email: string | null };
/** A name as it is looked for, not as a pattern. */
const exact = (s: string) => s.replace(/[\\%_]/g, "\\$&");

/** A guest who is none of those expected: one of our tutors or admins, or someone who saved a place in one of these
 *  workshops. Only an address, a Zoom account or a whole name will do. */
export async function guestElsewhere(
  d: SupabaseClient,
  guest: Guest,
  workshops: readonly string[]
): Promise<string | null> {
  const email = guest.email?.trim();
  const [first, ...rest] = (guest.user_name ?? "").trim().split(/\s+/);
  const users = () => d.from("users").select(PERSON);
  const [byEmail, byName, byZoom] = await Promise.all([
    email ? read<User>(users().ilike("email", exact(email)).limit(20)) : [],
    first && rest.length
      ? read<User>(
          users()
            .ilike("first_name", exact(first))
            .ilike("last_name", exact(rest.join(" ")))
            .limit(20)
        )
      : [],
    read<{ tutor_user_id: string; zoom_user_id: string | null; zoom_account_email: string | null }>(
      guest.id
        ? d
            .from("tutor_settings")
            .select("tutor_user_id, zoom_user_id, zoom_account_email")
            .eq("zoom_user_id", guest.id)
        : d
            .from("tutor_settings")
            .select("tutor_user_id, zoom_user_id, zoom_account_email")
            .ilike("zoom_account_email", exact(email || "-"))
    ),
  ]);
  // their own Zoom account is theirs alone
  if (byZoom.length) return byZoom.length === 1 ? byZoom[0].tutor_user_id : null;
  const found = [...new Map([...byEmail, ...byName].map((u) => [u.id, u])).values()];
  if (!found.length) return null;
  const ids = found.map((u) => u.id);
  const [staff, saved] = await Promise.all([
    read<{ id: string }>(d.from("users").select("id").in("id", ids).in("role", ["tutor", "admin"])),
    workshops.length
      ? read<{ user_id: string }>(
          d
            .from("live_event_rsvps")
            .select("user_id")
            .in("event_id", [...workshops])
            .in("user_id", ids)
        )
      : [],
  ]);
  const may = new Set([...staff.map((u) => u.id), ...saved.map((r) => r.user_id)]);
  const people = found
    .filter((u) => may.has(u.id))
    .map((u) => ({ ...u, emails: [u.email] }) satisfies Person);
  return personOf(guest, people, false)?.id ?? null;
}
