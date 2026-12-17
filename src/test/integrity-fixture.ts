// A sample student for the dishonesty tests, in memory: the robot's Sofia Reyes
// (scripts/dev/seed-dishonesty.sql), a rise after time off the page and hard questions right faster
// than they can be read, with a classmate who missed the same questions. Every person, answer and
// question is invented.
import { memorySupabase } from "./memory-supabase";

export const NOW = Date.parse("2026-12-17T12:00:00Z");
export const DAY = 86_400_000;
export const iso = (ms: number) => new Date(ms).toISOString();
export const pad = (n: number) => String(n).padStart(12, "0");
export const qid = (i: number) => `00000000-0000-4000-8000-${pad(i + 1)}`;
export const SOFIA = "synthetic_sofia";
const MATE = "synthetic_mate";
const laptop = { width: 1440, height: 900, touch: false, utcOffset: 360 };
const words = Array.from({ length: 90 }, (_, i) => `word${i}`).join(" ");
export const viewer = { userId: "u-tutor", admin: false };

export type Row = Record<string, unknown>;

/** The robot's sample student (scripts/dev/seed-dishonesty.sql), in memory: a rise after time off
 *  the page, and hard questions right faster than they can be read. */
export function tables(): Record<string, Row[]> {
  const t: Record<string, Row[]> = {
    users: [
      { id: "u-sofia", clerk_id: SOFIA, first_name: "Sofia", last_name: "Reyes" },
      { id: "u-mate", clerk_id: MATE, first_name: "Ana", last_name: "Lopez" },
      { id: "u-tutor", clerk_id: "synthetic_tutor", first_name: "Tess", last_name: "Hale" },
    ],
    quiz_questions: Array.from({ length: 47 }, (_, i) => ({
      id: qid(i),
      difficulty_level: 6,
      answer_format: "multiple_choice",
      question_text: "Which choice is right?",
      passage: words,
      passage_a: null,
      passage_b: null,
      passage_intro: null,
    })),
    question_skills72: [],
    quiz_runs: [],
    quiz_run_responses: [],
    quiz_response_signals: [],
    exam_sittings: [],
    exam_responses: [],
    student_settings: [{ user_id: "u-sofia", prefs: {} }],
    integrity_dismissals: [],
    bookings: [],
    cohort_members: [
      { cohort_id: "c1", user_id: "u-sofia", left_at: null },
      { cohort_id: "c1", user_id: "u-mate", left_at: null },
    ],
    sessions: [],
    parent_student_links: [{ parent_user_id: "u-parent", student_user_id: "u-sofia" }],
    catalog_practice_sessions: [],
    catalog_practice_responses: [],
    quiz_attempts: [],
    question_responses: [],
    daily_challenge_answers: [],
    integrity_results: [],
  };
  const run = (id: string, at: number, kind = "practice-set") =>
    t.quiz_runs.push({ id, student_id: SOFIA, kind, started_at: iso(at) });
  let n = 0;
  const answer = (
    runId: string,
    i: number,
    q: number,
    at: number,
    pick: string,
    right: boolean,
    k: { active: number; away: number; first?: string }
  ) => {
    t.quiz_run_responses.push({
      id: `10000000-0000-4000-8000-${pad(++n)}`,
      run_id: runId,
      ordinal: i,
      question_id: qid(q),
      skill_id: "m-solving-linear-equations",
      difficulty: 6,
      student_answer: pick,
      is_correct: right,
      used_hint: false,
      response_time_seconds: Math.round(k.active / 1000),
      answered_at: iso(at),
    });
    t.quiz_response_signals.push({
      run_id: runId,
      question_id: qid(q),
      student_id: SOFIA,
      active_ms: k.active,
      away_ms: k.away,
      aways: k.away > 0 ? 1 : 0,
      answered_ms: k.active,
      first_pick: k.first ?? pick,
      last_pick: pick,
      pastes: 0,
      copies: 0,
      screenshot_keys: 0,
      tool_keys: 0,
      device: laptop,
      updated_at: iso(at),
    });
  };
  run("r-old", NOW - 40 * DAY);
  run("r-base", NOW - 10 * DAY);
  run("r-fast", NOW - 2 * DAY);
  run("r-away", NOW - DAY, "daily-ten");
  for (let i = 0; i < 28; i++) {
    const old = i < 14;
    const right = old ? i < 4 : i < 17;
    const at = NOW - (old ? 40 : 10) * DAY + (i % 14) * 120_000;
    answer(old ? "r-old" : "r-base", i % 14, i, at, right ? "B" : "C", right, {
      active: 70_000,
      away: 0,
    });
  }
  for (let i = 0; i < 8; i++)
    answer("r-fast", i, i + 28, NOW - 2 * DAY + i * 40_000, i < 5 ? "B" : "C", i < 5, {
      active: i < 5 ? 1700 + i * 200 : 65_000,
      away: 0,
    });
  for (let i = 0; i < 11; i++)
    answer("r-away", i, i + 36, NOW - DAY + i * 90_000, "B", true, {
      active: 12_000 + ((i * 7) % 11) * 6000,
      away: 35_000 + i * 2400,
      first: i < 6 ? "A" : "B",
    });
  // a classmate who missed the same questions, with other answers
  t.quiz_runs.push({
    id: "r-mate",
    student_id: MATE,
    kind: "practice-set",
    started_at: iso(NOW - 10 * DAY),
  });
  for (let i = 17; i < 28; i++)
    t.quiz_run_responses.push({
      id: `20000000-0000-4000-8000-${pad(i)}`,
      run_id: "r-mate",
      ordinal: i,
      question_id: qid(i),
      skill_id: "m-solving-linear-equations",
      difficulty: 6,
      student_answer: "D",
      is_correct: false,
      used_hint: false,
      response_time_seconds: 60,
      answered_at: iso(NOW - 10 * DAY + i * 60_000),
    });
  return t;
}

/** A client on these rows, with the request numbered `failAt` broken; `seen` lists every request
 *  in order, and `memory` counts them. */
export function client(rows: Record<string, Row[]>, failAt = -1) {
  const memory = memorySupabase(rows);
  const seen: string[] = [];
  const broken = (): unknown =>
    new Proxy(
      {},
      {
        get: (_, key) =>
          key === "then"
            ? (ok: (v: unknown) => unknown) => ok({ data: null, error: { message: "down" } })
            : () => broken(),
      }
    );
  const db = {
    from(table: string) {
      seen.push(table);
      return seen.length - 1 === failAt ? broken() : memory.client.from(table);
    },
  };
  return { db, seen, memory };
}
