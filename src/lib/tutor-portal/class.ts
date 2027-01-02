// One class's page: who is in it, every live class with who came, the class's homework with who has
// done it, what the class still misses and who, and a glance at each student. The caller has checked leadsClass first.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { withClosed } from "@/lib/attendance/closed";
import { roomStates } from "@/lib/attendance/room-read";
import { createAdminClient } from "@/lib/supabase/server";
import { classesMissed } from "@/lib/guarantee/make-up";
import type { ExamResult } from "@/lib/exams/result";
import { scoredResult } from "@/lib/exams/scored-result";
import { attendanceOf } from "./attendance-of";
import { awayOf } from "./away";
import { spread, startPlan, type PlanItem } from "./brief";
import { classFindings, type ClassFinding, type SkillFinding } from "./findings";
import { names } from "./names";
import { classMembersFindings } from "./findings-server";
import { finishedAt } from "./homework-done";
import { glance, people } from "./load";
import { dayIn, needed, pagesOf } from "./paged";
import { standOf, type Stand } from "./stand";
import type { RosterStudent } from "./types";
import { personalZoomLinks } from "./zoom-links";

/** Homework set for the class, with who has done it: one row for each thing still to do, whatever day each has for
 *  it, and for what is past, one for each day it was due. */
export interface ClassWork {
  title: string;
  dueOn: string | null;
  done: number;
  of: number;
}

export interface ClassView {
  id: string;
  name: string;
  status: string;
  /** `needs`: what to teach this student first. */
  members: (RosterStudent & {
    absent: number;
    present: number;
    needs: SkillFinding | null;
    joinedAt: string;
  })[];
  sessions: {
    id: string;
    start: string;
    end: string;
    status: string;
    joinUrl: string | null;
    /** Past its end, its tutor has closed the room. */
    closed?: boolean;
    /** Where it stands; null while it is not over. */
    stand: Stand | null;
    /** users.id of those an admin is checking on: whether they came. */
    asking: string[];
    /** users.id to present (true) or absent (false); unmarked students are missing. */
    marks: Record<string, boolean>;
  }[];
  work: ClassWork[];
  /** The skills the most students still miss, with who. */
  teach: ClassFinding[];
  /** Each student's latest full-length exam, low to high. */
  spread: ReturnType<typeof spread>;
  /** "Next lesson" for the class. */
  plan: PlanItem[];
}

/** Homework older than this has left the class's page. */
const WORK_DAYS = 30;

const db = () => createAdminClient() as unknown as SupabaseClient;

async function rows<T>(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  try {
    const { data, error } = await q;
    return error || !data ? [] : (data as T[]);
  } catch {
    return [];
  }
}

export async function loadClassView(
  cohortId: string,
  tutorUserId: string,
  nowMs = Date.now(),
  /** The tutor's, for a student whose own is not known. */
  zone?: string
): Promise<ClassView | null> {
  const d = db();
  const [cohort] = await needed<{ id: string; name: string; status: string }>(() =>
    d.from("cohorts").select("id, name, status").eq("id", cohortId).limit(1)
  );
  if (!cohort) return null;
  const [members, sessions, needs] = await Promise.all([
    needed<{ user_id: string; joined_at: string }>(() =>
      d
        .from("cohort_members")
        .select("user_id, joined_at")
        .eq("cohort_id", cohortId)
        .is("left_at", null)
    ),
    needed<{
      id: string;
      tutor_id: string | null;
      scheduled_start: string;
      scheduled_end: string;
      status: string;
      zoom_join_url: string | null;
      held_at: string | null;
    }>(() =>
      d
        .from("sessions")
        .select("id, tutor_id, scheduled_start, scheduled_end, status, zoom_join_url, held_at")
        .eq("cohort_id", cohortId)
        .neq("status", "cancelled")
        .order("scheduled_start")
    ),
    classMembersFindings(cohortId).catch(() => []),
  ]);
  const over = sessions.filter((s) => Date.parse(s.scheduled_end) <= nowMs);
  const [marks, links, away, states] = await Promise.all([
    attendanceOf(sessions.map((s) => s.id)),
    // a class with no meeting of its own opens on its tutor's own Zoom link, as on the first screen
    personalZoomLinks(
      d,
      sessions.map((s) => s.tutor_id)
    ),
    awayOf(tutorUserId),
    roomStates(
      d,
      over.map((s) => ({
        ...{ id: s.id, kind: "class" as const, tutorId: s.tutor_id },
        ...{ start: s.scheduled_start, end: s.scheduled_end },
      }))
    ),
  ]);
  // a class made up at a workshop no longer counts as missed
  const absent = await classesMissed(
    d,
    marks,
    new Map(sessions.map((s) => [s.id, s.scheduled_start]))
  );
  const present = new Map<string, number>();
  for (const m of marks)
    if (m.present) present.set(m.student_user_id, (present.get(m.student_user_id) ?? 0) + 1);
  const roster = await glance(
    (
      await people(
        members.map((m) => m.user_id),
        "id"
      )
    ).map((p) => ({ ...p, since: members.find((m) => m.user_id === p.id)?.joined_at })),
    (p) => ({ track: "cohort", cohortId, joinedAt: p.since }),
    nowMs,
    absent,
    new Map(),
    zone,
    away
  );
  const clerkIds = roster.map((r) => r.clerkId);
  const teach = classFindings(
    needs.map((n) => ({ first: n.first, teach: n.findings?.teach ?? [] }))
  );
  const [exams, work] = await Promise.all([
    pagesOf<{ student_id: string; completed_at: string; result: ExamResult | null }>(
      clerkIds,
      (some, from, to) =>
        d
          .from("exam_sittings")
          .select("student_id, completed_at, result")
          .in("student_id", some)
          .not("completed_at", "is", null)
          .order("completed_at", { ascending: false })
          .order("id")
          .range(from, to)
    ),
    classWork(roster, nowMs, dayIn(zone ?? "America/Chicago", nowMs)),
  ]);
  const totals = roster.flatMap((r) => {
    const last = exams.find((x) => x.student_id === r.clerkId && x.result);
    const result =
      last &&
      scoredResult(last.result, {
        form: last.result?.form ?? null,
        at: last.completed_at,
        where: "tutor",
      });
    return result ? [{ name: r.first, total: result.total }] : [];
  });
  // a plan saved before the last class was for that class: the next one starts fresh
  const lastClass = sessions.filter((x) => Date.parse(x.scheduled_end) <= nowMs).at(-1);
  const saved = await rows<{ items: PlanItem[]; updated_at: string }>(
    d
      .from("tutor_session_plans")
      .select("items, updated_at")
      .eq("tutor_user_id", tutorUserId)
      .eq("cohort_id", cohortId)
      .limit(1)
  );
  return {
    id: cohort.id,
    name: cohort.name,
    status: cohort.status,
    members: roster.map((r) => ({
      ...r,
      absent: absent.get(r.id) ?? 0,
      present: present.get(r.id) ?? 0,
      joinedAt: members.find((m) => m.user_id === r.id)!.joined_at,
      needs: needs.find((n) => n.clerkId === r.clerkId)?.findings?.teach[0] ?? null,
    })),
    sessions: (
      await withClosed(
        d,
        sessions.map((s) => ({
          ...{ ...s, kind: "class", cohortId },
          ...{ start: s.scheduled_start, end: s.scheduled_end },
        })),
        nowMs
      )
    ).map((s) => ({
      id: s.id,
      start: s.start,
      end: s.end,
      closed: s.closed,
      status: s.status,
      joinUrl: s.zoom_join_url ?? links.get(s.tutor_id ?? "") ?? null,
      stand: standOf(
        { end: s.end, held: !!s.held_at || marks.some((m) => m.session_id === s.id) },
        states.get(s.id),
        nowMs
      ),
      asking: states.get(s.id)?.asking ?? [],
      marks: Object.fromEntries(
        marks.filter((m) => m.session_id === s.id).map((m) => [m.student_user_id, m.present])
      ),
    })),
    work,
    teach,
    spread: spread(totals),
    plan: startPlan(
      saved[0] && (!lastClass || saved[0].updated_at > lastClass.scheduled_start)
        ? saved[0].items
        : null,
      teach.slice(0, 3).map((x) => ({ skill: x.name, why: names(x.who) }))
    ),
  };
}

/** What was set for the class, the newest first. */
async function classWork(
  roster: RosterStudent[],
  nowMs: number,
  today: string
): Promise<ClassWork[]> {
  if (roster.length === 0) return [];
  const d = db();
  const since = new Date(nowMs - WORK_DAYS * 86_400_000).toISOString();
  const [set, runs] = await Promise.all([
    pagesOf<{
      student_user_id: string;
      title: string;
      kind: string;
      target_id: string | null;
      due_on: string | null;
      status: string;
      created_at: string;
    }>(
      roster.map((r) => r.id),
      (some, from, to) =>
        d
          .from("tutor_homework")
          .select("student_user_id, title, kind, target_id, due_on, status, created_at")
          .in("student_user_id", some)
          .neq("status", "cancelled")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, to)
    ).then((all) => all.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))),
    pagesOf<{ student_id: string; scope: string | null; completed_at: string | null }>(
      roster.map((r) => r.clerkId),
      (some, from, to) =>
        d
          .from("quiz_runs")
          .select("student_id, scope, completed_at")
          .in("student_id", some)
          .like("scope", "set72:%")
          .gte("completed_at", since)
          .order("completed_at")
          .order("id")
          .range(from, to)
    ),
  ]);
  const clerkOf = new Map(roster.map((r) => [r.id, r.clerkId]));
  const by = new Map<string, { title: string; of: Map<string, boolean>; days: string[] }>();
  for (const h of set) {
    // a few may have had it already, for another day: it is still one thing the class has to do
    const open = h.due_on !== null && h.due_on >= today;
    const key = `${h.title} ${open ? "open" : h.due_on}`;
    const w = by.get(key) ?? { title: h.title, of: new Map<string, boolean>(), days: [] };
    const mine = runs.filter((r) => r.student_id === clerkOf.get(h.student_user_id));
    const did = h.status === "completed" || !!finishedAt(h, mine);
    w.of.set(h.student_user_id, did || (w.of.get(h.student_user_id) ?? false));
    if (h.due_on) w.days.push(h.due_on);
    by.set(key, w);
  }
  const work = [...by.values()].map(({ title, of, days }): ClassWork => {
    /** The day most of them have. */
    const most = (day: string) => days.filter((x) => x === day).length;
    const dueOn = days.reduce<string | null>((a, b) => (a && most(a) >= most(b) ? a : b), null);
    return { title, dueOn, done: [...of.values()].filter(Boolean).length, of: of.size };
  });
  // one student's own homework is on that student's page, not the class's
  return work.filter((w) => w.of > 1 || roster.length === 1).slice(0, 8);
}
