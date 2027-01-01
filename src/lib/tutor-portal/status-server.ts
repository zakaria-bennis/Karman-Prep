// Drafting and sending a status after a Private session (founder, 2026-11-30). The caller has
// checked the tutor owns the booking (ownsBooking).
//
// Drafted from what the portal knows: the last exam, what is weak and what is improving, the questions gone through, homework done and set, the next booking, and the
// session's transcript, which alone says what was taught, when there is one (./status.ts, ./status-facts.ts). With a key
// configured (src/lib/ai/host.ts) the summary is written from the same facts in the founder's way (./status-ai.ts);
// with none, the draft comes from that structured data alone and costs nothing. When the session ended on the tutor's connected Zoom and no transcript is kept
// yet, it is fetched first (./zoom.ts).
//
// The draft is kept on the booking (bookings.status_pending) as soon as it is written, so the
// model is asked once, a refresh shows the same words, and the tutor's edits survive. Once the
// session's transcript is kept, the hourly job writes the draft (draftForBooking, from
// ./zoom-catch-up.ts), so it waits for the tutor to review. A kept draft is
// written again only when asked (Write again) or when a transcript arrives for a draft made
// without one; never over the tutor's own edits. One that has gone out shows the words that went.
//
// Homework is chosen for the tutor to confirm (./homework-rec.ts): from what was taught and the
// student's last 7 days in the portal; with a key, the model may choose among those candidates
// only.
//
// Sent, as the tutor chooses:
//   portal   always: the parent portal's notes and the parent's daily email (parent_session_notes,
//            tutor_notes), and the session's own record (bookings.status_draft)
//   chat     a message in the tutor's chat with each linked parent (tutor_parent_messages)
//   email    from Karman's mail sender, with the tutor's address as reply-to
//   linked   from the tutor's own linked Gmail or Outlook (./links.ts)
import "server-only";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { computePayout } from "@/lib/payouts/compute-amount";
import { EMAIL_ON } from "@/lib/integrations/resend/client";
import { livedZone } from "@/lib/mail/session-at";
import { taughtIn } from "@/lib/student-memory/store";
import { holdPay } from "@/lib/attendance/decide";
import { outcomesOf } from "@/lib/attendance/read";
import { notTaught, shownStatus } from "@/lib/attendance/rules";
import { createAdminClient } from "@/lib/supabase/server";
import { tutorById, type TutorCaller } from "./access";
import { askJson } from "@/lib/ai/ask-json";
import { personOf } from "@/lib/ai/names";
import { withoutNames } from "@/lib/student-memory/session";
import { choosePicks, keptPicks, homeworkCandidates, type Pick } from "./homework-rec";
import { linkReady, zoomOpenTo } from "./links";
import { whyNone, zoomGap, type NoTranscript } from "./no-transcript";
import type { ZoomFacts } from "./zoom-setup";
import { draftStatus, skillsNamed, type Status, type StatusInput } from "./status";
import { writeStatus } from "./status-ai";
import { statusFacts } from "./status-facts";
import {
  inboxesOf,
  keepMissed,
  mailMissed,
  mailStatus,
  missedEmails,
  type Inbox,
  type MailWay,
} from "./status-mail";
import { dueFor } from "./tasks";
import { loadStudentView } from "./student";
import { transcriptGlance } from "./transcript";
import { pullZoomTranscript } from "./zoom";

const db = () => createAdminClient() as unknown as SupabaseClient;

export type Channel = "portal" | "chat" | "email" | "linked";

export interface StatusDraft extends Status {
  bookingId: string;
  first: string;
  studentClerkId: string;
  /** The parents' addresses, for "Open in my email app" and email. */
  to: string[];
  /** Ways it can go out from here. */
  can: { chat: boolean; email: boolean; linked: "google" | "microsoft" | null };
  /** "Link your email" can be offered on this server (the app is registered). */
  linkReady: { google: boolean; microsoft: boolean };
  /** Homework chosen for the tutor to confirm, each with its one-line reason. */
  picks: Pick[];
  /** Other real candidates, for "Change". */
  others: Pick[];
  /** Homework already overdue, which leaves room for fewer new sets. */
  overdue: number;
  /** Homework set and not yet done. */
  open: number;
  /** When the session ended (ISO). */
  ended: string;
  /** The next session with this student (ISO): homework is due that day. */
  nextAt: string | null;
  /** The kept transcript, word for word (private to the tutor and admins). */
  notes: { source: string; body: string; lines: number; speakers: string[] } | null;
  /** Why there is no transcript, or null when there is one. */
  why: NoTranscript | null;
  /** The tutor's own Zoom is connected; a Fireflies key is saved. */
  zoom: boolean;
  fireflies: boolean;
  /** A transcript was used. */
  fromTranscript: boolean;
  /** The summary was written by the model, from the facts and any transcript. */
  polished: boolean;
  alreadySent: boolean;
  /** Where it went, once sent; absent when that was not kept. */
  sentTo?: Channel[];
  /** Once sent: the parents' addresses its email did not reach. Null: that could not be checked. */
  missed: string[] | null;
  /** The tutor has edited this draft; their words are kept. */
  edited: boolean;
}

/** What is kept on the booking while the status waits to be sent. */
export type Kept = {
  subject: string;
  text: string;
  picks: string[];
  polished: boolean;
  fromTranscript: boolean;
  by: "auto" | "tutor";
};
const NOT_SENT = "recap_email_sent.is.null,recap_email_sent.eq.false";

type Booking = { studentId: string; start: string; end: string; minutes: number };

async function parentsOf(studentUserId: string) {
  const { data } = await db()
    .from("parent_student_links")
    .select("parent:users!parent_student_links_parent_user_id_fkey(id, email, time_zone)")
    .eq("student_user_id", studentUserId);
  type P = { id: string; email: string | null; time_zone: string | null };
  type Row = { parent: P | P[] | null };
  return ((data ?? []) as Row[]).flatMap((r) =>
    Array.isArray(r.parent) ? r.parent : r.parent ? [r.parent] : []
  );
}

/** Where a sent status went. */
async function wentTo(bookingId: string): Promise<Channel[] | undefined> {
  const { data } = await db()
    .from("status_email_log")
    .select("channels_used")
    .eq("booking_id", bookingId)
    .neq("status", "failed")
    .order("sent_at", { ascending: false })
    .limit(1);
  return ((data ?? []) as { channels_used: Channel[] }[])[0]?.channels_used;
}

export async function buildStatusDraft(
  caller: TutorCaller,
  bookingId: string,
  booking: Booking,
  reviewed: number,
  /** `fresh`: write it again. `kept`: what is kept now stands, whoever wrote it. `again`: one the AI could
   *  not write is tried again. `viewing`: an admin only looks, so nothing is fetched, written by the AI or saved. */
  opts: { fresh?: boolean; kept?: boolean; again?: boolean; viewing?: boolean } = {}
): Promise<StatusDraft | null> {
  const d = db();
  // a session that ended on the tutor's connected Zoom: fetch its transcript first
  if (Date.parse(booking.end) <= Date.now() && !opts.kept && !opts.viewing)
    await pullZoomTranscript(caller.userId, bookingId, booking).catch(() => false);
  const [{ data: student }, parents, transcriptRows, settings, state] = await Promise.all([
    d
      .from("users")
      .select("clerk_id, first_name, time_zone")
      .eq("id", booking.studentId)
      .maybeSingle(),
    parentsOf(booking.studentId),
    d
      .from("session_transcripts")
      .select("id, body, source")
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: false })
      .limit(1),
    d
      .from("tutor_settings")
      .select("mail_provider, zoom_connected_at, zoom_lost_at, zoom_check, fireflies_key_enc")
      .eq("tutor_user_id", caller.userId)
      .maybeSingle(),
    d
      .from("bookings")
      .select("recap_email_sent, status_draft, status_pending, status_pending_at")
      .eq("id", bookingId)
      .maybeSingle(),
  ]);
  const s = student as {
    clerk_id: string;
    first_name: string | null;
    time_zone: string | null;
  } | null;
  if (!s) return null;
  const view = await loadStudentView(caller, s.clerk_id);
  if (!view) return null;
  const first = s.first_name?.trim() || view.first;
  const zones = [...new Set(parents.flatMap((p) => livedZone(p.time_zone) ?? []))];
  const family = zones[0] ?? livedZone(s.time_zone);
  const zone = family ?? caller.zone;
  const kept =
    ((transcriptRows.data ?? []) as { id: string; body: string; source: string }[])[0] ?? null;
  const transcript = kept?.body ?? null;
  const st = state.data as {
    recap_email_sent: boolean | null;
    status_draft: { student_performance_progress?: string } | null;
    status_pending: Kept | null;
    status_pending_at: string | null;
  } | null;
  const stored = st?.status_pending ?? null;
  // one that went out is never written again: it shows what the parents were sent
  const sent = !!st?.recap_email_sent;
  const sentTo = sent ? await wentTo(bookingId) : undefined;
  const went = sent ? st?.status_draft?.student_performance_progress : undefined;
  // the kept draft stands unless asked to write again, or a transcript has come since it was made.
  const stands =
    stored &&
    (sent ||
      opts.kept ||
      (!opts.fresh &&
        (stored.by === "tutor" ||
          !transcript ||
          (stored.fromTranscript && (stored.polished || !opts.again)))));
  const reuse = stands ? stored : null;

  // what was taught comes from the transcript alone (founder, 2026-12-30): what was read in it, else the skills
  // it names. With none, nothing is said of it: never the plan, and never what was ticked in session mode,
  // which still chooses the homework
  const marked = view.plan.filter((p) => p.covered).map((p) => p.skill);
  const named = transcript ? skillsNamed(transcript) : [];
  const heard = kept && !reuse ? await taughtIn(booking.studentId, kept.id) : [];
  const covered = heard.length > 0 ? heard : named;
  const openHomework = view.homework.filter((h) => h.state !== "done");
  // homework: what was taught, and the last 7 days in the portal
  const week = (view.student.sittings ?? [])
    .filter((x) => x.day >= view.student.days - 6)
    .flatMap((x) => x.asked.map((q) => ({ skill: q.skill, right: q.right, seconds: q.seconds })));
  const candidates = homeworkCandidates({
    taught: covered.length > 0 ? covered : marked,
    week,
    costly: view.exam?.costly ?? [],
    open: openHomework.map((h) => h.title),
  });
  const overdue = openHomework.filter((h) => h.state === "late").length;
  const picks = reuse
    ? keptPicks(candidates, reuse.picks)
    : choosePicks(
        candidates,
        overdue,
        sent || opts.viewing
          ? null
          : await modelChoice(candidates, first, view.name, caller.name, transcript)
      );
  const input: StatusInput = {
    first,
    name: view.name,
    tutorName: caller.name,
    start: booking.start,
    end: booking.end,
    zone,
    zoneNamed: !family || zones.length > 1,
    covered,
    // told to the model alone, and only with a transcript to look for them in
    planned:
      transcript && covered.length === 0 ? view.plan.map((p) => p.skill).slice(0, 3) : undefined,
    reviewed,
    facts: statusFacts(view),
    homework: picks.map((p) => p.skill),
    due: dueFor(view.next?.at ?? null, Date.now()),
    next: view.next
      ? {
          start: view.next.at,
          end: new Date(Date.parse(view.next.at) + booking.minutes * 60_000).toISOString(),
        }
      : null,
  };
  const draft = draftStatus(input);
  const written = reuse || sent || opts.viewing ? null : await writeStatus(input, transcript);
  // the tutor's words, or the AI's earlier ones: a plain draft never takes their place
  if (
    !reuse &&
    !written &&
    stored &&
    (stored.by === "tutor" || (stored.polished && stored.fromTranscript))
  )
    return buildStatusDraft(caller, bookingId, booking, reviewed, {
      kept: true,
      viewing: opts.viewing,
    });
  if (!reuse && !sent && !opts.viewing) {
    const fresh: Kept = {
      subject: draft.subject,
      text: written?.text ?? draft.text,
      picks: picks.map((p) => p.skill),
      polished: !!written,
      fromTranscript: !!transcript,
      by: "auto",
    };
    // written over what was kept when this began, and nothing newer: the tutor may have typed meanwhile
    const save = d
      .from("bookings")
      .update({ status_pending: fresh, status_pending_at: new Date().toISOString() })
      .eq("id", bookingId)
      .or(NOT_SENT);
    const { data: saved, error } = await (
      st?.status_pending_at
        ? save.eq("status_pending_at", st.status_pending_at)
        : save.is("status_pending_at", null)
    ).select("id");
    if (!error && saved?.length === 0 && !opts.kept)
      return buildStatusDraft(caller, bookingId, booking, reviewed, { kept: true });
  }
  const mine = settings.data as {
    mail_provider: "google" | "microsoft" | null;
    zoom_connected_at: string | null;
    zoom_lost_at: string | null;
    zoom_check: ZoomFacts | null;
    fireflies_key_enc: string | null;
  } | null;
  const provider = mine?.mail_provider ?? null;

  return {
    ...draft,
    subject: reuse?.subject ?? draft.subject,
    text: went ?? reuse?.text ?? written?.text ?? draft.text,
    bookingId,
    first,
    studentClerkId: s.clerk_id,
    to: inboxesOf(parents).map((x) => x.email),
    can: {
      chat: parents.length > 0,
      email: EMAIL_ON && parents.some((p) => p.email),
      linked: provider && linkReady(provider) && parents.some((p) => p.email) ? provider : null,
    },
    linkReady: { google: linkReady("google"), microsoft: linkReady("microsoft") },
    picks,
    others: candidates.filter((c) => !picks.includes(c)),
    overdue,
    open: openHomework.length,
    ended: booking.end,
    nextAt: view.next?.at ?? null,
    notes: kept ? { source: kept.source, body: kept.body, ...transcriptGlance(kept.body) } : null,
    why: transcript ? null : whyNone(zoomGap(mine, zoomOpenTo("staff")), booking.end, Date.now()),
    zoom: !!mine?.zoom_connected_at,
    fireflies: !!mine?.fireflies_key_enc,
    fromTranscript: reuse ? reuse.fromTranscript : !!transcript,
    polished: reuse ? reuse.polished : !!written,
    alreadySent: sent,
    sentTo,
    missed: sent ? await missedEmails(d, bookingId, inboxesOf(parents)) : [],
    edited: reuse?.by === "tutor",
  };
}

/** Keeps the tutor's edits to a draft not yet sent, so they survive a refresh. */
export async function keepEdits(
  bookingId: string,
  edit: { subject: string; text: string; picks?: readonly string[] }
): Promise<boolean> {
  const d = db();
  const { data } = await d
    .from("bookings")
    .select("recap_email_sent, status_pending")
    .eq("id", bookingId)
    .maybeSingle();
  const row = data as { recap_email_sent: boolean | null; status_pending: Kept | null } | null;
  if (!row || row.recap_email_sent) return false;
  const was = row.status_pending;
  const kept: Kept = {
    subject: edit.subject,
    text: edit.text,
    picks: edit.picks ? [...edit.picks] : (was?.picks ?? []),
    polished: was?.polished ?? false,
    fromTranscript: was?.fromTranscript ?? false,
    by: "tutor",
  };
  const { error } = await d
    .from("bookings")
    .update({ status_pending: kept, status_pending_at: new Date().toISOString() })
    .eq("id", bookingId)
    .or(NOT_SENT);
  return !error;
}

/** Writes and keeps the draft for a session with no one signed in: the hourly job, once its
 *  transcript is kept. Never sends. Answers whether a draft is kept now. */
export async function draftForBooking(tutorUserId: string, bookingId: string): Promise<boolean> {
  const caller = await tutorById(tutorUserId);
  if (!caller) return false;
  const { data } = await db()
    .from("bookings")
    .select("tutor_id, student_id, scheduled_start, scheduled_end, duration_minutes, status")
    .eq("id", bookingId)
    .maybeSingle();
  const b = data as {
    tutor_id: string;
    student_id: string;
    scheduled_start: string;
    scheduled_end: string;
    duration_minutes: number | null;
    status: string | null;
  } | null;
  if (!b || b.tutor_id !== tutorUserId) return false;
  const outcome = (await outcomesOf(db(), [bookingId])).get(bookingId);
  if (notTaught(shownStatus(b.status ?? "scheduled", outcome))) return false;
  const draft = await buildStatusDraft(
    caller,
    bookingId,
    {
      studentId: b.student_id,
      start: b.scheduled_start,
      end: b.scheduled_end,
      minutes: b.duration_minutes ?? 60,
    },
    0,
    { again: true }
  );
  return !!draft;
}

/** With a key: the model picks among the real candidates, by number only; anything else is
 *  ignored (./homework-rec.ts choosePicks). Null with no key or fewer than two candidates. */
async function modelChoice(
  candidates: readonly Pick[],
  first: string,
  name: string,
  tutorName: string,
  transcript: string | null
): Promise<number[] | null> {
  // only with a transcript to read: without one the rules' order stands, and nothing is spent
  if (candidates.length < 2 || !transcript) return null;
  // what is sent names nobody: the student is S1, the tutor is "Tutor"
  const said = withoutNames(transcript, {
    tutor: personOf(tutorName),
    students: [{ first, last: personOf(name).last }],
  });
  const answer = await askJson({
    job: "homework",
    schema: z.object({ picks: z.array(z.number()) }),
    shape: '{"picks":[0,2]}',
    system: [
      "Choose up to three homework practice sets for S1, an SAT student, after a tutoring session. Choose only from the numbered list, by number. Prefer what was taught and is still being missed.",
    ],
    messages: [
      {
        role: "user",
        content: [
          candidates.map((c, i) => `${i}. ${c.skill}: ${c.why}`).join("\n"),
          `\nThe end of the session's transcript:\n${said.slice(-20_000)}`,
        ].join("\n"),
      },
    ],
    effort: "low",
    maxTokens: 4000,
    timeoutMs: 25_000,
  });
  return answer?.picks ?? null;
}

/** The status again, to the one parent its email did not reach. */
export const sendMissed = async (
  caller: TutorCaller,
  bookingId: string,
  studentId: string,
  email: string
) => mailMissed(db(), caller, bookingId, inboxesOf(await parentsOf(studentId)), email);

export async function sendStatus(
  caller: TutorCaller,
  bookingId: string,
  booking: Booking,
  status: Status,
  via: readonly Channel[]
): Promise<{ ok: true; sent: Channel[]; missed?: string[] } | { ok: false; error: string }> {
  const d = db();
  const { data: state } = await d
    .from("bookings")
    .select("recap_email_sent, session_id, status, tutor_id")
    .eq("id", bookingId)
    .maybeSingle();
  const st = state as {
    recap_email_sent: boolean | null;
    session_id: string | null;
    status: string | null;
    tutor_id: string | null;
  } | null;
  if (!st) return { ok: false, error: "That session wasn't found." };
  if (st.recap_email_sent) return { ok: false, error: "This session's status already went out." };
  // a status makes the session payable: only for one that took place and has its pay record
  const outcome = (await outcomesOf(d, [bookingId])).get(bookingId);
  if (notTaught(shownStatus(st.status ?? "scheduled", outcome)))
    return { ok: false, error: "This session wasn't held, so it has no status." };

  // Claim the send before anything goes out: only one press, tab or retry gets past here, so a
  // parent never receives two copies. Every early return below hands the claim back.
  const { data: claim } = await d
    .from("bookings")
    .update({ recap_email_sent: true })
    .eq("id", bookingId)
    .or("recap_email_sent.is.null,recap_email_sent.eq.false")
    .select("id");
  if ((claim ?? []).length === 0)
    return { ok: false, error: "This session's status already went out." };
  const release = async (error: string) => {
    await d.from("bookings").update({ recap_email_sent: false }).eq("id", bookingId);
    return { ok: false as const, error };
  };

  // booking a Private session makes no pay record, so the first status makes it
  if (!st.session_id) {
    const made = crypto.randomUUID();
    const { error: payError } = await d.from("sessions").insert({
      id: made,
      tutor_id: st.tutor_id ?? caller.userId,
      scheduled_start: booking.start,
      scheduled_end: booking.end,
      status: "completed",
    });
    if (payError) return release("This session's pay record wasn't made. Try again.");
    // attached only if the booking has none: a session never ends up with two payable records
    const { data: claimed } = await d
      .from("bookings")
      .update({ session_id: made })
      .eq("id", bookingId)
      .is("session_id", null)
      .select("id");
    if ((claimed ?? []).length === 0) {
      await d.from("sessions").delete().eq("id", made);
      return release("This session's status already went out.");
    }
    st.session_id = made;
  }
  const now = new Date().toISOString();
  const tutorId = st.tutor_id ?? caller.userId;
  const [parents, rate] = await Promise.all([
    parentsOf(booking.studentId),
    // the session's own tutor's rate, even when an admin sends it for them
    d.from("users").select("hourly_rate").eq("id", tutorId).maybeSingle(),
  ]);
  const body = `${status.subject}\n\n${status.text}`;

  // email first: if the parents' email was asked for and can't go out, nothing goes out, the send
  // is handed back, and the tutor can press Send again. A failed email never counts as sent.
  const inboxes = inboxesOf(parents);
  const to = inboxes.map((x) => x.email);
  const ways: MailWay[] = [
    ...(via.includes("linked") ? (["linked"] as const) : []),
    ...(via.includes("email") && EMAIL_ON ? (["email"] as const) : []),
  ];
  const wantsEmail = to.length > 0 && ways.length > 0;
  let emailStatus = "skipped";
  let messageId: string | null = null;
  let emailError: string | null = null;
  const mailed: Channel[] = [];
  // each parent gets their own email; `left` are the ones it has not gone to yet
  let left = inboxes;
  for (const way of ways) {
    const missed: Inbox[] = [];
    for (const inbox of left) {
      const went = await mailStatus(d, caller, bookingId, inbox, status, way);
      if (went.ok) messageId ??= went.id;
      else {
        emailError = went.error;
        missed.push(inbox);
      }
    }
    if (missed.length < left.length) {
      mailed.push(way);
      emailStatus = "sent";
    }
    left = missed;
  }
  // it went to one parent, so it stays sent: the others are kept, each to be sent again by itself
  const missed = mailed.length > 0 ? left.map((x) => x.email) : [];
  if (missed.length > 0)
    await keepMissed(
      d,
      { bookingId, tutorId: caller.userId, studentId: booking.studentId },
      left,
      ways[ways.length - 1],
      emailError
    );
  if (wantsEmail && mailed.length === 0) {
    await d.from("status_email_log").insert({
      booking_id: bookingId,
      tutor_user_id: caller.userId,
      student_user_id: booking.studentId,
      recipient_emails: to,
      channels_used: [],
      status: "failed",
      error_message: emailError,
      sent_at: now,
    });
    return release(
      "The email to the parents didn't go out, so nothing was sent. Press Send to try again."
    );
  }

  // portal: the parent portal's notes and the daily email's tutor note
  const { error } = await d
    .from("parent_session_notes")
    .insert({ student_user_id: booking.studentId, tutor_user_id: caller.userId, body });
  if (error) {
    // the parents' email has gone, so the send stays claimed: a retry would email them twice
    if (mailed.length > 0)
      return {
        ok: false,
        error: "The email went out, but the portal copy wasn't saved. Tell Karman.",
      };
    return release("The status wasn't saved. Try again.");
  }
  // the plan was for this session: the next one starts from what is worth teaching then
  await d
    .from("tutor_session_plans")
    .delete()
    .eq("tutor_user_id", caller.userId)
    .eq("student_user_id", booking.studentId);
  const { data: kept } = await d
    .from("tutor_notes")
    .select("id")
    .eq("tutor_user_id", caller.userId)
    .eq("student_user_id", booking.studentId)
    .maybeSingle();
  if (kept)
    await d
      .from("tutor_notes")
      .update({ body, updated_at: now })
      .eq("id", (kept as { id: string }).id);
  else
    await d
      .from("tutor_notes")
      .insert({ tutor_user_id: caller.userId, student_user_id: booking.studentId, body });
  const sent: Channel[] = ["portal"];

  // chat: the tutor's own chat with each linked parent
  if (via.includes("chat") && parents.length > 0) {
    const { error: chatError } = await d.from("tutor_parent_messages").insert(
      parents.map((p) => ({
        parent_user_id: p.id,
        student_user_id: booking.studentId,
        tutor_user_id: caller.userId,
        author_user_id: caller.userId,
        author_role: "tutor",
        kind: "status",
        session_ref: bookingId,
        session_starts_at: booking.start,
        body: body.slice(0, 4000),
      }))
    );
    if (!chatError) sent.push("chat");
  }
  sent.push(...mailed);

  // the session's own record: the status is its recap; the next brief opens with the priority
  const priority =
    /Building consistency in (.+?) remains the priority/.exec(status.text)?.[1] ?? "";
  const pay = computePayout(booking.minutes, (rate.data?.hourly_rate as number | null) ?? null);
  const fields = {
    status_draft: {
      date_and_time_of_session: booking.start,
      student_performance_progress: status.text,
      subjects_covered_during_session: "",
      specific_weak_points_or_mistakes: "",
      next_steps_homework_assigned: "",
      subjects_to_cover_next_session: priority,
      homework_practice_before_next_session: "",
      date_and_time_of_next_session: "",
    },
    status_draft_edited_at: now,
    recap_email_sent: true,
    recap_sent_at: now,
    tutor_hours: pay.paidHours,
  };
  const [{ error: bookingError }, { error: sessionError }] = await Promise.all([
    d.from("bookings").update(fields).eq("id", bookingId),
    d
      .from("sessions")
      .update({ ...fields, payout_status: "pending", payout_amount: pay.payoutAmount })
      .eq("id", st.session_id)
      .eq("recap_email_sent", false),
  ]);
  // read again: it may have been decided while this went out
  if ((await outcomesOf(d, [bookingId])).get(bookingId) === "unclear")
    await holdPay(d, st.session_id).catch((e: unknown) =>
      console.error("[tutor] the pay of an unclear session was not held:", e)
    );
  await d.from("status_email_log").insert({
    booking_id: bookingId,
    tutor_user_id: caller.userId,
    student_user_id: booking.studentId,
    recipient_emails: to.filter((a) => !missed.includes(a)),
    channels_used: sent,
    status: emailStatus,
    resend_message_id: messageId,
    error_message: emailError,
    sent_at: now,
  });
  if (bookingError || sessionError)
    return {
      ok: false,
      error: "The status went out, but the session wasn't marked for pay. Tell Karman.",
    };
  return { ok: true, sent, ...(missed.length > 0 ? { missed } : {}) };
}
