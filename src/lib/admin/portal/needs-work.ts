import "server-only";
/*
 * The rest of Today's lists (./needs.ts): tutors who owe something, held chat messages,
 * what broke, and who is new. All but the chat have no "settled" of their own in their tables.
 */
import { outcomesOf } from "@/lib/attendance/read";
import { troubles } from "@/lib/recordings/read";
import { notTaught, shownStatus } from "@/lib/attendance/rules";
import { questionOf } from "@/lib/chat/extras";
import { questionText } from "@/lib/chat/shared";
import { readAllCounted, readByIds } from "@/lib/db/read-all";
import { jobsInTrouble } from "@/lib/observability/jobs";
import { NOTE_HOURS } from "@/lib/tutor-portal/rules";
import { adb, DAY, fullName, namesApart } from "./db";
import { GIVEN_UP, whoAndWhat, type GivenUp } from "./failed-emails";
import { LOOK_BACK, day, facts, must, peopleBy, type Person } from "./needs-read";
import type { Need } from "./needs-types";

/** Sign-ups show for two days, or until he has seen them. */
const NEW_FOR = 2 * DAY;

/** Tutors with a finished session they have not written up (it is due to the parents within a day, and
 *  their pay waits on it), and tutors with students who cannot be booked yet. */
export async function tutors(now: number): Promise<Need[]> {
  const db = adb();
  const [ended, taught] = await Promise.all([
    readAllCounted<{ id: string; tutor_id: string; student_id: string; scheduled_end: string }>(
      (from, to, count) =>
        db
          .from("bookings")
          .select("id, tutor_id, student_id, scheduled_end", count)
          .is("cohort_id", null)
          .is("status_draft", null)
          .is("recap_sent_at", null)
          .in("status", ["scheduled", "completed"])
          .gte("scheduled_end", new Date(now - LOOK_BACK).toISOString())
          .lt("scheduled_end", new Date(now - NOTE_HOURS * 3_600_000).toISOString())
          .order("scheduled_end", { ascending: false })
          .order("id")
          .range(from, to)
    ),
    readAllCounted<{ tutor_user_id: string; student_user_id: string; started_at: string }>(
      (from, to, count) =>
        db
          .from("tutor_assignments")
          .select("tutor_user_id, student_user_id, started_at", count)
          .is("ended_at", null)
          .order("id")
          .range(from, to)
    ),
  ]);
  const outcomes = await outcomesOf(
    db,
    ended.map((b) => b.id)
  );
  const late = ended.filter((b) => !notTaught(shownStatus("scheduled", outcomes.get(b.id))));
  const who = await peopleBy("id", [
    ...late.flatMap((b) => [b.tutor_id, b.student_id]),
    ...taught.map((t) => t.tutor_user_id),
  ]);
  const ready = new Set(
    (
      await readByIds([...new Set(taught.map((t) => t.tutor_user_id))], (some) =>
        must<{ id: string }>(
          db
            .from("users")
            .select("id")
            .in("id", some)
            .not("cal_connected_at", "is", null)
            .not("cal_event_type_id", "is", null)
        )
      )
    ).map((u) => u.id)
  );
  const called = namesApart(who.values());
  const out: Need[] = [];
  for (const id of new Set([
    ...late.map((b) => b.tutor_id),
    ...taught.map((t) => t.tutor_user_id),
  ])) {
    const u = who.get(id);
    if (!u || u.role !== "tutor") continue;
    const mine = late.filter((b) => b.tutor_id === id);
    const students = taught.filter((t) => t.tutor_user_id === id);
    const unbookable = students.length > 0 && !ready.has(id);
    if (!mine.length && !unbookable) continue;
    const names = [...new Set(mine.map((b) => called.get(b.student_id) ?? "Someone"))];
    out.push({
      kind: "tutor",
      id: `tutor:${id}`,
      title: called.get(id) ?? fullName(u),
      detail: mine.length
        ? `${mine.length === 1 ? "A session" : `${mine.length} sessions`} not written up`
        : "Calendar not connected",
      // when the newest one came due: one that comes due after he marked it done brings the tutor back
      at: mine[0]
        ? new Date(Date.parse(mine[0].scheduled_end) + NOTE_HOURS * 3_600_000).toISOString()
        : students.map((s) => s.started_at).sort()[students.length - 1],
      facts: facts([
        [
          "Not written up",
          mine.length ? `${mine.length}, with ${names.slice(0, 3).join(", ")}` : null,
        ],
        ["Last one", mine[0] ? day(mine[0].scheduled_end) : null],
        ["Calendar", unbookable ? "Not connected, so nobody can book them" : null],
        ["Students", students.length || null],
      ]),
      email: u.email,
      person: id,
    });
  }
  return out;
}

export async function chats(): Promise<Need[]> {
  const db = adb();
  const cols =
    "id, sender_id, content, question, media_urls, ai_flag_reason, keyword_flagged, created_at";
  type Held = {
    id: string;
    sender_id: string;
    content: string | null;
    question: unknown;
    media_urls: string[] | null;
    ai_flag_reason: string | null;
    keyword_flagged: boolean;
    created_at: string;
  };
  const [room, direct] = await Promise.all(
    (["chat_messages", "direct_messages"] as const).map((t) =>
      readAllCounted<Held>((from, to, count) =>
        db
          .from(t)
          .select(cols, count)
          .eq("moderation_status", "flagged")
          .order("id")
          .range(from, to)
      )
    )
  );
  const who = await peopleBy(
    "id",
    [...room, ...direct].map((m) => m.sender_id)
  );
  const names = namesApart(who.values());
  /** All that letting it through would show: its words, the question sent with it, that it has a picture. */
  const all = (m: Held) => {
    const q = questionOf(m.question);
    const words = [m.content, q && questionText(q)].filter(Boolean);
    if (words.length && m.media_urls?.length)
      words.push("[A picture came with this message: see it under All held messages]");
    return words.join("\n");
  };
  const item = (from: "chat" | "dm") => (m: Held) => ({
    kind: "chat" as const,
    id: `chat:${m.id}`,
    title: names.get(m.sender_id) ?? "Someone",
    detail: from === "chat" ? "Held in a class chat" : "Held in a direct message",
    at: m.created_at,
    from,
    messageId: m.id,
    said: all(m),
    why: m.ai_flag_reason ?? (m.keyword_flagged ? "A word on the list" : null),
  });
  return [...room.map(item("chat")), ...direct.map(item("dm"))];
}

/** Who a webhook is from, as he knows them. */
const SENDER: Record<string, string> = {
  cal: "The booking calendar",
  stripe: "Stripe",
  zoom: "Zoom",
};
/** "BOOKING_RESCHEDULED", "invoice.paid": "Booking rescheduled", "Invoice paid". */
const asWords = (type: string) => {
  const w = type.replace(/[._-]+/g, " ").toLowerCase();
  return w.charAt(0).toUpperCase() + w.slice(1);
};

export async function broken(): Promise<Need[]> {
  const db = adb();
  const [emails, hooks, jobs] = await Promise.all([
    readAllCounted<GivenUp>((from, to, count) =>
      db
        .from("failed_emails")
        .select(GIVEN_UP, count)
        .not("given_up_at", "is", null)
        .is("succeeded_at", null)
        .order("id")
        .range(from, to)
    ),
    readAllCounted<{
      id: string;
      source: string;
      event_type: string;
      error_message: string | null;
      received_at: string;
    }>((from, to, count) =>
      db
        .from("webhook_events")
        .select("id, source, event_type, error_message, received_at", count)
        .not("error_message", "is", null)
        .eq("processed", false)
        .order("id")
        .range(from, to)
    ),
    jobsInTrouble(),
  ]);
  return [
    ...jobs.map((j) => ({
      kind: "broken" as const,
      id: `broken:job-${j.id}`,
      title: `A background job ${j.state === "late" ? "stopped running" : "is failing"}`,
      detail: j.name,
      at: j.at,
      late: true,
      said: j.said,
      page: "/admin/settings#jobs",
    })),
    ...emails.map((e) => ({
      kind: "broken" as const,
      id: `broken:email-${e.id}`,
      title: "An email was not sent",
      detail: whoAndWhat(e),
      emailId: e.id,
      at: e.given_up_at,
      late: true,
      said: e.last_error ?? "No reason was kept.",
      page: "/admin/settings#health",
    })),
    ...hooks.map((h) => ({
      kind: "broken" as const,
      id: `broken:hook-${h.id}`,
      title: `${SENDER[h.source] ?? h.source} sent something that failed`,
      detail: asWords(h.event_type),
      at: h.received_at,
      late: true,
      said: h.error_message ?? "No reason was kept.",
      page: "/admin/settings#health",
    })),
  ];
}

/** Session recordings that could not be copied or deleted (src/lib/recordings); each is tried again every hour. */
export async function recordings(): Promise<Need[]> {
  return (await troubles(adb())).map((t) => ({
    kind: "broken",
    id: `broken:recording-${t.id}`,
    title: t.who ? `${t.who}'s session recording` : "A class recording",
    detail: t.said,
    at: t.at,
    late: false,
    said: t.said,
    page: t.studentId ? `/admin/people/${t.studentId}` : "/admin/settings#health",
    pageWord: t.studentId ? "Their page" : undefined,
  }));
}

const MOST_NEW = 40;

/** Everyone who joined since he last looked, as one row. */
export async function newPeople(now: number, seen: string | undefined): Promise<Need[]> {
  const since = [new Date(now - NEW_FOR).toISOString(), seen ?? ""].sort()[1];
  const { data, count, error } = await adb()
    .from("users")
    .select("id, clerk_id, first_name, last_name, email, role, created_at", { count: "exact" })
    .gt("created_at", since)
    .order("created_at", { ascending: false })
    .limit(MOST_NEW);
  if (error) throw new Error(error.message);
  const list = (data ?? []) as Array<Person & { created_at: string }>;
  if (!list.length) return [];
  const all = count ?? list.length;
  const names = namesApart(list);
  return [
    {
      kind: "people",
      id: "people:new",
      title: all === 1 ? fullName(list[0]) : `${all} new people`,
      detail:
        all === 1
          ? `New ${list[0].role.replace("_", " ")}`
          : list
              .slice(0, 3)
              .map((u) => u.first_name ?? u.email ?? "Someone")
              .join(", ") + (all > 3 ? " and more" : ""),
      at: list[0].created_at,
      people: list.map((u) => ({
        id: u.id,
        name: names.get(u.id) ?? fullName(u),
        role: u.role,
        at: u.created_at,
      })),
      all,
    },
  ];
}

/** People who sent an application to teach and have no answer yet. One leaves when he decides on it. */
export async function applications(): Promise<Need[]> {
  const sent = await readAllCounted<{
    id: string;
    name: string;
    email: string;
    occupation: string | null;
    subjects: string | null;
    sat_score: number | null;
    submitted_at: string;
  }>((from, to, count) =>
    adb()
      .from("tutor_applications")
      .select("id, name, email, occupation, subjects, sat_score, submitted_at", count)
      .eq("status", "new")
      .order("id")
      .range(from, to)
  );
  return sent.map((a) => ({
    kind: "apply",
    id: `apply:${a.id}`,
    title: a.name,
    detail: "Applied to teach",
    at: a.submitted_at,
    facts: facts([
      ["Now", a.occupation],
      ["Wants to teach", a.subjects],
      ["SAT score", a.sat_score],
    ]),
    email: a.email,
    page: `/admin/applications/${a.id}`,
  }));
}
