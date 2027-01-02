// One student's page in the tutor portal: read with the student portal's own loader
// (loadStudentSummary), so the tutor sees exactly the numbers the student and parent see, plus the
// tutor's own sessions, notes and homework with them. The caller has checked mayTeach first.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { livedZone } from "@/lib/mail/session-at";
import { withClosed } from "@/lib/attendance/closed";
import { withAttendance } from "@/lib/attendance/read";
import { runsOver } from "@/lib/bookings/join-window";
import { notTaught } from "@/lib/attendance/rules";
import { withoutRegistrant } from "@/lib/integrations/zoom/url";
import { createAdminClient } from "@/lib/supabase/server";
import { CLASS_TIERS } from "@/lib/tutor-pay/class-rules";
import { EMAIL_ON } from "@/lib/integrations/resend/client";
import { loadStudentSummary } from "@/lib/portal/student-summary";
import { dayKey } from "@/lib/student/streak";
import { between } from "@/lib/portal/progress";
import type { TutorCaller } from "./access";
import { ownSessions, zoomFor } from "./own-sessions";
import { keptStatuses } from "./own-status-kept";
import { loadExamMisses } from "./exam-misses";
import { finishedSets } from "./finished-sets";
import { finishedAt } from "./homework-done";
import { settersSeen } from "./homework-seen";
import { examGlance, startPlan, type PlanItem } from "./brief";
import { loadFindings } from "./findings-server";
import { loadFlagged } from "./flagged";
import { dayIn } from "./paged";
import { firstNameOr, fullNameOr } from "./person-name";
import {
  buildBrief,
  focusFrom,
  LISTED_DAYS,
  noteDue,
  satDateOf,
  trackFor,
  type BriefAnswer,
} from "./rules";
import type { ExamResult } from "@/lib/exams/result";
import { scoredResult } from "@/lib/exams/scored-result";
import { isExam } from "@/lib/portal/still-missed";
import { readSatDates } from "@/lib/student/sat-dates";
import { upcomingSatDates } from "@/lib/dates/upcoming-sat-dates";
import type { HomeworkRow, StudentView, Track } from "./types";
import { weeksOf } from "./weeks";
import { personalZoomLinks } from "./zoom-links";

const db = () => createAdminClient() as unknown as SupabaseClient;
/** How far back the page keeps the student's answers (the brief reads two weeks at most). */
const KEEP_DAYS = 60;

async function rows<T>(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  try {
    const { data, error } = await q;
    return error || !data ? [] : (data as T[]);
  } catch {
    return [];
  }
}

type Booking = {
  id: string;
  scheduled_start: string;
  scheduled_end: string;
  status: string;
  zoom_start_url: string | null;
  zoom_join_url: string | null;
  recap_email_sent: boolean | null;
  status_draft: { subjects_to_cover_next_session?: string } | null;
  work_on: string[] | null;
  note: string | null;
};

export async function loadStudentView(
  caller: TutorCaller,
  clerkId: string,
  nowMs = Date.now(),
  /** With the words of the questions they missed, which only the page that goes through them shows: for a
   *  student with much work they are megabytes. */
  { words = false }: { words?: boolean } = {}
): Promise<StudentView | null> {
  const d = db();
  const [summary, person] = await Promise.all([
    loadStudentSummary(clerkId, { light: !words }),
    d
      .from("users")
      .select("id, first_name, last_name, sat_test_date, time_zone")
      .eq("clerk_id", clerkId)
      .maybeSingle()
      .then(
        (r) =>
          r.data as {
            id: string;
            first_name: string | null;
            last_name: string | null;
            sat_test_date: string | null;
            time_zone: string | null;
          } | null
      ),
  ]);
  if (!summary || !person) return null;
  const userId = person.id;
  const name = fullNameOr(person, "Student");
  const first = firstNameOr(person, "Student");

  // their class, only when this tutor leads it (access.ts, leadsClass)
  let inClass = d
    .from("cohort_members")
    .select("cohort_id, cohorts!cohort_members_cohort_id_fkey!inner(tutor_user_id, archived_at)")
    .eq("user_id", userId)
    .is("left_at", null);
  if (caller.role !== "admin")
    inClass = inClass.eq("cohorts.tutor_user_id", caller.userId).is("cohorts.archived_at", null);

  const setters = settersSeen(caller, userId);
  const homeworkOf = d
    .from("tutor_homework")
    .select(
      "id, title, kind, target_id, due_on, status, completed_at, created_at, assigned_by_user_id"
    )
    .eq("student_user_id", userId)
    .neq("status", "cancelled");
  const [
    membership,
    bookings,
    homework,
    runs,
    notes,
    exams,
    saved,
    findings,
    myNote,
    satDays,
    satHeld,
    flagged,
  ] = await Promise.all([
    inClass
      .limit(1)
      .maybeSingle()
      .then((r) => (r.data as { cohort_id: string } | null)?.cohort_id ?? null),
    caller.kind === "staff"
      ? rows<Booking>(
          d
            .from("bookings")
            .select(
              "id, scheduled_start, scheduled_end, status, zoom_start_url, zoom_join_url, recap_email_sent, status_draft, work_on, note"
            )
            .eq("student_id", userId)
            .eq("tutor_id", caller.userId)
            // Private sessions only; a class's sessions are read from the class below
            .is("cohort_id", null)
            .not("plan_tier", "in", CLASS_TIERS)
            .neq("status", "cancelled")
            .order("scheduled_start")
        )
      : Promise.resolve([] as Booking[]),
    rows<{
      id: string;
      title: string;
      kind: string;
      target_id: string | null;
      due_on: string | null;
      status: string;
      completed_at: string | null;
      created_at: string;
      assigned_by_user_id: string;
    }>(
      (setters ? homeworkOf.in("assigned_by_user_id", setters) : homeworkOf)
        .order("created_at", { ascending: false })
        .limit(60)
    ),
    finishedSets(d, [clerkId]),
    rows<{ body: string; created_at: string }>(
      // an affiliate tutor sees only their own notes, never a Karman tutor's to the parents
      (caller.kind === "affiliate"
        ? d
            .from("parent_session_notes")
            .select("body, created_at")
            .eq("student_user_id", userId)
            .eq("tutor_user_id", caller.userId)
        : d.from("parent_session_notes").select("body, created_at").eq("student_user_id", userId)
      )
        .order("created_at", { ascending: false })
        .limit(6)
    ),
    rows<{ completed_at: string; result: ExamResult | null }>(
      d
        .from("exam_sittings")
        .select("completed_at, result")
        .eq("student_id", clerkId)
        .not("completed_at", "is", null)
        .not("result", "is", null)
        .order("completed_at", { ascending: false })
        .limit(2)
    ),
    rows<{ items: PlanItem[] }>(
      d
        .from("tutor_session_plans")
        .select("items")
        .eq("tutor_user_id", caller.userId)
        .eq("student_user_id", userId)
        .limit(1)
    ),
    loadFindings(clerkId, nowMs),
    rows<{ body: string }>(
      d
        .from("tutor_private_notes")
        .select("body")
        .eq("tutor_user_id", caller.userId)
        .eq("student_user_id", userId)
        .limit(1)
    ),
    rows<{ test_date: string }>(
      d
        .from("sat_dates")
        .select("test_date")
        .gte("test_date", dayIn(caller.zone, nowMs))
        .order("test_date")
    ),
    readSatDates(userId, nowMs).catch(() => null),
    loadFlagged(d, { clerkId, userId }),
  ]);

  // an outside tutor's own sessions with this student, never a Karman booking. One that can't be read fails the page:
  // without it a status that went out would open as one to send
  const own =
    caller.kind === "affiliate" ? await ownSessions(caller.userId, [userId], nowMs) : null;
  const track: Track = trackFor(caller.kind, bookings.length > 0, membership);
  const student = summary.data.student;
  const today = dayKey(nowMs);
  const dayIndex = (iso: string) => student.days - between(dayKey(iso), today);

  // sessions with this tutor: Private bookings, the class's sessions for a cohort student, or the ones an
  // outside tutor set
  type Held = {
    id: string;
    start: string;
    end: string;
    status: string;
    sent: boolean;
    join: string | null;
  };
  const lessons =
    track === "cohort" && membership
      ? await rows<{
          id: string;
          tutor_id: string | null;
          scheduled_start: string;
          scheduled_end: string;
          status: string;
          recap_email_sent: boolean | null;
          zoom_join_url: string | null;
        }>(
          d
            .from("sessions")
            .select(
              "id, tutor_id, scheduled_start, scheduled_end, status, recap_email_sent, zoom_join_url"
            )
            .eq("cohort_id", membership)
            .neq("status", "cancelled")
            .order("scheduled_start")
        )
      : null;
  // a session with no meeting of its own opens on its tutor's own Zoom link, as on the first screen
  const links = await personalZoomLinks(d, [
    caller.userId,
    ...(lessons ?? []).map((s) => s.tutor_id),
  ]);
  let held: Held[] = (await withAttendance(d, bookings, nowMs)).map((b) => ({
    id: b.id,
    start: b.scheduled_start,
    end: b.scheduled_end,
    status: b.status,
    sent: !!b.recap_email_sent,
    join:
      b.zoom_start_url ?? withoutRegistrant(b.zoom_join_url) ?? links.get(caller.userId) ?? null,
  }));
  if (own)
    held = own.map((s) => ({
      id: s.id,
      start: s.start,
      end: s.end,
      status: s.missed ? "no_show" : "scheduled",
      sent: s.sent,
      join: s.join,
    }));
  if (lessons)
    held = lessons.map((s) => ({
      id: s.id,
      start: s.scheduled_start,
      end: s.scheduled_end,
      status: s.status,
      sent: !!s.recap_email_sent,
      join: s.zoom_join_url ?? links.get(s.tutor_id ?? "") ?? null,
    }));
  // an outside tutor's last two weeks, each with its status
  const told = (own ?? []).filter((s) => {
    const end = Date.parse(s.end);
    return !s.missed && end <= nowMs && end > nowMs - 14 * 86_400_000;
  });
  const kept = await keptStatuses(
    caller.userId,
    told.map((s) => s.id)
  );
  const past = held.filter((h) => Date.parse(h.end) <= nowMs);
  const last = past.at(-1) ?? null;
  const coming = held.find((h) => Date.parse(h.end) > nowMs && h.status === "scheduled") ?? null;
  // one that runs past its end is still the one to join, until its tutor ends it or the next has begun
  const [late] = (
    await withClosed(
      d,
      held
        .filter(
          (h) =>
            runsOver(Date.parse(h.end), nowMs) &&
            h.status === "scheduled" &&
            (lessons !== null || !h.sent)
        )
        .map((h) => ({
          ...h,
          kind: own ? "own" : lessons ? "class" : "private",
          cohortId: lessons ? membership : null,
        })),
      nowMs
    )
  ).filter((h) => !h.closed);
  const next = late && !(coming && Date.parse(coming.start) <= nowMs) ? late : coming;
  const ahead = own?.find((s) => !s.missed && Date.parse(s.start) > nowMs);
  // one its tutor ended, with the time it was booked for not past
  const ended = held.find(
    (h) =>
      h.status === "scheduled" &&
      !h.sent &&
      Date.parse(h.end) <= nowMs &&
      bookings.some((b) => b.id === h.id && Date.parse(b.scheduled_end) > nowMs)
  );
  const booked = next && bookings.find((b) => b.id === next.id);
  const asked =
    booked && (booked.work_on?.length || booked.note)
      ? { skills: booked.work_on ?? [], note: booked.note }
      : null;
  const lastPromise =
    [...bookings]
      .reverse()
      .find(
        (b) =>
          Date.parse(b.scheduled_end) <= nowMs && b.status_draft?.subjects_to_cover_next_session
      )?.status_draft?.subjects_to_cover_next_session ?? null;

  const examMisses = await loadExamMisses(
    d,
    clerkId,
    nowMs - KEEP_DAYS * 86_400_000,
    dayIndex
  ).catch(() => []);

  // the student's practice answers, kept for two months. An exam reaches the brief as its costliest skills
  // (`reinforce` below), so its answers are not counted here a second time
  const sittings = (student.sittings ?? []).filter(
    (s) => !isExam(s.id) && student.days - s.day <= KEEP_DAYS
  );
  const answers: BriefAnswer[] = sittings.flatMap((s) =>
    s.asked.map((q) => ({
      id: q.id,
      questionId: q.questionId,
      day: s.day,
      skill: q.skill,
      right: q.right,
      flagged: q.flagged,
      seconds: q.seconds,
    }))
  );
  const brief = buildBrief({
    answers,
    today: student.days,
    since: last ? dayIndex(last.start) : null,
    promised: lastPromise,
    reinforce: summary.lastExam?.reinforce ?? [],
    weakest: summary.weakest,
  });
  // with nothing saved, the plan starts from what was promised last time, then what is worth most
  const focus = focusFrom(brief.focus, findings?.teach ?? []);

  const todayIso = dayIn(person.time_zone || caller.zone, nowMs);
  const work: HomeworkRow[] = homework.map((h) => {
    const doneAt = h.status === "completed" ? h.completed_at : finishedAt(h, runs);
    return {
      id: h.id,
      title: h.title,
      dueOn: h.due_on,
      state:
        doneAt || h.status === "completed"
          ? "done"
          : h.due_on && h.due_on < todayIso
            ? "late"
            : "open",
      doneAt,
      setAt: h.created_at,
      mine: h.assigned_by_user_id === caller.userId || caller.role === "admin",
    };
  });

  const parentEmail =
    caller.kind === "affiliate"
      ? await rows<{ parent_email: string | null }>(
          d
            .from("tutor_affiliate_redemptions")
            .select("parent_email")
            .eq("student_user_id", userId)
            .is("removed_at", null)
            .limit(1)
        )
      : null;

  const zoom = parentEmail ? await zoomFor(caller.userId) : null;

  return {
    id: userId,
    clerkId,
    name,
    first,
    track,
    cohortId: membership,
    testDate: person.sat_test_date,
    student: { ...student, sittings },
    examMisses,
    skills: summary.data.skills,
    exam: glanceOf(exams),
    findings,
    flagged,
    myNote: myNote[0]?.body ?? "",
    sat: {
      offered: upcomingSatDates(
        satDays.map((x) => x.test_date),
        nowMs
      ),
      chosen: satHeld?.chosen ?? [satDateOf(person.sat_test_date, nowMs)].filter((x) => x !== null),
    },
    plan: startPlan(saved[0]?.items ?? null, focus),
    weeks: weeksOf(student, new Date(nowMs)),
    brief,
    promised: lastPromise,
    homework: work,
    notes: notes.map((n) => ({ at: n.created_at, body: n.body })),
    last: last ? { id: last.id, at: last.start } : null,
    ...(ended && { ended: ended.id }),
    next: next
      ? {
          id: next.id,
          at: next.start,
          joinUrl: next.join,
          minutes: Math.round((Date.parse(next.end) - Date.parse(next.start)) / 60_000),
          ...(asked ? { asked } : {}),
        }
      : null,
    ...(parentEmail
      ? {
          code: {
            next: ahead ? { id: ahead.id, start: ahead.start, end: ahead.end } : null,
            zone: livedZone(person.time_zone),
            parentEmail: parentEmail[0]?.parent_email ?? "",
            sends: EMAIL_ON,
            zoom: !!zoom?.writes,
            gap: zoom?.gap ?? null,
            held: told
              .map(({ id, start, minutes, written }) => ({
                id,
                start,
                minutes,
                written,
                draft: kept.get(id)?.draft ?? null,
                went: kept.get(id)?.went ?? null,
              }))
              .reverse(),
          },
        }
      : {}),
    notesDue:
      track === "private"
        ? past
            .filter((p) => {
              const left = noteDue(p.end, p.sent, nowMs);
              return (
                left !== null &&
                Date.parse(p.end) > nowMs - LISTED_DAYS * 86_400_000 &&
                !notTaught(p.status)
              );
            })
            .map((p) => ({ id: p.id, start: p.start }))
        : [],
  };
}

/** The latest scored exam's glance, and the change on the scored one before it: a result missing a
 *  section reads as not yet scored (and is told once, scored-result.ts) instead of failing the
 *  tutor's page. */
export function glanceOf(exams: readonly { completed_at: string; result: ExamResult | null }[]) {
  const scored = exams.flatMap((x) => {
    const result = scoredResult(x.result, {
      form: x.result?.form ?? null,
      at: x.completed_at,
      where: "tutor",
    });
    return result ? [{ at: x.completed_at, result }] : [];
  });
  return scored[0] ? examGlance(scored[0], scored[1]?.result ?? null) : null;
}
