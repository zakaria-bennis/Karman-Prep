// Drafting and sending a status after a Private session (founder, 2026-11-30). The caller has
// checked the tutor owns the booking (ownsBooking).
//
// Drafted from what the portal knows: the plan and what was marked covered, the questions gone
// through, homework set, the next booking, and the session's transcript or notes when there are
// any (./status.ts). With an Anthropic key configured (./ai.ts) the two summary paragraphs are
// rewritten from the transcript; with none, the draft comes from that structured data alone and
// costs nothing. When the session ended on the tutor's connected Zoom and no transcript is kept
// yet, it is fetched first (./zoom.ts).
//
// Homework is chosen for the tutor to confirm (./homework-rec.ts): from what was taught and the
// student's last 7 days in the portal; with a key, the model may choose among those candidates
// only.
//
// Sent, as the tutor chooses:
//   portal   always: the parent portal's notes and the parent's daily email (parent_session_notes,
//            tutor_notes), and the session's own record (bookings.status_draft)
//   chat     a message in each linked parent's Messages (family_messages)
//   email    from Karman's mail sender, with the tutor's address as reply-to
//   linked   from the tutor's own linked Gmail or Outlook (./links.ts)
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { computePayout } from "@/lib/payouts/compute-amount";
import { EMAIL_ON, FROM, resend } from "@/lib/integrations/resend/client";
import { createAdminClient } from "@/lib/supabase/server";
import type { TutorCaller } from "./access";
import { askModel } from "./ai";
import { choosePicks, homeworkCandidates, type Pick } from "./homework-rec";
import { linkReady, sendFromLinkedMail } from "./links";
import { draftStatus, skillsNamed, type Status } from "./status";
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
  autoHomework: boolean;
  /** The kept transcript or notes, word for word (private to the tutor and admins). */
  notes: { source: string; body: string; lines: number; speakers: string[] } | null;
  /** The tutor's own Zoom is connected; a Fireflies key is saved. */
  zoom: boolean;
  fireflies: boolean;
  /** A transcript or notes were used. */
  fromTranscript: boolean;
  /** The two summary paragraphs were rewritten by the model from the transcript. */
  polished: boolean;
  alreadySent: boolean;
}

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

export async function buildStatusDraft(
  caller: TutorCaller,
  bookingId: string,
  booking: Booking,
  reviewed: number
): Promise<StatusDraft | null> {
  const d = db();
  // a session that ended on the tutor's connected Zoom: fetch its transcript first
  if (Date.parse(booking.end) <= Date.now())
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
      .select("body, source")
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: false })
      .limit(1),
    d
      .from("tutor_settings")
      .select("mail_provider, zoom_connected_at, fireflies_key_enc")
      .eq("tutor_user_id", caller.userId)
      .maybeSingle(),
    d.from("bookings").select("recap_email_sent").eq("id", bookingId).maybeSingle(),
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
  const zone = parents.find((p) => p.time_zone)?.time_zone || s.time_zone || caller.zone;
  const kept = ((transcriptRows.data ?? []) as { body: string; source: string }[])[0] ?? null;
  const transcript = kept?.body ?? null;

  // what was taught: marked covered in session mode, else the plan, else what the transcript names
  const marked = view.plan.filter((p) => p.covered).map((p) => p.skill);
  const covered =
    marked.length > 0
      ? marked
      : transcript && skillsNamed(transcript).length > 0
        ? skillsNamed(transcript)
        : view.plan.map((p) => p.skill).slice(0, 3);
  const openHomework = view.homework.filter((h) => h.state !== "done");
  // homework: what was taught, and the last 7 days in the portal
  const week = (view.student.sittings ?? [])
    .filter((x) => x.day >= view.student.days - 6)
    .flatMap((x) => x.asked.map((q) => ({ skill: q.skill, right: q.right, seconds: q.seconds })));
  const candidates = homeworkCandidates({
    taught: covered,
    week,
    costly: view.exam?.costly ?? [],
    open: openHomework.map((h) => h.title),
  });
  const overdue = openHomework.filter((h) => h.state === "late").length;
  const picks = choosePicks(candidates, overdue, await modelChoice(candidates, first, transcript));
  const draft = draftStatus({
    first,
    tutorName: caller.name,
    start: booking.start,
    end: booking.end,
    zone,
    covered,
    reviewed,
    priority: [...view.missed.map((m) => m.skill), ...(view.exam?.costly.map((c) => c.name) ?? [])],
    homework: picks.map((p) => p.skill),
    next: view.next
      ? {
          start: view.next.at,
          end: new Date(Date.parse(view.next.at) + booking.minutes * 60_000).toISOString(),
        }
      : null,
  });
  const polished = transcript ? await polish(draft.text, transcript, first) : null;
  const mine = settings.data as {
    mail_provider: "google" | "microsoft" | null;
    zoom_connected_at: string | null;
    fireflies_key_enc: string | null;
  } | null;
  const provider = mine?.mail_provider ?? null;

  return {
    ...draft,
    text: polished ?? draft.text,
    bookingId,
    first,
    studentClerkId: s.clerk_id,
    to: parents.map((p) => p.email).filter((e): e is string => !!e),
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
    autoHomework: view.autoHomework,
    notes: kept ? { source: kept.source, body: kept.body, ...transcriptGlance(kept.body) } : null,
    zoom: !!mine?.zoom_connected_at,
    fireflies: !!mine?.fireflies_key_enc,
    fromTranscript: !!transcript,
    polished: !!polished,
    alreadySent: !!(state.data as { recap_email_sent: boolean | null } | null)?.recap_email_sent,
  };
}

/** Rewrites the Session Summary from the transcript, keeping every other line. Null with no key,
 *  or if the model's answer breaks the format. Never throws. */
async function polish(text: string, transcript: string, first: string): Promise<string | null> {
  const [head, rest] = text.split("Session Summary\n\n");
  const tail = rest?.slice(rest.indexOf("\n\nNext Steps"));
  if (!head || !tail) return null;
  const out = await askModel({
    maxTokens: 700,
    system: [
      "You write the Session Summary of an SAT tutoring status for a parent.",
      `Exactly two short paragraphs, third person, past tense, about ${first}.`,
      "Name the topics and the strategies covered and how they were reinforced.",
      "Never mention question numbers, passages, or specific examples.",
      "The last sentence says what remains the priority.",
      "Plain text only, no headings, no bullets. Use only what the transcript supports.",
    ].join(" "),
    user: `The draft summary from the portal's records:\n${rest.slice(0, rest.indexOf("\n\nNext Steps"))}\n\nThe session's transcript or notes:\n${transcript.slice(0, 30_000)}`,
  });
  if (!out) return null;
  const paragraphs = out.split(/\n\s*\n/).filter(Boolean);
  if (paragraphs.length !== 2 || out.length > 2000) return null;
  return `${head}Session Summary\n\n${paragraphs.join("\n\n")}${tail}`;
}

/** With a key: the model picks among the real candidates, by number only; anything else is
 *  ignored (./homework-rec.ts choosePicks). Null with no key or fewer than two candidates. */
async function modelChoice(
  candidates: readonly Pick[],
  first: string,
  transcript: string | null
): Promise<number[] | null> {
  // only with a transcript to read: without one the rules' order stands, and nothing is spent
  if (candidates.length < 2 || !transcript) return null;
  const out = await askModel({
    maxTokens: 60,
    system: [
      `Choose up to three homework practice sets for ${first}, an SAT student, after a tutoring session.`,
      "Choose only from the numbered list. Prefer what was taught and is still being missed.",
      'Answer with JSON only, like {"picks":[0,2]}.',
    ].join(" "),
    user: [
      candidates.map((c, i) => `${i}. ${c.skill}: ${c.why}`).join("\n"),
      `\nThe session's transcript or notes:\n${transcript.slice(0, 20_000)}`,
    ].join("\n"),
  });
  try {
    const picks = (
      JSON.parse(out?.match(/\{[\s\S]*\}/)?.[0] ?? "null") as { picks?: unknown } | null
    )?.picks;
    return Array.isArray(picks) ? picks.filter((n): n is number => typeof n === "number") : null;
  } catch {
    return null;
  }
}

export async function sendStatus(
  caller: TutorCaller,
  bookingId: string,
  booking: Booking,
  status: Status,
  via: readonly Channel[]
): Promise<{ ok: true; sent: Channel[] } | { ok: false; error: string }> {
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
  if (st?.recap_email_sent) return { ok: false, error: "This session's status already went out." };
  // a status makes the session payable: only for one that took place and has its pay record
  if (st?.status === "cancelled" || st?.status === "no_show")
    return { ok: false, error: "This session didn't take place, so it has no status." };
  if (!st) return { ok: false, error: "That session wasn't found." };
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
    if (payError) return { ok: false, error: "This session's pay record wasn't made. Try again." };
    // attached only if no other send attached one first: two sends at once must not leave two
    // payable records for one session
    const { data: claimed } = await d
      .from("bookings")
      .update({ session_id: made })
      .eq("id", bookingId)
      .is("session_id", null)
      .select("id");
    if ((claimed ?? []).length === 0) {
      await d.from("sessions").delete().eq("id", made);
      return { ok: false, error: "This session's status is already going out." };
    }
    st.session_id = made;
  }
  const now = new Date().toISOString();
  const [parents, rate] = await Promise.all([
    parentsOf(booking.studentId),
    d.from("users").select("hourly_rate").eq("id", caller.userId).maybeSingle(),
  ]);
  const body = `${status.subject}\n\n${status.text}`;

  // portal: the parent portal's notes and the daily email's tutor note
  const { error } = await d
    .from("parent_session_notes")
    .insert({ student_user_id: booking.studentId, tutor_user_id: caller.userId, body });
  if (error) return { ok: false, error: "The status wasn't saved. Try again." };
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

  // chat: each linked parent's Messages
  if (via.includes("chat") && parents.length > 0) {
    const { error: chatError } = await d.from("family_messages").insert(
      parents.map((p) => ({
        parent_user_id: p.id,
        student_user_id: booking.studentId,
        author_user_id: caller.userId,
        author_role: "staff",
        kind: "message",
        session_ref: bookingId,
        session_starts_at: booking.start,
        body: body.slice(0, 4000),
        status: "handled",
        handled_at: now,
      }))
    );
    if (!chatError) sent.push("chat");
  }

  // email: Karman's sender, replies to the tutor; or the tutor's own linked account
  const to = parents.map((p) => p.email).filter((e): e is string => !!e);
  let emailStatus = "skipped";
  let messageId: string | null = null;
  let emailError: string | null = null;
  if (via.includes("linked") && to.length > 0) {
    const { data: s } = await d
      .from("tutor_settings")
      .select("mail_provider")
      .eq("tutor_user_id", caller.userId)
      .maybeSingle();
    const provider = (s as { mail_provider: "google" | "microsoft" | null } | null)?.mail_provider;
    if (provider && (await sendFromLinkedMail(caller.userId, provider, { to, ...status }))) {
      sent.push("linked");
      emailStatus = "sent";
    } else emailError = "linked send failed";
  }
  if (via.includes("email") && !sent.includes("linked") && to.length > 0 && EMAIL_ON) {
    const res = await resend.emails.send({
      from: `${caller.name} via Karman <${FROM}>`,
      to,
      subject: status.subject,
      text: status.text,
      ...(caller.email ? { replyTo: caller.email } : {}),
    });
    if (res.data?.id) {
      sent.push("email");
      emailStatus = "sent";
      messageId = res.data.id;
    } else {
      emailStatus = "failed";
      emailError = res.error?.message?.slice(0, 300) ?? "send failed";
    }
  }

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
  await d.from("status_email_log").insert({
    booking_id: bookingId,
    tutor_user_id: caller.userId,
    student_user_id: booking.studentId,
    recipient_emails: to,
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
  return { ok: true, sent };
}
