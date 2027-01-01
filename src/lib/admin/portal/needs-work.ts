import "server-only";
/*
 * The rest of Today's lists (./needs.ts): tutors who owe something, held chat messages,
 * what broke, and who is new. All but the chat have no "settled" of their own in their tables.
 */
import { outcomesOf } from "@/lib/attendance/read";
import { stageOf, type Standing } from "@/lib/apply/rules";
import { troubles } from "@/lib/recordings/read";
import { notTaught, shownStatus } from "@/lib/attendance/rules";
import { questionOf } from "@/lib/chat/extras";
import { questionText } from "@/lib/chat/shared";
import { jobsInTrouble } from "@/lib/observability/jobs";
import { NOTE_HOURS } from "@/lib/tutor-portal/rules";
import { adb, DAY, fullName } from "./db";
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
    must<{ id: string; tutor_id: string; student_id: string; scheduled_end: string }>(
      db
        .from("bookings")
        .select("id, tutor_id, student_id, scheduled_end")
        .is("cohort_id", null)
        .is("status_draft", null)
        .is("recap_sent_at", null)
        .in("status", ["scheduled", "completed"])
        .gte("scheduled_end", new Date(now - LOOK_BACK).toISOString())
        .lt("scheduled_end", new Date(now - NOTE_HOURS * 3_600_000).toISOString())
        .order("scheduled_end", { ascending: false })
        .limit(500)
    ),
    must<{ tutor_user_id: string; student_user_id: string; started_at: string }>(
      db
        .from("tutor_assignments")
        .select("tutor_user_id, student_user_id, started_at")
        .is("ended_at", null)
        .limit(1000)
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
      await must<{ id: string }>(
        db
          .from("users")
          .select("id")
          .in("id", [...new Set(taught.map((t) => t.tutor_user_id))])
          .not("cal_connected_at", "is", null)
          .not("cal_event_type_id", "is", null)
      )
    ).map((u) => u.id)
  );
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
    const names = [...new Set(mine.map((b) => fullName(who.get(b.student_id))))];
    out.push({
      kind: "tutor",
      id: `tutor:${id}`,
      title: fullName(u),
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
      must<Held>(
        db
          .from(t)
          .select(cols)
          .eq("moderation_status", "flagged")
          .order("created_at", { ascending: false })
          .limit(100)
      )
    )
  );
  const who = await peopleBy(
    "id",
    [...room, ...direct].map((m) => m.sender_id)
  );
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
    title: fullName(who.get(m.sender_id)),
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
    must<GivenUp>(
      db
        .from("failed_emails")
        .select(GIVEN_UP)
        .not("given_up_at", "is", null)
        .is("succeeded_at", null)
        .order("given_up_at", { ascending: false })
        .limit(500)
    ),
    must<{
      id: string;
      source: string;
      event_type: string;
      error_message: string | null;
      received_at: string;
    }>(
      db
        .from("webhook_events")
        .select("id, source, event_type, error_message, received_at")
        .not("error_message", "is", null)
        .eq("processed", false)
        .order("received_at", { ascending: false })
        .limit(500)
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
      people: list.map((u) => ({ id: u.id, name: fullName(u), role: u.role, at: u.created_at })),
      all,
    },
  ];
}

/** People who applied to teach and wait for him: a new application, a round that is over, and one whose time has passed
 *  with nothing said about it. One leaves when he takes the next step. */
export async function applications(now = Date.now()): Promise<Need[]> {
  const sent = await must<
    Standing & { id: string; name: string; email: string; submitted_at: string } & Record<
        "country" | "state" | "hours",
        string | null
      >
  >(
    adb()
      .from("tutor_applications")
      .select(
        "id, name, email, status, country, state, hours, submitted_at, call_at, call_held_at, through_at, exam_at, exam_held_at"
      )
      .in("status", ["new", "call", "exam"])
      .order("submitted_at", { ascending: false })
      .limit(100)
  );
  return sent.flatMap((a) => {
    const stage = stageOf(a);
    const over = (at: string | null) => !!at && Date.parse(at) < now;
    const [detail, at] =
      stage === "wait"
        ? ["Applied to teach", a.submitted_at]
        : stage === "booked" && over(a.call_at)
          ? ["Their teaching call was due. Say how it went", a.call_at!]
          : stage === "met"
            ? ["Their teaching call is over. Do they go on?", a.call_held_at!]
            : stage === "through"
              ? ["Goes on. Ask them to the exam", a.through_at!]
              : stage === "sat" && over(a.exam_at)
                ? ["Their exam was due. Say that it is over", a.exam_at!]
                : stage === "done"
                  ? ["Their exam is over. Decide", a.exam_held_at!]
                  : [];
    return detail && at
      ? [
          {
            kind: "apply" as const,
            id: `apply:${a.id}`,
            title: a.name,
            detail,
            at,
            facts: facts([
              ["Teaches from", [a.state, a.country].filter(Boolean).join(", ") || null],
              ["Hours a week", a.hours],
            ]),
            email: a.email,
            page: `/admin/applications/${a.id}`,
          },
        ]
      : [];
  });
}
