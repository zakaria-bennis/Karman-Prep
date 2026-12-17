// The alert's reads fail closed (review, 2026-12-17): every read the check makes is broken in turn,
// and each time the student gets no alert. And a student with more than 1,000 earlier answers to
// the window's questions still has every one of them counted. The database is an in-memory stand-in
// that keeps the Data API's 1,000-row cap. Every person, answer and question here is invented.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({
  client: null as unknown,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));

import { loadDishonesty } from "./load";

const NOW = Date.parse("2026-12-17T12:00:00Z");
const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();
const pad = (n: number) => String(n).padStart(12, "0");
const qid = (i: number) => `00000000-0000-4000-8000-${pad(i + 1)}`;
const SOFIA = "synthetic_sofia";
const MATE = "synthetic_mate";
const laptop = { width: 1440, height: 900, touch: false, utcOffset: 360 };
const words = Array.from({ length: 90 }, (_, i) => `word${i}`).join(" ");
const viewer = { userId: "u-tutor", admin: false };

type Row = Record<string, unknown>;

/** The robot's sample student (scripts/dev/seed-dishonesty.sql), in memory: a rise after time off
 *  the page, and hard questions right faster than they can be read. */
function tables(): Record<string, Row[]> {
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

/** The client, with the read numbered `failAt` broken; `seen` lists every read in order. */
function client(rows: Record<string, Row[]>, failAt = -1) {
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
  m.client = {
    from(table: string) {
      seen.push(table);
      return seen.length - 1 === failAt ? broken() : memory.client.from(table);
    },
  };
  return seen;
}

const load = () => loadDishonesty(SOFIA, { classmates: true, viewer, nowMs: NOW });

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("the alert's reads", () => {
  it("shows the sample student's card when every read works", async () => {
    const seen = client(tables());
    expect(await load()).not.toBeNull();
    // the classmate and met-before reads are among them
    expect(seen).toEqual(
      expect.arrayContaining([
        "parent_student_links",
        "catalog_practice_responses",
        "question_responses",
        "daily_challenge_answers",
      ])
    );
  });

  it("shows no alert when any one read fails, whichever it is", async () => {
    const all = client(tables());
    await load();
    expect(all.length).toBeGreaterThan(20);
    for (let i = 0; i < all.length; i++) {
      const seen = client(tables(), i);
      expect(await load(), `read ${i + 1}, ${all[i]}`).toBeNull();
      expect(seen[i]).toBe(all[i]);
    }
  });

  it("shows no alert when a read that should be short comes back cut at 1,000 rows", async () => {
    const rows = tables();
    rows.bookings = Array.from({ length: 1000 }, (_, i) => ({
      student_id: "u-sofia",
      status: "booked",
      scheduled_start: iso(NOW - 300 * DAY + i * 60_000),
      scheduled_end: iso(NOW + DAY + i),
    }));
    client(rows);
    expect(await load()).toBeNull();
  });
});

describe("questions met before", () => {
  /** 1,050 earlier answers to the window's questions, then the ones that matter after them. */
  function crowded(withLast: boolean) {
    const rows = tables();
    let n = 0;
    for (let r = 0; r < 75; r++) {
      const id = `r-early-${r}`;
      rows.quiz_runs.push({
        id,
        student_id: SOFIA,
        kind: "practice-set",
        started_at: iso(NOW - 200 * DAY),
      });
      for (let i = 0; i < 14; i++)
        rows.quiz_run_responses.push({
          id: `30000000-0000-4000-8000-${pad(++n)}`,
          run_id: id,
          ordinal: i,
          question_id: qid(i),
          skill_id: "m-solving-linear-equations",
          difficulty: 6,
          student_answer: "C",
          is_correct: false,
          used_hint: false,
          response_time_seconds: 60,
          answered_at: iso(NOW - 200 * DAY + i * 1000),
        });
    }
    if (withLast) {
      rows.quiz_runs.push({
        id: "r-early-last",
        student_id: SOFIA,
        kind: "practice-set",
        started_at: iso(NOW - 150 * DAY),
      });
      for (let i = 0; i < 19; i++)
        rows.quiz_run_responses.push({
          id: `90000000-0000-4000-8000-${pad(i)}`,
          run_id: "r-early-last",
          ordinal: i,
          question_id: qid(i + 28),
          skill_id: "m-solving-linear-equations",
          difficulty: 6,
          student_answer: "B",
          is_correct: true,
          used_hint: false,
          response_time_seconds: 60,
          answered_at: iso(NOW - 150 * DAY + i * 1000),
        });
    }
    return rows;
  }

  it("reads past the first 1,000 earlier answers", async () => {
    client(crowded(false));
    expect(await load()).not.toBeNull();
    // the answers that excuse her sort after 1,050 others: a cut read would miss them
    client(crowded(true));
    expect(await load()).toBeNull();
  });

  it("counts skill practice, lesson quizzes and the daily challenge as met before", async () => {
    const met = (rows: Record<string, Row[]>, at: number) => {
      rows.catalog_practice_sessions.push({ id: "p1", student_id: SOFIA });
      rows.quiz_attempts.push({ id: "a1", student_id: SOFIA });
      for (let i = 28; i < 47; i++) {
        const store = i % 3;
        if (store === 0)
          rows.catalog_practice_responses.push({
            id: `40000000-0000-4000-8000-${pad(i)}`,
            session_id: "p1",
            question_id: qid(i),
            answered_at: iso(at),
          });
        else if (store === 1)
          rows.question_responses.push({
            id: `50000000-0000-4000-8000-${pad(i)}`,
            attempt_id: "a1",
            question_id: qid(i),
            answered_at: iso(at),
          });
        else
          rows.daily_challenge_answers.push({
            day: iso(at).slice(0, 10),
            subject: `math-${i}`,
            student_id: SOFIA,
            question_id: qid(i),
            answered_at: iso(at),
          });
      }
      return rows;
    };
    client(met(tables(), NOW - 20 * DAY));
    expect(await load()).toBeNull();
    // met there only after the set: still a first meeting in the set
    client(met(tables(), NOW - DAY / 4));
    expect(await load()).not.toBeNull();
  });
});
