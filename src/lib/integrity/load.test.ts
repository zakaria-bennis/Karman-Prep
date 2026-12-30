// The alert's reads fail closed (review, 2026-12-17): every read the check makes, and the save, is
// broken in turn, and each time the student gets no alert and nothing is saved. And a student with more than 1,000 earlier answers to
// the window's questions still has every one of them counted. The database is an in-memory stand-in
// that keeps the Data API's 1,000-row cap. Every person, answer and question here is invented.
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  client,
  DAY,
  iso,
  NOW,
  pad,
  qid,
  SOFIA,
  tables,
  viewer,
  type Row,
} from "@/test/integrity-fixture";

const m = vi.hoisted(() => ({
  client: null as unknown,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));

import { loadDishonesty } from "./saved";

const use = (rows: Record<string, Row[]>, failAt = -1) => {
  const c = client(rows, failAt);
  m.client = c.db;
  return c.seen;
};
const load = () => loadDishonesty(SOFIA, { classmates: "c1", viewer, nowMs: NOW });

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("the alert's reads", () => {
  it("shows the sample student's card when every read works", async () => {
    const seen = use(tables());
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
    const all = use(tables());
    await load();
    expect(all.length).toBeGreaterThan(20);
    // the last request is the save itself
    expect(all.at(-1)).toBe("integrity_results");
    for (let i = 0; i < all.length; i++) {
      const rows = tables();
      const seen = use(rows, i);
      expect(await load(), `read ${i + 1}, ${all[i]}`).toBeNull();
      expect(seen[i]).toBe(all[i]);
      // nothing half made is kept
      expect(rows.integrity_results, `read ${i + 1}`).toEqual([]);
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
    use(rows);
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
    use(crowded(false));
    expect(await load()).not.toBeNull();
    // the answers that excuse her sort after 1,050 others: a cut read would miss them
    use(crowded(true));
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
    use(met(tables(), NOW - 20 * DAY));
    expect(await load()).toBeNull();
    // met there only after the set: still a first meeting in the set
    use(met(tables(), NOW - DAY / 4));
    expect(await load()).not.toBeNull();
  });
});

it("compares nobody in a class the student is not in now, and saves nothing when only looking", async () => {
  const seen = use(tables());
  await loadDishonesty(SOFIA, { classmates: "c-other", viewer, readOnly: true, nowMs: NOW });
  expect(seen).not.toContain("parent_student_links");
  expect(seen.at(-1)).not.toBe("integrity_results");
});
