// Drafting and sending a status after a Private session (founder, 2026-11-30). The caller has
// checked the tutor owns the booking (ownsBooking).
//
// Drafted from what the portal knows: the plan and what was marked covered, the questions gone
// through, homework set, the next booking, and the session's transcript or notes when there are
// any (./status.ts). With an Anthropic key configured (the same path the score report reader
// uses, src/lib/score-reports/check.ts) the two summary paragraphs are rewritten from the
// transcript; with none, the draft comes from that structured data alone and costs nothing.
//
// Sent, as the tutor chooses:
//   portal   always: the parent portal's notes and the parent's daily email (parent_session_notes,
//            tutor_notes), and the session's own record (bookings.status_draft)
//   chat     a message in each linked parent's Messages (family_messages)
//   email    from Karman's mail sender, with the tutor's address as reply-to
//   linked   from the tutor's own linked Gmail or Outlook (./links.ts)
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { computePayout } from "@/lib/payouts/compute-amount";
import { EMAIL_ON, FROM, resend } from "@/lib/integrations/resend/client";
import { createAdminClient } from "@/lib/supabase/server";
import type { TutorCaller } from "./access";
import { recommendHomework, type Recommended } from "./homework-rec";
import { linkReady, sendFromLinkedMail } from "./links";
import { draftStatus, skillsNamed, type Status } from "./status";
import { loadStudentView } from "./student";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** The model the score report reader uses; the same key pays for both. */
const STATUS_MODEL = "claude-opus-5-5";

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
  /** Homework to set now, preselected. */
  recommend: Recommended[];
  autoHomework: boolean;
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
  const [{ data: student }, parents, transcriptRows, settings, state] = await Promise.all([
    d
      .from("users")
      .select("clerk_id, first_name, time_zone")
      .eq("id", booking.studentId)
      .maybeSingle(),
    parentsOf(booking.studentId),
    d
      .from("session_transcripts")
      .select("body")
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: false })
      .limit(1),
    d
      .from("tutor_settings")
      .select("mail_provider")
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
  const transcript = ((transcriptRows.data ?? []) as { body: string }[])[0]?.body ?? null;

  // what was taught: marked covered in session mode, else the plan, else what the transcript names
  const marked = view.plan.filter((p) => p.covered).map((p) => p.skill);
  const covered =
    marked.length > 0
      ? marked
      : transcript && skillsNamed(transcript).length > 0
        ? skillsNamed(transcript)
        : view.plan.map((p) => p.skill).slice(0, 3);
  const openHomework = view.homework.filter((h) => h.state !== "done");
  const setSince = openHomework.filter((h) => h.mine);
  const draft = draftStatus({
    first,
    tutorName: caller.name,
    start: booking.start,
    end: booking.end,
    zone,
    covered,
    reviewed,
    priority: [...view.missed.map((m) => m.skill), ...(view.exam?.costly.map((c) => c.name) ?? [])],
    homework: setSince.map((h) => `a ${h.title} practice set in the Karman portal`),
    next: view.next
      ? {
          start: view.next.at,
          end: new Date(Date.parse(view.next.at) + booking.minutes * 60_000).toISOString(),
        }
      : null,
  });
  const polished = transcript ? await polish(draft.text, transcript, first) : null;
  const provider =
    (settings.data as { mail_provider: "google" | "microsoft" | null } | null)?.mail_provider ??
    null;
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
    recommend: recommendHomework({
      covered,
      missed: view.missed,
      costly: view.exam?.costly ?? [],
      open: openHomework.map((h) => h.title),
    }),
    autoHomework: view.autoHomework,
    fromTranscript: !!transcript,
    polished: !!polished,
    alreadySent: !!(state.data as { recap_email_sent: boolean | null } | null)?.recap_email_sent,
  };
}

/** Rewrites the Session Summary from the transcript, keeping every other line. Null with no key,
 *  or if the model's answer breaks the format. Never throws. */
async function polish(text: string, transcript: string, first: string): Promise<string | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  const [head, rest] = text.split("Session Summary\n\n");
  const tail = rest?.slice(rest.indexOf("\n\nNext Steps"));
  if (!head || !tail) return null;
  try {
    const client = new Anthropic({ timeout: 60_000, maxRetries: 1 });
    const res = await client.messages.create({
      model: STATUS_MODEL,
      max_tokens: 700,
      system: [
        "You write the Session Summary of an SAT tutoring status for a parent.",
        `Exactly two short paragraphs, third person, past tense, about ${first}.`,
        "Name the topics and the strategies covered and how they were reinforced.",
        "Never mention question numbers, passages, or specific examples.",
        "The last sentence says what remains the priority.",
        "Plain text only, no headings, no bullets. Use only what the transcript supports.",
      ].join(" "),
      messages: [
        {
          role: "user",
          content: `The draft summary from the portal's records:\n${rest.slice(0, rest.indexOf("\n\nNext Steps"))}\n\nThe session's transcript or notes:\n${transcript.slice(0, 60_000)}`,
        },
      ],
    });
    const out = res.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("")
      .trim();
    const paragraphs = out.split(/\n\s*\n/).filter(Boolean);
    if (paragraphs.length !== 2 || out.length > 2000) return null;
    return `${head}Session Summary\n\n${paragraphs.join("\n\n")}${tail}`;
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
    .select("recap_email_sent, session_id")
    .eq("id", bookingId)
    .maybeSingle();
  if ((state as { recap_email_sent: boolean | null } | null)?.recap_email_sent)
    return { ok: false, error: "This session's status already went out." };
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
  await d.from("bookings").update(fields).eq("id", bookingId);
  const sessionId = (state as { session_id: string | null } | null)?.session_id;
  if (sessionId)
    await d
      .from("sessions")
      .update({ ...fields, payout_status: "pending", payout_amount: pay.payoutAmount })
      .eq("id", sessionId)
      .eq("recap_email_sent", false);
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
  return { ok: true, sent };
}
