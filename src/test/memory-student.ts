// A made-up student with months of work, in the shape the database keeps it, for memory-supabase.ts: the
// tests that count what a portal load reads (src/lib/portal/load-calls.test.ts) and the check that a new
// loader draws the same portal as an old one (scripts/dev/portal-same/). Everything is worked out from
// `nowMs` and fixed numbers, so the same call always makes the same student.
import { SKILLS72 } from "@/lib/skills/ids72";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { dayKey } from "@/lib/student/streak";
import { addDayKey } from "@/lib/dates/calendar-days";
import { challengeDayKey } from "@/lib/daily-challenge/selection";
import { sundayOf } from "@/lib/study-plan/engine";
import { PLACEMENT_FORM } from "@/lib/exams/placement";

type Row = Record<string, unknown>;

export const MADE_UP = {
  clerkId: "user_invented_busy",
  userId: "00000000-0000-4000-8000-000000000001",
} as const;

const DAY = 86_400_000;
const hex = (n: number, width: number) => n.toString(16).padStart(width, "0");
const uuid = (kind: number, n: number) => `${hex(kind, 8)}-0000-4000-8000-${hex(n, 12)}`;

type Shape = {
  nowMs: number;
  plan?: "pro" | "free" | "practice" | "cohort" | "private-10";
  /** Days with work, back from today. */
  days?: number;
  /** Today's list of the study plan is kept already (an ordinary second visit). */
  planned?: boolean;
  /** One finished run's coins are still owed, so the student's own load banks them. */
  owed?: boolean;
};

export function memoryStudent({
  nowMs,
  plan = "pro",
  days = 60,
  planned = true,
  owed = false,
}: Shape): Record<string, Row[]> {
  const { clerkId, userId } = MADE_UP;
  const iso = (daysAgo: number, minutes = 0) =>
    new Date(nowMs - daysAgo * DAY - 3 * 3_600_000 + minutes * 60_000).toISOString();
  const today = dayKey(nowMs);

  // a bank of 700 questions over all the skills; one in twenty is a variant of the one before it
  const quiz_questions: Row[] = [];
  const answer_choices: Row[] = [];
  const question_skills72: Row[] = [];
  for (let n = 0; n < 700; n++) {
    const id = uuid(1, n);
    const variant = n % 20 === 7;
    const typed = n % 9 === 4;
    quiz_questions.push({
      id,
      origin: variant ? "generated" : "imported",
      generator: variant ? { checks: { variant_family: `vf:${uuid(1, n - 1)}` } } : null,
      pool: n % 7 === 3 ? "test" : "practice",
      is_live: true,
      servable: true,
      publish_status: "publish_ready",
      question_text: `Invented question ${n}`,
      correct_answer: typed ? String(n) : "ABCD"[n % 4],
      difficulty_level: 1 + (n % 7),
      answer_format: typed ? "numeric_entry" : "multiple_choice",
      explanation_text: `Invented explanation ${n}`,
    });
    for (const letter of typed ? [] : ["A", "B", "C", "D"])
      answer_choices.push({
        id: uuid(2, n * 4 + "ABCD".indexOf(letter)),
        question_id: id,
        letter,
        choice_text: `Choice ${letter}`,
      });
    // a few questions have no tag yet, and fall back to the old sub-skills
    if (n % 25 !== 11)
      question_skills72.push({ question_id: id, skill_id: SKILLS72[n % SKILLS72.length].id });
  }
  const catalogOf = (n: number) => CATALOG_SKILLS[n % CATALOG_SKILLS.length].id;
  const given = (n: number, right: boolean) => {
    const key = String(quiz_questions[n].correct_answer);
    if (right) return key;
    return /^[A-D]$/.test(key) ? "ABCD"[(n + 1) % 4] : String(n + 1);
  };

  const quiz_runs: Row[] = [];
  const quiz_run_responses: Row[] = [];
  const quiz_run_picks: Row[] = [];
  const quiz_response_signals: Row[] = [];
  const student_point_awards: Row[] = [];
  const student_coin_awards: Row[] = [];
  let asked = 0;
  const run = (
    daysAgo: number,
    kind: string,
    size: number,
    more: { scope?: string; key?: string; play?: Row; result?: Row; open?: boolean; at?: number }
  ) => {
    const n = quiz_runs.length;
    const id = uuid(3, n);
    const start = more.at ?? (n % 5) * 11;
    const answers: Row[] = [];
    for (let i = 0; i < (more.open ? Math.ceil(size / 2) : size); i++) {
      asked++;
      const q = (asked * 7) % quiz_questions.length;
      const right = (asked * 5) % 8 > 2;
      const row = {
        id: uuid(4, asked),
        run_id: id,
        ordinal: i,
        section_key: size > 20 && i >= size / 2 ? "math" : "main",
        question_id: quiz_questions[q].id,
        skill_id: catalogOf(q),
        difficulty: 1 + (q % 7),
        student_answer: given(q, right),
        is_correct: right,
        used_hint: asked % 17 === 0,
        answered_at: iso(daysAgo, start + i),
        response_time_seconds: 20 + (asked % 90),
      };
      if (answers.some((a) => a.question_id === row.question_id)) continue;
      answers.push(row);
      if (asked % 3 === 0)
        quiz_response_signals.push({
          run_id: id,
          question_id: row.question_id,
          student_id: clerkId,
          active_ms: 15_000 + (asked % 60) * 1000,
          first_action_ms: 4000,
          picks: [
            { choice: "B", at: 4000 },
            { choice: row.student_answer, at: 9000 },
          ],
          crossed: [{ choice: "D", on: true, at: 5000 }],
          updated_at: row.answered_at,
        });
      if (right && asked % 4 === 0)
        student_point_awards.push({
          award_key: `run:${id}:${row.question_id}`,
          student_id: clerkId,
          skill_id: row.skill_id,
          points: 10,
          created_at: row.answered_at,
        });
    }
    quiz_run_responses.push(...answers);
    const right = answers.filter((a) => a.is_correct).length;
    quiz_runs.push({
      id,
      student_id: clerkId,
      kind,
      run_key: more.key ?? `${kind}:${n}`,
      scope: more.scope ?? null,
      started_at: iso(daysAgo, start),
      completed_at: more.open ? null : iso(daysAgo, start + size + 1),
      form: {
        title: kind === "domain-quiz" ? "Algebra" : undefined,
        play: more.play,
        sections: [{ questionIds: Array.from({ length: size }, (_, i) => uuid(1, i)) }],
      },
      answered_snapshots: [],
      result: more.open ? null : { right, total: size, ...more.result },
    });
    if (!more.open && kind !== "diagnostic")
      student_coin_awards.push({
        award_key: `run:${id}`,
        student_id: clerkId,
        source: kind === "daily-ten" ? "daily-ten" : "skill-set",
        coins: 40 + n,
        created_at: iso(daysAgo, start + size + 1),
      });
  };

  run(days, "diagnostic", 40, {
    scope: "level-check",
    result: {
      predicted: { reading: 560, math: 540, total: 1100 },
      tested72: SKILLS72.slice(0, 30).map((s, i) => ({ id: s.id, right: i % 3, total: 2 })),
    },
  });
  for (let d = days - 1; d >= 0; d--) {
    const day = addDayKey(today, -d);
    if (d % 9 !== 5 && d !== 0) run(d, "daily-ten", 10, { scope: day, key: `daily-ten:${day}` });
    const skill = SKILLS72[(d * 5) % SKILLS72.length];
    if (d % 2 === 0)
      run(d, "practice-set", 8, {
        scope: `set72:${skill.id}`,
        play: { mode: "set", skillId: skill.id },
        result: { play: { level: { from: d % 3, to: (d % 3) + (d % 4 === 0 ? 1 : 0) } } },
      });
    if (d % 11 === 3)
      run(d, "time-trial", 12, {
        scope: "trial",
        play: { mode: "trial", scope: { skillIds: [skill.id] } },
        result: { trial: { multiplier: 2, held: d % 2 === 0 } },
      });
    if (d % 13 === 4)
      run(d, "practice-set", d % 26 === 4 ? 6 : 1, {
        scope: "review:log",
        play: { mode: "review" },
      });
    if (d % 14 === 6)
      run(d, "practice-set", 9, { scope: "endless:Math", play: { mode: "endless" } });
  }
  run(3, "domain-quiz", 12, { scope: "algebra", at: 70 });
  run(1, "practice-set", 8, {
    scope: `set72:${SKILLS72[3].id}`,
    play: { mode: "set", skillId: SKILLS72[3].id },
    open: true,
  });
  run(0, "daily-ten", 10, { scope: today, key: `daily-ten:${today}`, open: true });
  quiz_run_picks.push({ run_id: quiz_runs.at(-1)!.id, question_id: uuid(1, 9), answer: "A" });
  if (owed) {
    const last = quiz_runs.findLast((r) => r.kind === "daily-ten" && r.completed_at)!;
    const kept = student_coin_awards.findIndex((a) => a.award_key === `run:${last.id}`);
    student_coin_awards.splice(kept, 1);
    (last.result as Row).play = {
      mode: "daily",
      coins: {
        total: 0,
        multiplier: 1,
        lines: [],
        unpaid: {
          day: String(last.scope),
          source: "daily-ten",
          lines: [{ label: "Daily 10", coins: 50 }],
          streakDay: String(last.scope),
        },
      },
    };
  }

  // the placement exam and three full-length ones, all finished
  const section = (score: number) => ({
    score,
    low: score - 30,
    high: score + 30,
    right: 34,
    scored: 45,
    route: "harder",
    theta: 0.4,
    se: 0.2,
    domains: [],
  });
  const exam_sittings: Row[] = [];
  const exam_responses: Row[] = [];
  for (const [i, form] of [PLACEMENT_FORM, 101, 102, 103].entries()) {
    const id = uuid(5, i);
    const ago = [55, 40, 25, 10][i];
    exam_sittings.push({
      id,
      student_id: clerkId,
      form,
      started_at: iso(ago),
      completed_at: iso(ago, 134),
      coins: i === 0 ? 0 : 600 + i,
      result: {
        version: 1,
        form,
        total: 1140 + i * 30,
        reading: section(580 + i * 10),
        math: section(560 + i * 20),
        reinforce: SKILLS72.slice(i, i + 4).map((s, k) => ({
          skillId: s.id,
          name: s.name,
          points: 40 - k * 10,
          exact: 40 - k * 10,
        })),
        held: i === 3 ? [{ skillId: SKILLS72[9].id, name: SKILLS72[9].name, total: 2 }] : [],
      },
    });
    for (let k = 0; k < 98; k++) {
      const q = (i * 98 + k * 3) % quiz_questions.length;
      const right = k % 4 !== 1;
      exam_responses.push({
        sitting_id: id,
        question_id: quiz_questions[q].id,
        module: ["rw1", "rw2", "m1", "m2"][k < 27 ? 0 : k < 54 ? 1 : k < 76 ? 2 : 3],
        position: k < 27 ? k : k < 54 ? k - 27 : k < 76 ? k - 54 : k - 76,
        answer: k % 24 === 23 ? null : given(q, right),
        is_correct: right,
        trial: k % 12 === 5,
        seconds: 30 + (k % 70),
        path: k % 2 ? { firstMs: 3000, picks: [{ choice: "A", at: 3000 }], crossed: [] } : null,
      });
    }
  }

  const daily_challenge_answers: Row[] = [];
  for (let d = days; d >= 0; d--)
    for (const subject of ["math", "reading"]) {
      if ((d % 10 === 8 && subject === "reading") || (d === 0 && subject === "math")) continue;
      daily_challenge_answers.push({
        day: challengeDayKey(new Date(nowMs - d * DAY)),
        subject,
        student_id: clerkId,
        question_id: uuid(1, d),
        student_answer: "B",
        is_correct: d % 3 !== 0,
        answered_at: iso(d, 5),
        active_ms: d % 6 === 0 ? null : 42_000,
      });
    }

  const catalog_practice_sessions: Row[] = [];
  const catalog_practice_responses: Row[] = [];
  for (let s = 0; s < 8; s++) {
    const id = uuid(6, s);
    catalog_practice_sessions.push({
      id,
      student_id: clerkId,
      skill_id: catalogOf(s * 3),
      assignment_id: null,
      started_at: iso(80 + s),
      completed_at: s === 5 ? null : iso(80 + s, 20),
      answered_snapshots: [],
    });
    for (let k = 0; k < 10; k++)
      catalog_practice_responses.push({
        id: uuid(7, s * 10 + k),
        session_id: id,
        question_id: quiz_questions[(s * 31 + k) % 700].id,
        ordinal: k,
        student_answer: "A",
        is_correct: k % 3 !== 0,
        answered_at: iso(80 + s, k),
        response_time_seconds: 40 + k,
      });
  }

  const study_plan_days: Row[] = [];
  for (let d = 30; d >= (planned ? 0 : 1); d--) {
    const day = addDayKey(today, -d);
    const skill = SKILLS72[(d * 5) % SKILLS72.length].id;
    study_plan_days.push({
      user_id: userId,
      day,
      tasks: [
        { id: `set:${skill}:${day}`, type: "set", skillId: skill, why: "Next", since: day },
        {
          id: `lesson:${skill}:${day}`,
          type: "lesson",
          skillId: skill,
          why: "New",
          since: day,
          done: d % 3 === 0,
        },
        { id: `cards:${day}`, type: "cards", skillId: "transitions-1", why: "", since: day },
      ],
    });
  }

  const seat =
    plan === "pro" || plan === "practice" || plan === "free"
      ? []
      : [
          {
            id: uuid(8, 1),
            user_id: clerkId,
            plan_id: plan,
            source: "admin",
            source_ref: "invented",
            sponsor_user_id: null,
            starts_at: iso(90),
            expires_at: null,
            revoked_at: null,
            created_at: iso(90),
          },
        ];
  return {
    users: [
      {
        id: userId,
        clerk_id: clerkId,
        role: "student",
        first_name: "Invented",
        last_name: "Student",
        email: "invented@example.com",
        sat_test_date: addDayKey(today, 60),
        goal_sat_score: 1400,
        onboarding_completed_at: iso(90),
      },
    ],
    student_settings: [
      {
        user_id: userId,
        prefs: { studyPlan: { hours: 5, days: [0, 1, 3, 5] } },
        welcomed_at: iso(90),
      },
    ],
    subscriptions:
      plan === "pro" || plan === "practice"
        ? [
            {
              id: 1,
              user_id: clerkId,
              plan_id: plan,
              status: "active",
              current_period_end: iso(-20),
              stripe_subscription_id: "sub_invented",
            },
          ]
        : [],
    plan_grants: seat,
    quiz_questions,
    answer_choices,
    question_skills72,
    quiz_runs,
    quiz_run_responses,
    quiz_run_picks,
    quiz_response_signals,
    exam_sittings,
    exam_responses,
    exam_pace_norms: SKILLS72.slice(0, 20).map((s) => ({
      skill_id: s.id,
      band: "medium",
      median_seconds: 61,
    })),
    daily_challenge_answers,
    catalog_practice_sessions,
    catalog_practice_responses,
    student_point_awards,
    student_coin_awards,
    student_reward_boxes: [{ id: 1, student_id: clerkId, cost: 300, bonus: 50 }],
    portal_rewards: [
      {
        student_id: clerkId,
        spent: 500,
        owned: ["hat"],
        passes: { saver: 1 },
        face: "fox",
        outfit: { head: "hat" },
      },
    ],
    student_streak_saves: [
      { student_id: clerkId, day: addDayKey(today, -5) },
      { student_id: clerkId, day: addDayKey(today, -14) },
    ],
    student_skill_levels: CATALOG_SKILLS.slice(0, 12).map((s, i) => ({
      student_id: clerkId,
      skill_id: s.id,
      level: i % 4,
      run: 1,
      answered: 9,
      last_practiced_at: iso(i * 4),
    })),
    student_skill72_levels: SKILLS72.slice(0, 40).map((s, i) => ({
      student_id: clerkId,
      skill_id: s.id,
      level: i % 5,
      sets: i,
      at_risk: i % 9 === 4,
    })),
    skill72_reachable_counts: SKILLS72.map((s, i) => ({
      skill_id: s.id,
      cells: [
        { level: 3, generated: false, practice_plan: true, questions: 40 + i },
        { level: 7, generated: false, practice_plan: false, questions: 12 },
      ],
    })),
    time_trial_runs: [{ id: 1, student_id: clerkId, started_at: iso(33) }],
    diagnostic_results: [
      {
        id: 1,
        user_id: userId,
        taken_at: iso(95),
        score_range_low: 980,
        score_range_high: 1060,
      },
    ],
    sat_dates: [30, 60, 120].map((d) => ({ test_date: addDayKey(today, d) })),
    lesson_progress: SKILLS72.slice(0, 5).map((s, i) => ({
      user_id: userId,
      lesson_id: s.id,
      place: "end",
      parts: ["a"],
      done_at: i % 2 ? null : iso(20 + i),
      updated_at: iso(20 + i),
    })),
    study_plans: [
      {
        user_id: userId,
        started_on: addDayKey(today, -30),
        // this week's focus is kept with the first list of the week
        focus: planned
          ? { week: sundayOf(today), skills: [SKILLS72[2].id, SKILLS72[40].id] }
          : null,
      },
    ],
    study_plan_days,
    student_notes: [
      {
        id: uuid(9, 1),
        student_user_id: userId,
        skill_id: SKILLS72[2].id,
        kind: "mistake",
        note: "Mixes up the signs",
        source: "tutor",
        seen_in: [uuid(1, 2), uuid(1, 5)],
        last_on: addDayKey(today, -3),
      },
    ],
    question_remixes: [{ id: uuid(10, 1), skill72: SKILLS72[2].id, level: 1 }],
    question_remix_tries: [
      {
        student_id: clerkId,
        remix_id: uuid(10, 1),
        is_correct: true,
        answered_at: iso(2),
      },
    ],
    student_saved_questions: [
      { student_id: clerkId, question_id: uuid(1, 7), source: "bookmark" },
      { student_id: clerkId, question_id: uuid(1, 14), source: "tutor_flag" },
    ],
    pro_guarantees:
      plan === "pro"
        ? [
            {
              id: uuid(11, 1),
              student_clerk_id: clerkId,
              start_score: 1100,
              start_report_id: uuid(12, 1),
              start_day: addDayKey(today, -50),
              lapsed_day: null,
              pro_ended_day: null,
              voided_at: null,
            },
          ]
        : [],
    pro_guarantee_claims: [],
    score_reports: [
      {
        id: uuid(12, 1),
        student_clerk_id: clerkId,
        kind: "before",
        created_at: iso(50),
        read_total: 1100,
        read_test_date: addDayKey(today, -70),
        student_total: null,
        student_test_date: null,
        corrected_at: null,
        review_verdict: "real",
      },
    ],
  };
}
