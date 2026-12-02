// The gate between generated questions and students (founder, 2026-12-02): an ungraded generated
// question can reach a student by no path. The rule itself is one database function,
// public.servable(); these tests prove every student read goes through it, and that the rule says
// what he asked.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { SERVABLE, servableOnly } from "./gate";

const ROOT = join(__dirname, "..", "..", "..");
const SRC = join(ROOT, "src");

/** Reads of quiz_questions that never serve a student, each with why. Anything else must be gated. */
const NOT_STUDENT_PATHS: Record<string, string> = {
  "src/lib/generator/admin.ts": "admin counts and marks, behind adminOrNull",
  "src/lib/generator/persist.ts": "writes generated rows; serving goes through serve.ts",
  "src/lib/generator/switch.ts": "the admin's count of graded questions",
  "src/lib/exams/calibration.ts": "difficulty calibration writes",
  "src/lib/supabase/queries/quiz/flags.ts": "the admin's flagged-question list (embedded read)",
  "src/lib/question-bank/private-student-view.ts": "an admin's preview of a held row",
  "src/lib/question-bank/import-core.ts": "the import writes",
  "src/lib/supabase/queries/quiz/review.ts": "the admin's review queue",
  "src/lib/supabase/queries/quiz/findings.ts": "the admin's inspector",
  "src/lib/supabase/queries/quiz/rejected.ts": "the admin's rejected list",
  "src/lib/supabase/queries/quiz/source-pdfs.ts": "the admin's source list",
  "src/lib/supabase/queries/quiz/charts.ts": "the admin's chart review",
  "src/lib/supabase/queries/quiz/geometry.ts": "the admin's geometry review",
};
/** Whole folders that only admins and developers reach. */
const ADMIN_FOLDERS = ["src/app/admin/", "src/lib/admin/", "src/app/dev/", "src/app/api/admin/"];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : [];
  });
}

/** A read of quiz_questions: from the table itself, or embedded in another table's select string
 *  (`quiz_questions!inner(...)`, `alias:quiz_questions(...)`). */
const READ =
  /\.from\(\s*["']quiz_questions["']\s*\)\s*\.select\(|\.select\(\s*["'`][^"'`]*\bquiz_questions(!\w+)?\s*\(/;

describe("every student read of quiz_questions goes through the gate", () => {
  const readers = files(SRC)
    .map((p) => ({ rel: relative(ROOT, p), text: readFileSync(p, "utf8") }))
    .filter((f) => READ.test(f.text.replace(/\s+/g, " ")));

  it("finds the reads it is meant to watch", () => {
    expect(readers.length).toBeGreaterThan(10);
  });

  it.each([
    "src/lib/supabase/queries/catalog-question-pool.ts",
    "src/lib/supabase/queries/quiz/questions.ts",
    "src/lib/portal/mistakes.ts",
    "src/lib/generator/serve.ts",
    "src/lib/exams/questions.ts",
  ])("%s is gated", (rel) => {
    const f = readers.find((r) => r.rel === rel);
    expect(f, `${rel} no longer reads quiz_questions: update this list`).toBeTruthy();
    expect(f!.text).toMatch(/servableOnly\(|\.eq\(SERVABLE, true\)/);
  });

  it("no other read outside the admin's pages skips the gate", () => {
    const open = readers.filter(
      (f) =>
        !ADMIN_FOLDERS.some((d) => f.rel.startsWith(d)) &&
        !(f.rel in NOT_STUDENT_PATHS) &&
        !/servableOnly\(|\.eq\(SERVABLE, true\)/.test(f.text)
    );
    expect(open.map((f) => f.rel)).toEqual([]);
  });

  it("lists no file that has stopped reading questions", () => {
    for (const rel of Object.keys(NOT_STUDENT_PATHS))
      expect(
        readers.some((r) => r.rel === rel),
        rel
      ).toBe(true);
  });
});

describe("servableOnly", () => {
  it("asks the database's gate for servable rows", () => {
    const calls: unknown[][] = [];
    const q = { eq: (...a: unknown[]) => (calls.push(a), q) };
    expect(servableOnly(q)).toBe(q);
    expect(calls).toEqual([[SERVABLE, true]]);
  });
});

describe("the rule in the database", () => {
  const sql = readFileSync(
    join(ROOT, "supabase/migrations/20261202030000_graded_release.sql"),
    "utf8"
  ).replace(/\s+/g, " ");

  it("serves a generated question only when graded and the admin's switch is on", () => {
    expect(sql).toContain("create or replace function public.servable(q public.quiz_questions)");
    expect(sql).toContain(
      "select q.origin is distinct from 'generated' or (q.release_tier = 'graded' and public.graded_generated_shown());"
    );
    // a missing switch row reads as off
    expect(sql).toContain("where s.key = 'show_graded_generated'), false );");
  });

  it("inlines: plain SQL, security invoker, no SET clause, no subquery in the gate itself", () => {
    const gate = sql.slice(sql.indexOf("create or replace function public.servable"));
    const body = gate.slice(0, gate.indexOf("$$;") + 3);
    expect(body).toContain("language sql stable security invoker as $$");
    expect(body).not.toMatch(/security definer|set search_path|\(select /i);
  });

  it("is closed to anon and authenticated", () => {
    expect(sql).toContain(
      "revoke execute on function public.servable(public.quiz_questions) from anon, authenticated;"
    );
    expect(sql).toContain(
      "revoke execute on function public.graded_generated_shown() from anon, authenticated;"
    );
  });

  it("starts with both new switches off", () => {
    expect(sql).toContain(
      "values ('show_graded_generated', false), ('generate_on_demand', false) on conflict (key) do nothing"
    );
  });

  it("lets only a generated row carry a tier", () => {
    expect(sql).toContain(
      "check (release_tier is null or (release_tier in ('graded', 'variant') and origin = 'generated'))"
    );
  });

  it("counts only gated questions in what a student can reach", () => {
    expect(sql).toMatch(/skill72_reachable_counts .* and public\.servable\(q\)/);
  });
});
