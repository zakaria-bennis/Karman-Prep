/*
 * Server only. Question statistics learn from exam answers (the SAT engine's calibrator, PR 281). After a
 * sitting finishes, every question of that form is recalibrated from the form's finished sittings that were
 * really taken (`takenSittings`: one left blank or walked away from teaches nothing about its questions):
 * 1. the takers' mean and SD, from the scored questions at their current values;
 * 2. every question (trial questions included, which is what they are for), with that population held
 *    fixed and priors centred on each question's cold-start values from its 1 to 7 rating.
 * The results go to quiz_questions.calib_* (column-only updates). Scoring blends them in by how many answers
 * back them (src/lib/sat-engine/params.ts), and not at all until a question has 50 (founder, 2026-12-29).
 * An exam on hold learns nothing (learning-hold.ts).
 * Measured on invented students (calibration.test.ts), the same answers then score at most 30 points
 * differently.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";
import {
  calibrate,
  estimatePopulation,
  type Answer,
  type CalibrationResult,
} from "@/lib/sat-engine/calibrate";
import {
  RESPONSES_NEEDED,
  coldStartParams,
  paramsOf,
  type EngineItem,
} from "@/lib/sat-engine/params";
import { learningOnHold } from "./learning-hold";
import { loadExamQuestions } from "./questions";
import { NORM_MIN_ANSWERS, bandOf, median } from "./pacing";
import { skill72Tags } from "./store";

export const CALIBRATION_MODEL = "karman-3pl-em-exams-v1";
/** Below this many sittings of a form that were really taken, nothing is written. */
export const MIN_SITTINGS = RESPONSES_NEEDED;
/** A sitting was really taken when each of the exam's four modules has at least this share answered. */
export const TAKEN_SHARE = 0.5;
const MODULES = ["rw1", "rw2", "m1", "m2"];

type Graded = {
  sitting_id: string;
  question_id: string;
  module: string;
  answer: string | null;
  is_correct: boolean;
  trial: boolean;
};

/** The sittings that were really taken. A blank question is graded wrong, as on the SAT, so a sitting handed in
 *  blank, or left after a module, would say that every question in it is harder than it is. */
export function takenSittings(
  rows: readonly Pick<Graded, "sitting_id" | "module" | "answer">[]
): Set<string> {
  const asked = new Map<string, { all: number; answered: number }>();
  for (const row of rows) {
    const key = `${row.sitting_id}:${row.module}`;
    const m = asked.get(key) ?? { all: 0, answered: 0 };
    m.all++;
    if (row.answer?.trim()) m.answered++;
    asked.set(key, m);
  }
  return new Set(
    [...new Set(rows.map((r) => r.sitting_id))].filter((id) =>
      MODULES.every((module) => {
        const m = asked.get(`${id}:${module}`);
        return !!m && m.answered >= m.all * TAKEN_SHARE;
      })
    )
  );
}

/** What the answers say about each question (steps 1 and 2 above). Pure. */
export function learnFrom(
  questions: readonly EngineItem[],
  answers: readonly (Answer & { trial: boolean })[]
): CalibrationResult {
  const operational = answers.filter((a) => !a.trial);
  const counted = new Set(operational.map((a) => a.item));
  const population = estimatePopulation(
    new Map(questions.filter((q) => counted.has(q.id)).map((q) => [q.id, paramsOf(q)])),
    operational
  );
  return calibrate(
    questions.map((q) => ({
      id: q.id,
      start: coldStartParams(q),
      fixC: q.format === "student-produced",
    })),
    answers,
    { population }
  );
}

const db = () => createAdminClient() as unknown as SupabaseClient;

export async function recalibrateForm(
  form: number
): Promise<{ sittings: number; updated: number }> {
  if (learningOnHold(form)) return { sittings: 0, updated: 0 };
  // every row, a page at a time: one read stops at 1,000 rows, so a hundred sittings' ~9,800 answers
  // were calibrated from about a tenth of them (data audit, 2026-12-04)
  const sittings = await readAll<{ id: string }>((from, to) =>
    db()
      .from("exam_sittings")
      .select("id")
      .eq("form", form)
      .not("completed_at", "is", null)
      .order("id")
      .range(from, to)
  ).catch(() => {
    throw new Error("Sittings could not be read");
  });
  const ids = sittings.map((s) => s.id);
  if (ids.length < MIN_SITTINGS) return { sittings: ids.length, updated: 0 };

  const rows: Graded[] = [];
  for (let offset = 0; offset < ids.length; offset += 100) {
    const data = await readAll<Graded>((from, to) =>
      db()
        .from("exam_responses")
        .select("sitting_id, question_id, module, answer, is_correct, trial")
        .in("sitting_id", ids.slice(offset, offset + 100))
        .not("is_correct", "is", null)
        .order("sitting_id")
        .order("question_id")
        .range(from, to)
    ).catch(() => {
      throw new Error("Exam answers could not be read");
    });
    rows.push(...data);
  }
  const taken = takenSittings(rows);
  if (taken.size < MIN_SITTINGS) return { sittings: taken.size, updated: 0 };
  const answers = rows
    .filter((row) => taken.has(row.sitting_id))
    .map((row) => ({
      person: row.sitting_id,
      item: row.question_id,
      correct: row.is_correct,
      trial: row.trial,
    }));
  const questions = await loadExamQuestions([...new Set(answers.map((a) => a.item))]);
  const result = learnFrom(
    [...questions.values()].map((q) => q.engine),
    answers
  );
  let updated = 0;
  const now = new Date().toISOString();
  for (const item of result.items.values()) {
    // a second module only some of them were given may have fewer answers than there are sittings
    if (item.responses < RESPONSES_NEEDED) continue;
    const { error: writeError } = await db()
      .from("quiz_questions")
      .update({
        calib_difficulty: item.params.b,
        calib_discrimination: item.params.a,
        calib_guessing: item.params.c,
        calib_answer_count: item.responses,
        calib_model: CALIBRATION_MODEL,
        calib_updated_at: now,
      })
      .eq("id", item.id);
    if (!writeError) updated++;
  }
  return { sittings: taken.size, updated };
}

/**
 * Expected times learned from real students (pacing.ts): every answered exam question's seconds, from
 * finished sittings, grouped by skill (the Library's list) and difficulty band; a group's median is written once it has
 * NORM_MIN_ANSWERS answers. Runs after each finished exam.
 */
export async function learnPaceNorms(): Promise<{ groups: number }> {
  const done = await readAll<{ id: string }>((from, to) =>
    db()
      .from("exam_sittings")
      .select("id")
      .not("completed_at", "is", null)
      .order("id")
      .range(from, to)
  ).catch(() => []);
  const sittings = done.map((s) => s.id);
  if (!sittings.length) return { groups: 0 };
  const rows: { question_id: string; seconds: number }[] = [];
  for (let i = 0; i < sittings.length && rows.length < 60000; i += 100) {
    const data = await readAll<{ question_id: string; seconds: number }>((from, to) =>
      db()
        .from("exam_responses")
        .select("question_id, seconds")
        .in("sitting_id", sittings.slice(i, i + 100))
        .not("answer", "is", null)
        .gt("seconds", 0)
        .order("sitting_id")
        .order("question_id")
        .range(from, to)
    ).catch(() => []);
    rows.push(...data);
  }
  const ids = [...new Set(rows.map((r) => r.question_id))];
  const tags = await skill72Tags(ids);
  const levels = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db()
      .from("quiz_questions")
      .select("id, difficulty_level")
      .in("id", ids.slice(i, i + 200));
    for (const q of (data ?? []) as { id: string; difficulty_level: number | null }[])
      levels.set(q.id, q.difficulty_level ?? 4);
  }
  const groups = new Map<string, number[]>();
  for (const r of rows) {
    const skill = tags.get(r.question_id);
    if (!skill) continue;
    const key = `${skill}|${bandOf(levels.get(r.question_id) ?? 4)}`;
    groups.set(key, [...(groups.get(key) ?? []), r.seconds]);
  }
  const ready = [...groups.entries()].filter(([, s]) => s.length >= NORM_MIN_ANSWERS);
  if (ready.length) {
    const { error } = await db()
      .from("exam_pace_norms")
      .upsert(
        ready.map(([key, seconds]) => {
          const [skill_id, band] = key.split("|");
          return {
            skill_id,
            band,
            median_seconds: Math.max(1, Math.min(3600, median(seconds))),
            answers: seconds.length,
            updated_at: new Date().toISOString(),
          };
        }),
        { onConflict: "skill_id,band" }
      );
    if (error) throw new Error("Pace norms could not be saved");
  }
  return { groups: ready.length };
}
