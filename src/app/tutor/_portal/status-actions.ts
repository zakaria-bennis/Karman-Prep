"use server";

// After a session: the status (edits kept, sent), a session nobody came to, and Zoom's Start.
// Each action reads the tutor again, checks the session is theirs (ownsBooking), validates its
// input with Zod, and refuses while an admin is only viewing as the tutor. Writing the draft and
// fetching the transcript wait on the AI and Zoom, so they are POST /api/tutor/status.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { reopenSession } from "@/lib/attendance/ended";
import { withAttendance } from "@/lib/attendance/read";
import { begun, DOOR_MINUTES, notTaught } from "@/lib/attendance/rules";
import { createAdminClient } from "@/lib/supabase/server";
import { CLASS_TIERS } from "@/lib/tutor-pay/class-rules";
import { clerkIdOf, ownsBooking, tutorCaller, tutorWriter } from "@/lib/tutor-portal/access";
import { fullNameOr } from "@/lib/tutor-portal/person-name";
import { mineToReport, stillTeaches } from "@/lib/tutor-portal/to-report";
import { LISTED_DAYS } from "@/lib/tutor-portal/rules";
import { groupStatuses, type StatusLists } from "@/lib/tutor-portal/status-list";
import {
  keepEdits,
  sendMissed,
  sendStatus,
  type Channel,
  type Right,
} from "@/lib/tutor-portal/status-server";
import { freeCutOff, nextInput, NOT_HELD, type Over } from "@/lib/tutor-portal/status-reads";
import { startLink } from "@/lib/tutor-portal/start";
import type { Done } from "./actions";
import { homeworkWith, type HomeworkDone } from "./homework-with";

const db = () => createAdminClient() as unknown as SupabaseClient;
const NOT_YOURS = "This session isn't one of yours.";
const bookingId = z.string().uuid();

const withHomework = z
  .object({
    skillIds: z.array(z.string().min(1).max(80)).min(1).max(3),
    dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .optional();

const keepSchema = z.object({
  bookingId,
  subject: z.string().max(120),
  text: z.string().max(3800),
  picks: z.array(z.string().max(120)).max(10).optional(),
  next: nextInput,
});

/** Keeps the tutor's edits to a status not yet sent, so a refresh or another device shows them. */
export async function actionKeepStatus(input: z.input<typeof keepSchema>): Promise<Done> {
  const parsed = keepSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That status is too long to keep." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  if (!(await mineToReport(caller, parsed.data.bookingId))) return { ok: false, error: NOT_YOURS };
  const { bookingId: id, ...edit } = parsed.data;
  return (await keepEdits(id, edit))
    ? { ok: true, value: undefined }
    : { ok: false, error: "Your edits weren't kept. Copy them before leaving." };
}

const sendSchema = z.object({
  bookingId,
  subject: z.string().trim().min(3).max(120),
  text: z.string().trim().min(1).max(3800),
  via: z
    .array(z.enum(["portal", "chat", "email", "linked"]))
    .min(1)
    .max(4),
  /** Ticked on the same page, set with it. */
  homework: withHomework,
  next: nextInput,
});

export async function actionSendStatus(input: z.input<typeof sendSchema>): Promise<
  | Done<{
      sent: Channel[];
      missed: string[];
      homework: HomeworkDone | null;
      /** An earlier press had gone: the parents have its words, not these. "unsure": it can't be told which words. */
      earlier?: true | "unsure";
    }>
  /** `right`: the next session is another one than the page had. Nothing went, and the page goes on with these.
   *  `over`: it has gone already, or its session is off: there is nothing more to send. */
  | { ok: false; error: string; right?: Right; over?: Over }
> {
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Write the status before sending." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const booking = await mineToReport(caller, parsed.data.bookingId);
  if (!booking) return { ok: false, error: NOT_YOURS };
  if (!begun(booking.start, Date.now()))
    return { ok: false, error: "The status goes out once the session has begun." };
  // a status makes the session payable, so only for a session that took place
  if (notTaught(booking.status)) return { ok: false, error: NOT_HELD, over: "off" };
  const { subject, text } = parsed.data;
  // once the student is another tutor's it goes through Karman, and the parents' addresses stay here
  const teaches = await stillTeaches(caller, booking.studentId);
  const via = parsed.data.via.map((way) => (way === "linked" && !teaches ? "email" : way));
  const work = parsed.data.homework;
  const clerkId = (work && (await clerkIdOf(booking.studentId))) ?? "";
  const homework = homeworkWith(
    caller.userId,
    { id: booking.studentId, clerkId },
    work,
    parsed.data.bookingId
  );
  const res = await sendStatus(
    caller,
    parsed.data.bookingId,
    booking,
    { subject, text },
    via,
    homework,
    parsed.data.next
  );
  const missed = (teaches && res.ok && res.missed) || [];
  if (!res.ok) return res;
  const { sent, earlier } = res;
  return { ok: true, value: { sent, missed, homework: homework.done(), earlier } };
}

const againSchema = z.object({ bookingId, email: z.string().email().max(254) });

/** The status again, to the one parent whose email did not go: nobody else hears twice. */
export async function actionSendMissed(input: z.infer<typeof againSchema>): Promise<Done> {
  const parsed = againSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That isn't an email address." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { bookingId: id, email } = parsed.data;
  const booking = await mineToReport(caller, id);
  if (!booking) return { ok: false, error: NOT_YOURS };
  const res = await sendMissed(caller, id, booking.studentId, email);
  return res.ok ? { ok: true, value: undefined } : res;
}

// ---------------------------------------------------------------------------------------------
// Zoom: the tutor's Start link for a session

/** The address the tutor opens to start this session (tutor-portal/start.ts). */
export async function actionStartLink(input: { bookingId: string }): Promise<Done<string>> {
  const parsed = z.object({ bookingId }).safeParse(input);
  if (!parsed.success) return { ok: false, error: NOT_YOURS };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to do that." };
  if (!(await ownsBooking(caller, parsed.data.bookingId))) return { ok: false, error: NOT_YOURS };
  try {
    const link = await startLink(db(), caller.userId, parsed.data.bookingId, !caller.readOnly);
    // back in one they had ended: it stands again for everyone
    if (link && !caller.readOnly) await reopenSession(db(), parsed.data.bookingId);
    return link
      ? { ok: true, value: link }
      : { ok: false, error: "Add your Zoom link in Account, then Start opens it." };
  } catch (e) {
    console.error("[tutor portal] a session did not start:", (e as Error).message);
    return { ok: false, error: "That didn't open. Check your connection and try again." };
  }
}

// ---------------------------------------------------------------------------------------------
// Chat's Statuses view: every finished Private session of the tutor's, to review, waiting or sent

/** The tutor's own sessions of the last three weeks, and the older ones whose status was not sent, grouped (status-list.ts). Read-only, so an
 *  admin viewing as the tutor sees the same lists. */
export async function actionStatusList(): Promise<Done<StatusLists>> {
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to see this." };
  const d = db();
  const now = Date.now();
  if (!caller.readOnly) await freeCutOff(d).eq("tutor_id", caller.userId);
  const [{ data: rows, error }, { data: settings }] = await Promise.all([
    d
      .from("bookings")
      .select(
        "id, student_id, scheduled_start, scheduled_end, status, recap_email_sent, recap_sent_at, draft_by:status_pending->>by, draft_from:status_pending->>fromTranscript, draft_ai:status_pending->>polished"
      )
      .eq("tutor_id", caller.userId)
      .is("cohort_id", null)
      .not("plan_tier", "in", CLASS_TIERS)
      .gte("scheduled_start", new Date(now - (LISTED_DAYS + 1) * 86_400_000).toISOString())
      .or(
        `recap_email_sent.is.null,recap_email_sent.eq.false,scheduled_start.gte.${new Date(now - 21 * 86_400_000).toISOString()}`
      )
      .lte("scheduled_start", new Date(now + DOOR_MINUTES * 60_000).toISOString())
      .order("scheduled_start", { ascending: false })
      .limit(500),
    d
      .from("tutor_settings")
      .select("zoom_connected_at")
      .eq("tutor_user_id", caller.userId)
      .maybeSingle(),
  ]);
  if (error) return { ok: false, error: "Your statuses didn't load. Try again." };
  type Row = {
    id: string;
    student_id: string;
    scheduled_start: string;
    scheduled_end: string;
    status: string;
    recap_email_sent: boolean | null;
    recap_sent_at: string | null;
    draft_by: string | null;
    draft_from: string | null;
    draft_ai: string | null;
  };
  const list = await withAttendance(d, (rows ?? []) as Row[], now);
  const ids = [...new Set(list.map((r) => r.student_id))];
  const { data: people } = ids.length
    ? await d.from("users").select("id, first_name, last_name").in("id", ids)
    : { data: [] };
  type Person = {
    id: string;
    first_name: string | null;
    last_name: string | null;
  };
  const name = new Map(((people ?? []) as Person[]).map((p) => [p.id, fullNameOr(p, "Student")]));
  const zoom = !!(settings as { zoom_connected_at: string | null } | null)?.zoom_connected_at;
  return {
    ok: true,
    value: groupStatuses(
      list.map((r) => ({
        id: r.id,
        who: name.get(r.student_id) ?? "Student",
        studentId: r.student_id,
        start: r.scheduled_start,
        end: r.scheduled_end,
        status: r.status,
        sent: !!r.recap_email_sent,
        sentAt: r.recap_sent_at,
        draft: r.draft_by === "auto" || r.draft_by === "tutor" ? r.draft_by : null,
        fromTranscript: r.draft_from === "true" && r.draft_ai === "true",
      })),
      now,
      zoom
    ),
  };
}
