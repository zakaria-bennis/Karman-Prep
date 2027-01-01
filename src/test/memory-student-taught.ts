// memory-student.ts's made-up student, taught: in a cohort class with a tutor of their own, or in a school's
// class. Each has work of every kind a teacher can set, open, done and late.
import { SKILLS72 } from "@/lib/skills/ids72";
import { CATALOG_SKILLS, SKILL_DOMAINS } from "@/data/curriculum/skill-catalog";
import { addDayKey } from "@/lib/dates/calendar-days";
import { dayKey } from "@/lib/student/streak";
import { weekEnd } from "@/lib/portal/review-set-rules";
import { MADE_UP, memoryStudent } from "./memory-student";

type Row = Record<string, unknown>;
const id = (n: number) => `000000f0-0000-4000-8000-${String(n).padStart(12, "0")}`;

export function taughtStudent(by: "cohort" | "school", nowMs: number): Record<string, Row[]> {
  const { clerkId, userId } = MADE_UP;
  const today = dayKey(nowMs);
  const day = (n: number) => addDayKey(today, n);
  const iso = (days: number) => new Date(nowMs + days * 86_400_000).toISOString();
  const [tutor, classId] = [id(1), id(2)];
  // school seats and tutor codes hold the "practice" plan as a grant (plans/catalog.ts GIVEN_PRO)
  const base = memoryStudent({ nowMs, plan: by === "cohort" ? "cohort" : "practice" });
  const people = [
    ...base.users,
    { id: tutor, clerk_id: "user_invented_tutor", role: "tutor", first_name: "Tutor" },
  ];
  if (by === "school")
    return {
      ...base,
      users: people,
      subscriptions: [],
      plan_grants: [
        {
          id: id(3),
          user_id: clerkId,
          plan_id: "practice",
          source: "school",
          source_ref: "invented",
          sponsor_user_id: null,
          starts_at: iso(-90),
          expires_at: null,
          revoked_at: null,
          created_at: iso(-90),
        },
      ],
      schools: [{ id: id(6), free_until: day(200), billing_status: "free_year" }],
      school_classes: [{ id: classId, name: "Period 3", archived_at: null, school_id: id(6) }],
      school_seats: [
        { class_id: classId, student_user_id: userId, joined_at: iso(-90), removed_at: null },
      ],
      school_assignments: [
        { kind: "skill_practice", target_id: SKILLS72[4].id, title: "Practice", due: 3 },
        { kind: "domain_quiz", target_id: SKILL_DOMAINS[0].id, title: "Domain quiz", due: 0 },
        { kind: "full_length_test", target_id: null, title: "Practice test", due: -4 },
      ].map(({ due, ...a }, i) => ({
        ...a,
        id: id(10 + i),
        class_id: classId,
        due_on: day(due),
        created_at: iso(due - 7),
        student_user_ids: null,
        cancelled_at: null,
      })),
    };
  return {
    ...base,
    users: people,
    cohorts: [{ id: classId, sat_date: day(40) }],
    cohort_members: [
      { cohort_id: classId, user_id: userId, joined_at: iso(-24 * 40), left_at: null },
    ],
    tutor_assignments: [
      { id: id(4), student_user_id: userId, tutor_user_id: tutor, ended_at: null },
    ],
    cohort_homework: [
      {
        id: id(5),
        cohort_id: classId,
        title: "Read the guide",
        body: "Pages one to four",
        due_at: iso(2),
        created_by_user_id: tutor,
      },
    ],
    tutor_homework: [
      { kind: "skill_practice", target_id: SKILLS72[6].id, due: 1, status: "assigned" },
      { kind: "skill_practice", target_id: CATALOG_SKILLS[2].id, due: -9, status: "completed" },
      { kind: "domain_quiz", target_id: SKILL_DOMAINS[1].id, due: -3, status: "assigned" },
      { kind: "full_length_test", target_id: null, due: 5, status: "assigned" },
      { kind: "skill_practice", target_id: SKILLS72[9].id, due: 2, status: "cancelled" },
    ].map(({ due, ...work }, i) => ({
      ...work,
      id: id(20 + i),
      student_user_id: userId,
      assigned_by_user_id: tutor,
      title: null,
      note: i === 0 ? "Take your time" : null,
      due_on: day(due),
      completed_at: work.status === "completed" ? iso(due) : null,
      created_at: iso(due - 7),
    })),
    catalog_assignments: [
      {
        id: id(30),
        educator_clerk_id: "user_invented_tutor",
        student_clerk_id: clerkId,
        catalog_skill_id: CATALOG_SKILLS[4].id,
        title: null,
        status: "active",
        due_at: iso(4),
        created_at: iso(-2),
      },
    ],
    catalog_assignment_items: [1, 2, 3].map((n) => ({ id: id(40 + n), assignment_id: id(30) })),
    review_sets: [
      {
        id: id(50),
        student_id: clerkId,
        week_of: weekEnd(today),
        skill_ids: [SKILLS72[1].id, SKILLS72[8].id],
        size: 10,
        status: "sent",
        sent_at: iso(-1),
      },
    ],
    sessions: [-7, 2].map((n, i) => ({
      id: id(60 + i),
      cohort_id: classId,
      tutor_id: tutor,
      status: "scheduled",
      scheduled_start: iso(n),
      scheduled_end: iso(n + 0.05),
      zoom_join_url: "https://example.com/class",
      zoom_recording_url: n < 0 ? "https://example.com/recording" : null,
    })),
  };
}
