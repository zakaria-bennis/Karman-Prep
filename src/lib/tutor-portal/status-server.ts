// Drafting and sending a status after a Private session (founder, 2026-11-30). The caller has
// checked the tutor owns the booking (ownsBooking).
//
// Drafted from what the portal knows: the last exam, what is weak and what is improving, the questions gone through, homework done and set, the next booking, and the
// session's transcript, which alone says what was taught, when there is one (./status.ts, ./status-facts.ts). With an Anthropic key
// configured (./ai.ts) the summary is written from the same facts in the founder's way (./status-ai.ts);
// with none, the draft comes from that structured data alone and costs nothing. When the session ended on the tutor's connected Zoom and no transcript is kept
// yet, it is fetched first (./zoom.ts).
//
// The draft is kept on the booking (bookings.status_pending) as soon as it is written, so the
// model is asked once, a refresh shows the same words, and the tutor's edits survive. Once the
// session's transcript is kept, the hourly job writes the draft (draftForBooking, from
// ./zoom-catch-up.ts), so it waits for the tutor to review. A kept draft is
// written again only when asked (Write again) or when a transcript arrives for a draft made
// without one; never over the tutor's own edits. Until they edit it, its Next Steps follow the homework and the next
// session as they are when it is opened. One that has gone out shows the words that went.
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
import type { SupabaseClient } from "@supabase/supabase-js";
import { isClassBooking } from "@/lib/tutor-pay/class-rules";
import { computePayout } from "@/lib/payouts/compute-amount";
import { EMAIL_ON } from "@/lib/integrations/resend/client";
import { taughtIn } from "@/lib/student-memory/store";
import { within } from "@/lib/quiz/hand-in";
import { holdUnheld } from "@/lib/tutor-pay/hold";
import { endedEarly } from "@/lib/attendance/ended";
import { outcomesOf } from "@/lib/attendance/read";
import { begun, notTaught, shownStatus } from "@/lib/attendance/rules";
import type { Homework } from "@/app/tutor/_portal/homework-with";
import { createAdminClient } from "@/lib/supabase/server";
import { DRAFT_MS } from "./ai";
import { mayTeach, tutorById, type TutorCaller } from "./access";
import { formerView } from "./former-view";
import { choosePicks, keptPicks, homeworkCandidates, type Pick } from "./homework-rec";
import { linkReady, zoomOpenTo } from "./links";
import { whyNone, zoomGap, type NoTranscript } from "./no-transcript";
import type { ZoomFacts } from "./zoom-setup";
import { draftStatus, skillsNamed, asItStands, type Status, type StatusInput } from "./status";
import { writeStatus } from "./status-ai";
import { firstNameOr } from "./person-name";
import { statusFacts } from "./status-facts";
import { inboxesOf, mailEveryone, mailMissed, missedEmails } from "./status-mail";
import { asEnded, asNextIs, asOpened, both, CHECK } from "./status-due";
import { dueFor } from "./tasks";
import { keepAsNote } from "./status-note";
import {
  familyClock,
  freed,
  nextSession,
  NOT_HELD,
  parentsOf,
  WENT_OUT,
  wentTo,
  whyNotClaimed,
  type Over,
} from "./status-reads";
import { loadStudentView } from "./student";
import { draftTurn, modelChoice } from "./status-turns";
import { transcriptGlance } from "./transcript";
import type { NextSession } from "./types";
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
  /** When the session began (ISO), and the time zone its times are told in: null when they name theirs. */
  start: string;
  zone: string;
  familyZone: string | null;
  /** When the session ended (ISO). */
  ended: string;
  /** The day its homework is due ("2027-01-05") unless the words give another, by the family's clock. */
  due: string;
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
  /** The next session its words go by, which Send takes along. */
  next: NextSession | null;
  /** The next session, or the day the homework is due, is another one than when the tutor wrote them: said on the
   *  page. */
  changed: string | null;
}

/** What is kept on the booking while the status waits to be sent. */
export type Kept = {
  subject: string;
  text: string;
  picks: string[];
  polished: boolean;
  fromTranscript: boolean;
  by: "auto" | "tutor";
  /** With the tutor's own words: the next session there was. */
  next?: NextSession | null;
};
const NOT_SENT = "recap_email_sent.is.null,recap_email_sent.eq.false";

type Booking = { studentId: string; start: string; end: string; minutes: number };

export async function buildStatusDraft(
  caller: TutorCaller,
  bookingId: string,
  booking: Booking,
  reviewed: number,
  /** `fresh`: write it again. `kept`: what is kept now stands, whoever wrote it. `again`: one the AI could
   *  not write is tried again. `viewing`: an admin only looks, so nothing is fetched, written by the AI or saved.
   *  `limit`: the tutor's AI drafts for today are used. */
  opts: Partial<Record<"fresh" | "kept" | "again" | "viewing" | "limit", boolean>> = {}
): Promise<StatusDraft | null> {
  // the hourly job waits as long as it takes; a tutor does not
  const until = opts.again ? undefined : Date.now() + DRAFT_MS;
  const d = db();
  // a session that ended on the tutor's connected Zoom: fetch its transcript first
  if (Date.parse(booking.end) <= Date.now() && !opts.kept && !opts.viewing) {
    const pulled = pullZoomTranscript(caller.userId, bookingId, booking).catch(() => false);
    await (until ? within(pulled, 6_000, false) : pulled);
  }
  const [{ data: student }, parents, transcriptRows, settings, state] = await Promise.all([
    d
      .from("users")
      .select("clerk_id, first_name, time_zone")
      .eq("id", booking.studentId)
      .maybeSingle(),
    parentsOf(d, booking.studentId),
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
  // one whose student has moved on writes of their own session alone
  const teaches = await mayTeach(caller, s.clerk_id);
  const view = teaches
    ? await loadStudentView(caller, s.clerk_id)
    : formerView(firstNameOr(s, "Student"));
  if (!view) return null;
  const first = s.first_name?.trim() || view.first;
  const { family, zone, zoneNamed, several } = familyClock(parents, s.time_zone, caller.zone);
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
  const sent = !!st?.recap_email_sent && (opts.viewing || !(await freed(d, bookingId)));
  const sentTo = sent ? await wentTo(d, bookingId) : undefined;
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
  const own = reuse?.by === "tutor";
  // the AI writes once the session has begun, so many times a day for each tutor; the hourly job's are not counted
  const on = begun(booking.start, Date.now());
  const turn =
    reuse || sent || opts.viewing || !on
      ? null
      : opts.again
        ? "yes"
        : await draftTurn(caller.clerkId);
  const limit = opts.limit || turn === "limit";

  // what was taught comes from the transcript alone (founder, 2026-12-30): what was read in it, else the skills
  // it names. With none, nothing is said of it: never the plan, and never what was ticked in session mode,
  // which still chooses the homework
  const marked = view.plan.filter((p) => p.covered).map((p) => p.skill);
  const named = transcript ? skillsNamed(transcript) : [];
  const heard = kept && !sent && !own ? await taughtIn(booking.studentId, kept.id) : [];
  const covered = heard.length > 0 ? heard : named;
  const openHomework = view.homework.filter((h) => h.state !== "done");
  // homework: what was taught, and the last 7 days in the portal; only their own tutor sets any
  const week = (view.student.sittings ?? [])
    .filter((x) => x.day >= view.student.days - 6)
    .flatMap((x) => x.asked.map((q) => ({ skill: q.skill, right: q.right, seconds: q.seconds })));
  const offered = homeworkCandidates({
    taught: covered.length > 0 ? covered : marked,
    week,
    costly: view.exam?.costly ?? [],
    open: openHomework.map((h) => h.title),
  });
  const candidates = teaches ? offered : [];
  const overdue = openHomework.filter((h) => h.state === "late").length;
  const picks = reuse
    ? keptPicks(candidates, reuse.picks)
    : choosePicks(
        candidates,
        overdue,
        turn === "yes" ? await modelChoice(candidates, first, transcript, until) : null
      );
  const next = teaches
    ? await nextSession(d, bookingId, { studentId: booking.studentId, tutorId: caller.userId })
    : null;
  const ended = await endedEarly(d, bookingId, booking);
  // the tutor's own words stand, but for our hours and our next session that are no more, and a due day that has passed
  const clock = { zone, zoneNamed, tutorZone: caller.zone };
  const cut =
    own && !sent
      ? asEnded(reuse.text, st?.status_pending_at, { ...booking, ...clock }, ended)
      : null;
  const mine = cut && asOpened(cut.text, reuse!.next, next, clock);
  const due = dueFor(next?.start ?? null, Date.now(), zone);
  const input: StatusInput = {
    first,
    tutorName: caller.name,
    start: booking.start,
    end: ended ?? booking.end,
    zone,
    zoneNamed,
    covered,
    // told to the model alone, and only with a transcript to look for them in
    planned:
      transcript && covered.length === 0 ? view.plan.map((p) => p.skill).slice(0, 3) : undefined,
    reviewed,
    facts: statusFacts(view, Date.now(), booking.start),
    homework: picks.map((p) => p.skill),
    due,
    former: !teaches,
    next,
  };
  const draft = draftStatus(input);
  // one the tutor has not edited follows the homework and the next session as they are now
  const again = reuse && !sent ? (mine?.text ?? asItStands(reuse.text, input)) : undefined;
  const written = turn === "yes" ? await writeStatus(input, transcript, until) : null;
  // the tutor's words, or the AI's earlier ones: a plain draft never takes their place
  if (
    !reuse &&
    !written &&
    stored &&
    (stored.by === "tutor" || (stored.polished && (stored.fromTranscript || turn !== "yes")))
  )
    return buildStatusDraft(caller, bookingId, booking, reviewed, {
      kept: true,
      viewing: opts.viewing,
      limit,
    });
  // one the AI had no turn at is not kept: it is written when it has
  if (turn === "yes") {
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
  const links = settings.data as {
    mail_provider: "google" | "microsoft" | null;
    zoom_connected_at: string | null;
    zoom_lost_at: string | null;
    zoom_check: ZoomFacts | null;
    fireflies_key_enc: string | null;
  } | null;
  const provider = links?.mail_provider ?? null;
  const inboxes = inboxesOf(parents);

  return {
    ...draft,
    subject: reuse?.subject ?? draft.subject,
    text: went ?? again ?? reuse?.text ?? written?.text ?? draft.text,
    bookingId,
    first,
    studentClerkId: s.clerk_id,
    to: teaches ? inboxes.map((x) => x.email) : [],
    can: {
      chat: parents.length > 0,
      email: EMAIL_ON && parents.some((p) => p.email),
      linked: teaches && provider && linkReady(provider) && inboxes.length > 0 ? provider : null,
    },
    linkReady: { google: linkReady("google"), microsoft: linkReady("microsoft") },
    picks,
    others: candidates.filter((c) => !picks.includes(c)),
    overdue,
    open: openHomework.length,
    start: booking.start,
    zone,
    ended: booking.end,
    familyZone: several ? null : family,
    due,
    notes: kept ? { source: kept.source, body: kept.body, ...transcriptGlance(kept.body) } : null,
    why: limit
      ? "limit"
      : transcript
        ? null
        : whyNone(zoomGap(links, zoomOpenTo("staff")), booking.end, Date.now()),
    zoom: !!links?.zoom_connected_at,
    fireflies: !!links?.fireflies_key_enc,
    fromTranscript: reuse ? reuse.fromTranscript : !!transcript,
    polished: reuse ? reuse.polished : !!written,
    alreadySent: sent,
    sentTo,
    missed: sent && teaches ? await missedEmails(d, bookingId, inboxes) : [],
    edited: own,
    next,
    changed: mine && both(cut!.changed, mine.changed),
  };
}

/** Keeps the tutor's edits to a draft not yet sent, so they survive a refresh. */
export async function keepEdits(
  bookingId: string,
  edit: { subject: string; text: string; picks?: readonly string[]; next?: NextSession | null }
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
    next: edit.next,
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

/** The status again, to the one parent its email did not reach. */
export const sendMissed = async (
  caller: TutorCaller,
  bookingId: string,
  studentId: string,
  email: string
) => {
  const parents = await parentsOf(db(), studentId).catch(() => null);
  return parents
    ? mailMissed(db(), caller, bookingId, inboxesOf(parents), email)
    : { ok: false as const, error: "That email didn't go. Try again in a minute." };
};

/** What the page goes on with when the next session was another one than it had. */
export type Right = { text: string; due: string; next: NextSession | null };

export async function sendStatus(
  caller: TutorCaller,
  bookingId: string,
  booking: Booking,
  asked: Status,
  via: readonly Channel[],
  /** Set with it: both go, or neither. */
  homework?: Homework,
  /** The next session the page has. */
  known: NextSession | null = null
): Promise<
  | { ok: true; sent: Channel[]; missed?: string[]; earlier?: true | "unsure" }
  | { ok: false; error: string; right?: Right; over?: Over }
> {
  const d = db();
  const { data: state } = await d
    .from("bookings")
    .select("recap_email_sent, session_id, status, tutor_id, cohort_id, plan_tier")
    .eq("id", bookingId)
    .maybeSingle();
  const st = state as {
    recap_email_sent: boolean | null;
    session_id: string | null;
    status: string | null;
    tutor_id: string | null;
    cohort_id: string | null;
    plan_tier: string;
  } | null;
  if (!st) return { ok: false, error: "That session wasn't found." };
  if (isClassBooking(st)) return { ok: false, error: "A class has no status." };
  if (st.recap_email_sent && !(await freed(d, bookingId))) return whyNotClaimed(d, bookingId);
  // a status makes the session payable: only for one that took place and has its pay record
  const outcome = (await outcomesOf(d, [bookingId])).get(bookingId);
  if (notTaught(shownStatus(st.status ?? "scheduled", outcome)))
    return { ok: false, error: NOT_HELD, over: "off" };
  // the next session changed since the page opened: the tutor reads their words again first
  const read = await Promise.all([
    nextSession(d, bookingId, { studentId: booking.studentId, tutorId: caller.userId }),
    parentsOf(d, booking.studentId),
    d.from("users").select("time_zone").eq("id", booking.studentId).maybeSingle(),
  ]).catch(() => null);
  if (!read) return { ok: false, error: "That didn't send. Try again." };
  const [next, parents, { data: student }] = read;
  const clock = familyClock(parents, student?.time_zone ?? null, caller.zone);
  const beside = asNextIs(asked.text, known, next, { ...clock, tutorZone: caller.zone });
  if (beside.changed) {
    const due = dueFor(next?.start ?? null, Date.now(), clock.zone);
    const right = { text: beside.text, due, next };
    return { ok: false, error: `${beside.changed} ${CHECK}`, right };
  }

  // Claim the send before anything goes out: only one press, tab or retry gets past here, so a
  // parent never receives two copies. Every early return below hands the claim back.
  const { data: claim } = await d
    .from("bookings")
    .update({ recap_email_sent: true })
    .eq("id", bookingId)
    .or("recap_email_sent.is.null,recap_email_sent.eq.false")
    .not("status", "in", "(cancelled,no_show)")
    .select("id");
  if ((claim ?? []).length === 0) return whyNotClaimed(d, bookingId);
  const release = async (error: string, mayHaveGone = false) => {
    if (!mayHaveGone) await homework?.undo();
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
      return release(WENT_OUT);
    }
    st.session_id = made;
  }
  const unset = await homework?.set();
  if (unset) return release(unset);
  const now = new Date().toISOString();
  const tutorId = st.tutor_id ?? caller.userId;
  // the session's own tutor's rate, even when an admin sends it for them
  const rate = await d.from("users").select("hourly_rate").eq("id", tutorId).maybeSingle();
  // email first: if the parents' email was asked for and can't go out, nothing goes out, the send
  // is handed back, and the tutor can press Send again. A failed email never counts as sent.
  const inboxes = inboxesOf(parents);
  const went = await mailEveryone(
    d,
    caller,
    { bookingId, tutorId: caller.userId, studentId: booking.studentId },
    inboxes,
    asked,
    [
      ...(via.includes("linked") ? (["linked"] as const) : []),
      ...(via.includes("email") && EMAIL_ON ? (["email"] as const) : []),
    ]
  );
  // it may have gone: its homework stays, and only the send is handed back
  if (went.none) return release(went.none.error, went.none.unsure);
  const { mailed, missed } = went;
  // an earlier press had gone: the parents have those words, and this one's homework is not in them. When it can't be
  // told which words they are, the parents get these on the portal
  const status = went.words ?? asked;
  const earlier = went.words === null ? ("unsure" as const) : status !== asked;
  if (earlier === true) await homework?.undo();
  const body = `${status.subject}\n\n${status.text}`;

  // portal: the parent portal's notes and the daily email's tutor note
  const { error } = await d
    .from("parent_session_notes")
    .insert({ student_user_id: booking.studentId, tutor_user_id: caller.userId, body });
  if (error) {
    // the parents' email has gone, so it counts as sent: a retry would email them twice
    if (mailed.length > 0) {
      await d.from("bookings").update({ recap_sent_at: now }).eq("id", bookingId);
      return {
        ok: false,
        error: "The email went out, but the portal copy wasn't saved. Tell an admin.",
      };
    }
    return release("The status wasn't saved. Try again.");
  }
  // the plan was for this session: the next one starts from what is worth teaching then
  await d
    .from("tutor_session_plans")
    .delete()
    .eq("tutor_user_id", caller.userId)
    .eq("student_user_id", booking.studentId);
  await keepAsNote(
    d,
    { tutor_user_id: caller.userId, student_user_id: booking.studentId },
    body,
    now
  );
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
  };
  const keep = (more: object) =>
    d
      .from("sessions")
      .update({ ...fields, ...more })
      .eq("id", st.session_id)
      .eq("recap_email_sent", false)
      .is("cohort_id", null);
  /** Its pay, once: a record that is there already stays as it is. */
  const paid = async () => {
    const { paidHours: tutor_hours, payoutAmount: payout_amount } = pay;
    const made = await keep({ tutor_hours, payout_amount, payout_status: "pending" })
      .eq("payout_status", "not_eligible")
      .select("id");
    return made.error || made.data?.length ? made : keep({});
  };
  const [{ error: bookingError }, { error: sessionError }] = await Promise.all([
    d
      .from("bookings")
      .update({ ...fields, tutor_hours: pay.paidHours })
      .eq("id", bookingId),
    paid(),
  ]);
  await holdUnheld(d, bookingId, st.session_id);
  await d.from("status_email_log").insert({
    booking_id: bookingId,
    tutor_user_id: caller.userId,
    student_user_id: booking.studentId,
    recipient_emails: inboxes.map((x) => x.email).filter((a) => !missed.includes(a)),
    channels_used: sent,
    status: mailed.length > 0 ? "sent" : "skipped",
    resend_message_id: went.id,
    error_message: went.error,
    sent_at: now,
  });
  if (bookingError || sessionError)
    return {
      ok: false,
      error: "The status went out, but the session wasn't marked for pay. Tell an admin.",
    };
  return {
    ...{ ok: true, sent, ...(missed.length > 0 && { missed }) },
    ...(earlier && { earlier }),
  };
}
