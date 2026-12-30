import "server-only";
/*
 * The rest of Today's lists (./needs.ts): failed payments, tutors who owe something, held chat messages,
 * what broke, and who is new. All but the chat have no "settled" of their own in their tables.
 */
import { outcomesOf } from "@/lib/attendance/read";
import { notTaught, shownStatus } from "@/lib/attendance/rules";
import { questionOf } from "@/lib/chat/extras";
import { questionText } from "@/lib/chat/shared";
import { NOTE_HOURS } from "@/lib/tutor-portal/rules";
import { stripeDashboardUrl, stripeTestMode } from "../stripe-link";
import { adb, DAY, fullName } from "./db";
import { LOOK_BACK, day, facts, must, peopleBy, type Person } from "./needs-read";
import type { Need } from "./needs-types";
import { alertKind } from "./today";

/** webhook_events source of an email to a buyer (billing/alerts.ts emailBuyerUntilSent). */
const BUYER_NOTICE = "buyer-notice";
/** Sign-ups show for two days, or until he has seen them. */
const NEW_FOR = 2 * DAY;

/** An alert's subject, without its shouted front ("Cohort PAUSED: …" reads "Cohort paused: …"). */
const plainSubject = (s: string | undefined) =>
  (s ?? "Stripe could not take it")
    .replace(/^[A-Z ]+:\s*/, "")
    .replace(/\b[A-Z]{4,}\b/g, (w) => w.toLowerCase());

/** The alert without the person's name at its end: the row is called by it already. */
const said = (subject: string, person: Parameters<typeof fullName>[0]) => {
  const end = `, ${fullName(person)}`;
  return person && subject.endsWith(end) ? subject.slice(0, -end.length) : subject;
};

/** Payments that failed and cohort seats paused for one (the alerts Stripe's webhook records). */
export async function payments(now: number): Promise<Need[]> {
  const alerts = await must<{
    id: string;
    source: string;
    processed: boolean | null;
    event_type: string;
    received_at: string;
    raw_payload: { subject?: string; lines?: string[] } | null;
  }>(
    adb()
      .from("webhook_events")
      .select("id, source, processed, event_type, received_at, raw_payload")
      .in("source", ["billing-alert", BUYER_NOTICE])
      .gte("received_at", new Date(now - LOOK_BACK).toISOString())
      .order("received_at", { ascending: false })
      .limit(300)
  );
  // a buyer's own email counts only while it has not been sent
  const failed = alerts.filter((a) =>
    a.source === BUYER_NOTICE
      ? !a.processed
      : alertKind(a.event_type, a.raw_payload?.subject ?? "") === "failed"
  );
  const emailOf = (lines: string[]) => /[^\s@:,]+@[^\s@,]+\.[a-z]+/i.exec(lines.join("\n"))?.[0];
  const emails = failed.flatMap((a) => emailOf(a.raw_payload?.lines ?? []) ?? []);
  const who = emails.length
    ? await must<{ id: string; email: string } & Parameters<typeof fullName>[0]>(
        adb().from("users").select("id, email, first_name, last_name").in("email", emails)
      )
    : [];
  return failed.map((a) => {
    const lines = a.raw_payload?.lines ?? [];
    const subject = plainSubject(a.raw_payload?.subject);
    const email = emailOf(lines) ?? null;
    const person = who.find((u) => u.email.toLowerCase() === email?.toLowerCase());
    const stripeId = /\b(?:cus|sub|in|pi|ch)_[A-Za-z0-9_]{6,}/.exec(lines.join("\n"))?.[0];
    return {
      kind: "payment",
      id: `payment:${a.id}`,
      title: person ? fullName(person) : "A payment failed",
      detail: said(a.source === BUYER_NOTICE ? `Email not sent: ${subject}` : subject, person),
      at: a.received_at,
      late: true,
      // their email and Stripe's id are the buttons beside it
      lines: lines.filter((l) => l !== email && l !== stripeId),
      email,
      stripe: stripeId ? stripeDashboardUrl(stripeId, stripeTestMode()) : null,
      person: person?.id ?? null,
    };
  });
}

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

const EMAIL_WORDS: Record<string, string> = {
  booking_confirmation: "a booking",
  booking_cancellation: "a canceled session",
  booking_reschedule: "a moved session",
};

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

export async function broken(now: number): Promise<Need[]> {
  const db = adb();
  const since = new Date(now - LOOK_BACK).toISOString();
  const [emails, hooks] = await Promise.all([
    must<{ id: string; kind: string; last_error: string | null; given_up_at: string }>(
      db
        .from("failed_emails")
        .select("id, kind, last_error, given_up_at")
        .not("given_up_at", "is", null)
        .is("succeeded_at", null)
        .gte("given_up_at", since)
        .limit(100)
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
        .gte("received_at", since)
        .limit(100)
    ),
  ]);
  return [
    ...emails.map((e) => ({
      kind: "broken" as const,
      id: `broken:email-${e.id}`,
      title: "An email was not sent",
      detail: `About ${EMAIL_WORDS[e.kind] ?? e.kind}`,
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

/** People who sent an application to teach and have no answer yet. One leaves when he decides on it. */
export async function applications(): Promise<Need[]> {
  const sent = await must<{
    id: string;
    name: string;
    email: string;
    occupation: string | null;
    subjects: string | null;
    sat_score: number | null;
    submitted_at: string;
  }>(
    adb()
      .from("tutor_applications")
      .select("id, name, email, occupation, subjects, sat_score, submitted_at")
      .eq("status", "new")
      .order("submitted_at", { ascending: false })
      .limit(100)
  );
  return sent.map((a) => ({
    kind: "apply",
    id: `apply:${a.id}`,
    title: a.name,
    detail: "Applied to teach, with a video",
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
