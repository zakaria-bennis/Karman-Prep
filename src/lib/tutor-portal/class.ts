// One class's page: who is in it, every live class with who came, the class's homework with who has
// done it, what the class still misses and who, and a glance at each student. The caller has checked leadsClass first.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { classesMissed } from "@/lib/guarantee/make-up";
import type { ExamResult } from "@/lib/exams/result";
import { scoredResult } from "@/lib/exams/scored-result";
import { attendanceOf } from "./attendance-of";
import { awayOf } from "./away";
import { spread, startPlan, type PlanItem } from "./brief";
import { classFindings, names, type ClassFinding, type SkillFinding } from "./findings";
import { classMembersFindings } from "./findings-server";
import { finishedAt } from "./homework-done";
import { glance, people } from "./load";
import { allPages, needed } from "./paged";
import type { RosterStudent } from "./types";
import { personalZoomLinks } from "./zoom-links";

/** Homework set for the class: one row for each thing set on one day, with who has done it. */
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
    }>(() =>
      d
        .from("sessions")
        .select("id, tutor_id, scheduled_start, scheduled_end, status, zoom_join_url")
        .eq("cohort_id", cohortId)
        .neq("status", "cancelled")
        .order("scheduled_start")
    ),
    classMembersFindings(cohortId).catch(() => []),
  ]);
  const [marks, links, away] = await Promise.all([
    attendanceOf(sessions.map((s) => s.id)),
    // a class with no meeting of its own opens on its tutor's own Zoom link, as on the first screen
    personalZoomLinks(
      d,
      sessions.map((s) => s.tutor_id)
    ).catch(() => new Map<string, string>()),
    awayOf(tutorUserId),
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
    await people(
      members.map((m) => m.user_id),
      "id"
    ),
    (p) => ({
      track: "cohort",
      cohortId,
      joinedAt: members.find((m) => m.user_id === p.id)?.joined_at,
    }),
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
    allPages<{ student_id: string; completed_at: string; result: ExamResult | null }>((from, to) =>
      d
        .from("exam_sittings")
        .select("student_id, completed_at, result")
        .in("student_id", clerkIds)
        .not("completed_at", "is", null)
        .order("completed_at", { ascending: false })
        .range(from, to)
    ),
    classWork(roster, nowMs),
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
    sessions: sessions.map((s) => ({
      id: s.id,
      start: s.scheduled_start,
      end: s.scheduled_end,
      status: s.status,
      joinUrl: s.zoom_join_url ?? links.get(s.tutor_id ?? "") ?? null,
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

/** What was set for the class, the newest first: one row for the same thing with the same day due. */
async function classWork(roster: RosterStudent[], nowMs: number): Promise<ClassWork[]> {
  if (roster.length === 0) return [];
  const d = db();
  const since = new Date(nowMs - WORK_DAYS * 86_400_000).toISOString();
  const [set, runs] = await Promise.all([
    allPages<{
      student_user_id: string;
      title: string;
      kind: string;
      target_id: string | null;
      due_on: string | null;
      status: string;
      created_at: string;
    }>((from, to) =>
      d
        .from("tutor_homework")
        .select("student_user_id, title, kind, target_id, due_on, status, created_at")
        .in(
          "student_user_id",
          roster.map((r) => r.id)
        )
        .neq("status", "cancelled")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .range(from, to)
    ),
    allPages<{ student_id: string; scope: string | null; completed_at: string | null }>(
      (from, to) =>
        d
          .from("quiz_runs")
          .select("student_id, scope, completed_at")
          .in(
            "student_id",
            roster.map((r) => r.clerkId)
          )
          .like("scope", "set72:%")
          .gte("completed_at", since)
          .order("completed_at")
          .range(from, to)
    ),
  ]);
  const clerkOf = new Map(roster.map((r) => [r.id, r.clerkId]));
  const by = new Map<string, ClassWork>();
  for (const h of set) {
    const key = `${h.title} ${h.due_on}`;
    const w = by.get(key) ?? { title: h.title, dueOn: h.due_on, done: 0, of: 0 };
    const mine = runs.filter((r) => r.student_id === clerkOf.get(h.student_user_id));
    w.of++;
    if (h.status === "completed" || finishedAt(h, mine)) w.done++;
    by.set(key, w);
  }
  // one student's own homework is on that student's page, not the class's
  return [...by.values()].filter((w) => w.of > 1 || roster.length === 1).slice(0, 8);
}
