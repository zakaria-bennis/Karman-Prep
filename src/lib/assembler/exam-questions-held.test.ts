import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EXAM_POOLS, PRACTICE_POOL, isPracticeQuestion, practiceOnly } from "./pools";

// The founder's rule (2026-11-12): a question used on a full-length exam is never served in skill
// practice, time trials, the Daily 10 or any other practice mode. Exam questions sit in the "test" and
// "tryout" pools (src/lib/assembler/pools.ts). These checks read the code itself, so a new read that
// forgets the rule fails here before it reaches a student.

const root = process.cwd();
const migrations = path.join(root, "supabase/migrations");

/** The newest definition of a database function, from `create or replace function` to its end. */
function newestDefinition(name: string): { file: string; body: string } {
  const start = `create or replace function public.${name}(`;
  const file = readdirSync(migrations)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .filter((f) => readFileSync(path.join(migrations, f), "utf8").includes(start))
    .at(-1);
  if (!file) throw new Error(`no migration defines ${name}`);
  const sql = readFileSync(path.join(migrations, file), "utf8");
  const from = sql.lastIndexOf(start);
  const end = sql.indexOf("$$;", sql.indexOf("$$", from) + 2);
  return { file, body: sql.slice(from, end) };
}

/** Every .ts and .tsx file under `dir`, tests left out. */
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name))
    .map((e) => path.join(e.parentPath, e.name));
}

describe("exam questions stay out of practice", () => {
  it("names the exam pools apart from the practice pool", () => {
    expect(EXAM_POOLS).toEqual(["test", "tryout"]);
    expect(EXAM_POOLS).not.toContain(PRACTICE_POOL);
    expect(isPracticeQuestion({ pool: "test" })).toBe(false);
    expect(isPracticeQuestion({ pool: "tryout" })).toBe(false);
    expect(isPracticeQuestion({ pool: "practice" })).toBe(true);
  });

  it("adds the practice filter to a practice read", () => {
    const calls: unknown[][] = [];
    const query = {
      filter(...args: unknown[]) {
        calls.push(args);
        return query;
      },
    };
    practiceOnly(query);
    expect(calls).toEqual([["pool", "eq", "practice"]]);
  });

  it.each(["catalog_pool_rows", "refresh_daily_candidates"])(
    "%s (skill practice, time trials, Endless, the Daily 10) reads practice questions only",
    (name) => {
      const { body } = newestDefinition(name);
      const live = body.match(/q\.is_live/g)?.length ?? 0;
      const practice = body.match(/q\.pool = 'practice'/g)?.length ?? 0;
      expect(live).toBeGreaterThan(0);
      // every read of live questions carries the practice filter beside it
      expect(practice).toBe(live);
    }
  );

  it("leaves the whole-bank lane to the exam builder's scripts: no app code asks for it", () => {
    const reader = path.join(root, "src/lib/supabase/queries/catalog-question-pool.ts");
    const callers = sources(path.join(root, "src"))
      .filter((file) => file !== reader)
      .filter((file) => readFileSync(file, "utf8").includes('"whole-bank"'))
      .map((file) => path.relative(root, file));
    expect(callers).toEqual([]);
  });
});
