// One class's page: who is in it, every live class with who came, the class's homework, and a
// glance at each student. The caller has checked leadsClass first.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { loadStudentSummary } from "@/lib/portal/student-summary";
import { dayKey } from "@/lib/student/streak";
import { between } from "@/lib/portal/progress";
import { classMissed, spread, startPlan, type ClassSkill, type PlanItem } from "./brief";
import { glance, people } from "./load";
import type { BriefAnswer } from "./rules";
import type { RosterStudent } from "./types";

export interface ClassView {
  id: string;
  name: string;
  status: string;
  members: (RosterStudent & { absent: number; present: number })[];
  sessions: {
    id: string;
    start: string;
    end: string;
    status: string;
    joinUrl: string | null;
    /** users.id to present (true) or absent (false); unmarked students are missing. */
    marks: Record<string, boolean>;
  }[];
  homework: { id: string; title: string; dueAt: string | null }[];
  /** The skills the class missed most since the last class, by how many students missed each. */
  missed: ClassSkill[];
  /** Each student's latest full-length exam, low to high. */
  spread: ReturnType<typeof spread>;
  /** "Teach today" for the class. */
  plan: PlanItem[];
}

/** Most students a class brief reads one by one (each read is the student portal's own loader). */
const BRIEF_MAX = 30;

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
  nowMs = Date.now()
): Promise<ClassView | null> {
  const d = db();
  const { data: cohort } = await d
    .from("cohorts")
    .select("id, name, status")
    .eq("id", cohortId)
    .maybeSingle();
  if (!cohort) return null;
  const [members, sessions, homework] = await Promise.all([
    rows<{ user_id: string }>(
      d.from("cohort_members").select("user_id").eq("cohort_id", cohortId).is("left_at", null)
    ),
    rows<{
      id: string;
      scheduled_start: string;
      scheduled_end: string;
      status: string;
      zoom_join_url: string | null;
    }>(
      d
        .from("sessions")
        .select("id, scheduled_start, scheduled_end, status, zoom_join_url")
        .eq("cohort_id", cohortId)
        .neq("status", "cancelled")
        .order("scheduled_start")
    ),
    rows<{ id: string; title: string; due_at: string | null }>(
      d
        .from("cohort_homework")
        .select("id, title, due_at")
        .eq("cohort_id", cohortId)
        .order("assigned_at", { ascending: false })
        .limit(30)
    ),
  ]);
  const marks = sessions.length
    ? await rows<{ session_id: string; student_user_id: string; present: boolean }>(
        d
          .from("class_attendance")
          .select("session_id, student_user_id, present")
          .in(
            "session_id",
            sessions.map((s) => s.id)
          )
      )
    : [];
  const absent = new Map<string, number>();
  const present = new Map<string, number>();
  for (const m of marks) {
    const into = m.present ? present : absent;
    into.set(m.student_user_id, (into.get(m.student_user_id) ?? 0) + 1);
  }
  const roster = await glance(
    await people(
      members.map((m) => m.user_id),
      "id"
    ),
    () => ({ track: "cohort", cohortId }),
    nowMs,
    absent,
    new Map()
  );
  // the class's brief: every student's answers since the last class, and their latest exam
  const lastClass = sessions.filter((x) => Date.parse(x.scheduled_end) <= nowMs).at(-1);
  const today = dayKey(nowMs);
  const summaries = await Promise.all(
    roster.slice(0, BRIEF_MAX).map((r) => loadStudentSummary(r.clerkId).catch(() => null))
  );
  const answers: BriefAnswer[][] = summaries.map((sum) => {
    if (!sum) return [];
    const st = sum.data.student;
    const from = lastClass
      ? st.days - between(dayKey(lastClass.scheduled_start), today)
      : st.days - 14;
    return (st.sittings ?? [])
      .filter((x) => x.day >= from)
      .flatMap((x) =>
        x.asked.map((q) => ({
          id: q.id,
          day: x.day,
          skill: q.skill,
          right: q.right,
          flagged: q.flagged,
          seconds: q.seconds,
        }))
      );
  });
  const missed = classMissed(answers, -Infinity);
  const saved = await rows<{ items: PlanItem[] }>(
    d
      .from("tutor_session_plans")
      .select("items")
      .eq("tutor_user_id", tutorUserId)
      .eq("cohort_id", cohortId)
      .limit(1)
  );
  const c = cohort as { id: string; name: string; status: string };
  return {
    id: c.id,
    name: c.name,
    status: c.status,
    members: roster.map((r) => ({
      ...r,
      absent: absent.get(r.id) ?? 0,
      present: present.get(r.id) ?? 0,
    })),
    sessions: sessions.map((s) => ({
      id: s.id,
      start: s.scheduled_start,
      end: s.scheduled_end,
      status: s.status,
      joinUrl: s.zoom_join_url,
      marks: Object.fromEntries(
        marks.filter((m) => m.session_id === s.id).map((m) => [m.student_user_id, m.present])
      ),
    })),
    homework: homework.map((h) => ({ id: h.id, title: h.title, dueAt: h.due_at })),
    missed,
    spread: spread(
      summaries.flatMap((sum, i) =>
        sum?.lastExam ? [{ name: roster[i].first, total: sum.lastExam.total }] : []
      )
    ),
    plan: startPlan(
      saved[0]?.items ?? null,
      missed.slice(0, 3).map((m) => ({
        skill: m.skill,
        why: `${m.students} ${m.students === 1 ? "student" : "students"} missed it`,
      }))
    ),
  };
}
